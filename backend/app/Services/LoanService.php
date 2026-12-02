<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\BookCopy;
use App\Models\Loan;
use App\Models\LoanExtension;
use App\Models\Member;
use App\Models\Penalty;
use App\Models\Reservation;
use App\Models\User;
use App\Notifications\LibraryNotification;
use App\Support\Settings;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

// Règles métier des emprunts, retours, pertes et prolongations.
class LoanService
{
    public function __construct(private ReservationService $reservations) {}

    // Vérifie si l'adhérent a le droit d'emprunter. Renvoie la liste des problèmes (vide = OK).
    public function eligibilityProblems(Member $member): array
    {
        $problems = [];
        if ($member->status !== 'actif') {
            $problems[] = 'Le compte de cet adhérent est suspendu.';
        }
        if ($member->expires_at->isBefore(today())) {
            $problems[] = "L'adhésion a expiré le {$member->expires_at->format('d/m/Y')}.";
        }
        $max = (int) Settings::get('max_active_loans');
        $active = $member->loans()->whereIn('status', Loan::OPEN_STATUSES)->count();
        if ($active >= $max) {
            $problems[] = "Limite atteinte : {$active} emprunt(s) en cours sur {$max} autorisé(s).";
        }
        if ($member->loans()->where('status', 'en_retard')->exists()) {
            $problems[] = "L'adhérent a au moins un emprunt en retard.";
        }
        $unpaid = $member->unpaidPenaltiesTotal();
        $limit = (float) Settings::get('max_unpaid_penalties');
        if ($unpaid > $limit) {
            $problems[] = 'Pénalités impayées : '.number_format($unpaid, 2, ',', ' ')." MAD (maximum autorisé : {$limit} MAD).";
        }

        return $problems;
    }

    /**
     * Enregistre un emprunt.
     * Transaction + verrou (lockForUpdate) sur l'exemplaire : deux bibliothécaires ne peuvent pas
     * prêter le même exemplaire en même temps. L'index unique "open_copy_id" protège aussi la base.
     */
    public function borrow(Member $member, int $copyId, ?User $librarian = null): Loan
    {
        $problems = $this->eligibilityProblems($member);
        if ($problems) {
            throw ValidationException::withMessages(['member_id' => $problems]);
        }

        try {
            $loan = DB::transaction(function () use ($member, $copyId, $librarian) {
                $copy = BookCopy::whereKey($copyId)->lockForUpdate()->firstOrFail();

                // Un exemplaire "réservé" ne peut être prêté qu'à l'adhérent qui l'a réservé.
                $reservation = null;
                if ($copy->status === 'reserve') {
                    $reservation = Reservation::where('book_copy_id', $copy->id)->where('status', 'disponible')
                        ->lockForUpdate()->first();
                    if (! $reservation || $reservation->member_id !== $member->id) {
                        throw ValidationException::withMessages(['book_copy_id' => 'Cet exemplaire est réservé pour un autre adhérent.']);
                    }
                } elseif ($copy->status !== 'disponible') {
                    throw ValidationException::withMessages(['book_copy_id' => "Cet exemplaire n'est pas disponible (statut : {$copy->status})."]);
                }

                if ($copy->book->is_archived) {
                    throw ValidationException::withMessages(['book_copy_id' => 'Ce livre est archivé.']);
                }

                $loan = Loan::create([
                    'member_id' => $member->id,
                    'book_copy_id' => $copy->id,
                    'librarian_id' => $librarian?->id,
                    'borrowed_at' => today(),
                    'due_at' => today()->addDays((int) Settings::get('loan_duration_days')),
                    'status' => 'en_cours',
                    'daily_penalty_rate' => Settings::get('daily_penalty_rate'),
                ]);

                $copy->update(['status' => 'emprunte']);

                // La réservation de cet adhérent pour ce livre est terminée.
                $reservation ??= Reservation::where('member_id', $member->id)->where('book_id', $copy->book_id)
                    ->whereIn('status', Reservation::ACTIVE_STATUSES)->first();
                $reservation?->update(['status' => 'terminee', 'processed_by' => $librarian?->id]);

                return $loan;
            });
        } catch (QueryException $e) {
            // Violation de l'index unique : un autre emprunt a été créé au même instant.
            if (str_contains($e->getMessage(), 'open_copy_id')) {
                throw ValidationException::withMessages(['book_copy_id' => 'Cet exemplaire vient d\'être emprunté par quelqu\'un d\'autre.']);
            }
            throw $e;
        }

        $loan->load('copy.book', 'member.user');
        ActivityLog::record('emprunt.creation', "Emprunt de « {$loan->copy->book->title} » par {$member->full_name}", $loan);
        $member->user->notify(new LibraryNotification(
            'emprunt', 'Emprunt confirmé',
            "Vous avez emprunté « {$loan->copy->book->title} ». Date de retour prévue : {$loan->due_at->format('d/m/Y')}.",
            '/espace/emprunts'
        ));

        return $loan;
    }

    // Retour d'un exemplaire : calcul du retard et de la pénalité, mise à jour de l'exemplaire, file de réservations.
    public function return(Loan $loan, string $condition, bool $toMaintenance = false, ?User $librarian = null): Loan
    {
        $loan = DB::transaction(function () use ($loan, $condition, $toMaintenance) {
            $loan = Loan::whereKey($loan->id)->lockForUpdate()->firstOrFail();
            if (! $loan->isOpen()) {
                throw ValidationException::withMessages(['loan' => 'Cet emprunt est déjà clôturé (retour déjà enregistré).']);
            }

            $loan->update(['returned_at' => today(), 'status' => 'retourne', 'return_condition' => $condition]);

            // Jours de retard = max(0, date de retour - date prévue) ; pénalité = jours × taux enregistré à l'emprunt
            $days = $loan->days_late;
            if ($days > 0) {
                Penalty::create([
                    'member_id' => $loan->member_id, 'loan_id' => $loan->id, 'type' => 'retard',
                    'days_late' => $days, 'amount' => round($days * (float) $loan->daily_penalty_rate, 2),
                ]);
            }

            $copy = BookCopy::whereKey($loan->book_copy_id)->lockForUpdate()->first();
            $copy->update(['condition' => $condition, 'status' => $toMaintenance ? 'maintenance' : 'disponible']);

            return $loan;
        });

        $loan->load('copy.book', 'member.user', 'penalty');
        ActivityLog::record('emprunt.retour', "Retour de « {$loan->copy->book->title} » par {$loan->member->full_name}", $loan, [
            'jours_retard' => $loan->days_late, 'etat' => $condition,
        ]);

        $text = "Le retour de « {$loan->copy->book->title} » a bien été enregistré.";
        if ($loan->penalty) {
            $text .= " Retard de {$loan->penalty->days_late} jour(s) : pénalité de ".number_format((float) $loan->penalty->amount, 2, ',', ' ').' MAD.';
        }
        $loan->member->user->notify(new LibraryNotification('retour', 'Retour enregistré', $text, '/espace/emprunts'));
        if ($loan->penalty) {
            $loan->member->user->notify(new LibraryNotification(
                'penalite', 'Nouvelle pénalité',
                'Une pénalité de '.number_format((float) $loan->penalty->amount, 2, ',', ' ')." MAD a été appliquée pour le retard de « {$loan->copy->book->title} ».",
                '/espace/penalites'
            ));
        }

        // Exemplaire de nouveau disponible : on le propose au premier de la file d'attente.
        if (! $toMaintenance) {
            $this->reservations->assignNextCopy($loan->copy->book_id);
        }

        return $loan;
    }

    // Déclare un exemplaire perdu : l'emprunt est clôturé et des frais de remplacement sont appliqués.
    public function markLost(Loan $loan): Loan
    {
        DB::transaction(function () use ($loan) {
            $loan = Loan::whereKey($loan->id)->lockForUpdate()->firstOrFail();
            if (! $loan->isOpen()) {
                throw ValidationException::withMessages(['loan' => 'Cet emprunt est déjà clôturé.']);
            }
            $loan->update(['status' => 'perdu', 'returned_at' => today()]);
            $loan->copy()->update(['status' => 'perdu']);
            Penalty::create([
                'member_id' => $loan->member_id, 'loan_id' => $loan->id, 'type' => 'perte',
                'amount' => Settings::get('lost_book_fee'),
            ]);
        });

        $loan->refresh()->load('copy.book', 'member.user');
        ActivityLog::record('emprunt.perte', "Exemplaire déclaré perdu : « {$loan->copy->book->title} » ({$loan->member->full_name})", $loan);
        $loan->member->user->notify(new LibraryNotification(
            'penalite', 'Livre déclaré perdu',
            "« {$loan->copy->book->title} » a été déclaré perdu. Des frais de ".Settings::get('lost_book_fee').' MAD ont été appliqués.',
            '/espace/penalites'
        ));

        return $loan;
    }

    // Prolongation : autorisée si le nombre maximal n'est pas atteint, pas de retard, et personne n'attend ce livre.
    public function extend(Loan $loan, ?User $requestedBy = null): LoanExtension
    {
        $result = DB::transaction(function () use ($loan, $requestedBy) {
            $loan = Loan::whereKey($loan->id)->lockForUpdate()->with('copy')->firstOrFail();
            $reason = null;
            if (! $loan->isOpen()) {
                $reason = 'Cet emprunt est clôturé.';
            } elseif ($loan->status === 'en_retard' || $loan->due_at->isBefore(today())) {
                $reason = 'Un emprunt en retard ne peut pas être prolongé.';
            } elseif ($loan->extensions_count >= (int) Settings::get('max_extensions')) {
                $reason = 'Nombre maximal de prolongations atteint.';
            } elseif (Reservation::where('book_id', $loan->copy->book_id)->whereIn('status', ['en_attente', 'confirmee'])->exists()) {
                $reason = "D'autres adhérents attendent ce livre.";
            }

            if ($reason) {
                // La demande refusée est conservée dans l'historique (l'erreur est renvoyée après la transaction).
                return LoanExtension::create([
                    'loan_id' => $loan->id, 'previous_due_at' => $loan->due_at, 'status' => 'refusee',
                    'reason' => $reason, 'requested_by' => $requestedBy?->id,
                ]);
            }

            $newDue = $loan->due_at->copy()->addDays((int) Settings::get('extension_days'));
            $extension = LoanExtension::create([
                'loan_id' => $loan->id, 'previous_due_at' => $loan->due_at, 'new_due_at' => $newDue,
                'status' => 'approuvee', 'requested_by' => $requestedBy?->id,
            ]);
            $loan->update(['due_at' => $newDue, 'extensions_count' => $loan->extensions_count + 1]);
            ActivityLog::record('emprunt.prolongation', "Prolongation de l'emprunt #{$loan->id} jusqu'au {$newDue->format('d/m/Y')}", $loan);

            return $extension;
        });

        if ($result->status === 'refusee') {
            throw ValidationException::withMessages(['loan' => $result->reason]);
        }

        return $result;
    }
}
