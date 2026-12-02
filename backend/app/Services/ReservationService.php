<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Book;
use App\Models\BookCopy;
use App\Models\Loan;
use App\Models\Member;
use App\Models\Reservation;
use App\Models\User;
use App\Notifications\LibraryNotification;
use App\Support\Settings;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * File d'attente des réservations.
 * en_attente  -> (validation par le personnel) -> confirmee
 * confirmee   -> (un exemplaire est mis de côté) -> disponible (à retirer avant pickup_deadline)
 * disponible  -> (retrait = emprunt) -> terminee   |  (délai dépassé) -> expiree
 * annulee     : annulée par l'adhérent ou le personnel
 */
class ReservationService
{
    public const MAX_ACTIVE_RESERVATIONS = 5;

    public function reserve(Member $member, Book $book): Reservation
    {
        if (! $member->is_valid) {
            throw ValidationException::withMessages(['book_id' => 'Votre adhésion doit être active et à jour pour réserver.']);
        }
        if ($book->is_archived) {
            throw ValidationException::withMessages(['book_id' => "Ce livre n'est plus proposé à la réservation."]);
        }

        $reservation = DB::transaction(function () use ($member, $book) {
            // Verrou sur l'adhérent : évite deux réservations identiques envoyées en même temps (double clic).
            Member::whereKey($member->id)->lockForUpdate()->first();

            if ($member->reservations()->where('book_id', $book->id)->whereIn('status', Reservation::ACTIVE_STATUSES)->exists()) {
                throw ValidationException::withMessages(['book_id' => 'Vous avez déjà une réservation en cours pour ce livre.']);
            }
            $borrowing = Loan::where('member_id', $member->id)->whereIn('status', Loan::OPEN_STATUSES)
                ->whereHas('copy', fn ($q) => $q->where('book_id', $book->id))->exists();
            if ($borrowing) {
                throw ValidationException::withMessages(['book_id' => 'Vous avez déjà ce livre en votre possession.']);
            }
            if ($member->reservations()->whereIn('status', Reservation::ACTIVE_STATUSES)->count() >= self::MAX_ACTIVE_RESERVATIONS) {
                throw ValidationException::withMessages(['book_id' => 'Vous avez atteint le nombre maximal de réservations actives ('.self::MAX_ACTIVE_RESERVATIONS.').']);
            }

            return Reservation::create([
                'member_id' => $member->id, 'book_id' => $book->id, 'status' => 'en_attente', 'reserved_at' => now(),
            ]);
        });

        ActivityLog::record('reservation.creation', "Réservation de « {$book->title} » par {$member->full_name}", $reservation);

        return $reservation;
    }

    public function confirm(Reservation $reservation, User $by): Reservation
    {
        if ($reservation->status !== 'en_attente') {
            throw ValidationException::withMessages(['reservation' => 'Seule une réservation en attente peut être validée.']);
        }
        $reservation->update(['status' => 'confirmee', 'processed_by' => $by->id]);
        ActivityLog::record('reservation.validation', "Validation de la réservation #{$reservation->id}", $reservation);
        $reservation->member->user->notify(new LibraryNotification(
            'reservation_confirmee', 'Réservation validée',
            "Votre réservation pour « {$reservation->book->title} » est validée. Vous serez prévenu(e) dès qu'un exemplaire sera disponible.",
            '/espace/reservations'
        ));
        $this->assignNextCopy($reservation->book_id);

        return $reservation->refresh();
    }

    public function cancel(Reservation $reservation, ?User $by, ?string $reason = null): Reservation
    {
        $bookId = DB::transaction(function () use ($reservation, $by, $reason) {
            $reservation = Reservation::whereKey($reservation->id)->lockForUpdate()->firstOrFail();
            if (! in_array($reservation->status, Reservation::ACTIVE_STATUSES, true)) {
                throw ValidationException::withMessages(['reservation' => 'Cette réservation est déjà clôturée.']);
            }
            $hadCopy = $reservation->status === 'disponible' && $reservation->book_copy_id;
            if ($hadCopy) {
                BookCopy::whereKey($reservation->book_copy_id)->where('status', 'reserve')->update(['status' => 'disponible']);
            }
            $reservation->update(['status' => 'annulee', 'processed_by' => $by?->id, 'cancel_reason' => $reason]);

            return $hadCopy ? $reservation->book_id : null;
        });

        ActivityLog::record('reservation.annulation', "Annulation de la réservation #{$reservation->id}", $reservation, ['motif' => $reason]);
        if ($bookId) {
            $this->assignNextCopy($bookId);
        }

        return $reservation->refresh();
    }

    // Met de côté les exemplaires disponibles pour les premières réservations validées (ordre chronologique).
    public function assignNextCopy(int $bookId): void
    {
        while (true) {
            $assigned = DB::transaction(function () use ($bookId) {
                $next = Reservation::where('book_id', $bookId)->where('status', 'confirmee')
                    ->orderBy('reserved_at')->orderBy('id')->lockForUpdate()->first();
                if (! $next) {
                    return null;
                }
                $copy = BookCopy::where('book_id', $bookId)->where('status', 'disponible')->lockForUpdate()->first();
                if (! $copy) {
                    return null;
                }
                $copy->update(['status' => 'reserve']);
                $next->update([
                    'status' => 'disponible', 'book_copy_id' => $copy->id, 'available_at' => now(),
                    'pickup_deadline' => today()->addDays((int) Settings::get('reservation_pickup_days')),
                ]);

                return $next;
            });

            if (! $assigned) {
                return;
            }

            $assigned->load('book', 'member.user');
            $assigned->member->user->notify(new LibraryNotification(
                'reservation_disponible', 'Votre livre est disponible',
                "« {$assigned->book->title} » vous attend à l'accueil jusqu'au {$assigned->pickup_deadline->format('d/m/Y')}.",
                '/espace/reservations'
            ));
        }
    }

    // Réservations non retirées à temps : expirées, l'exemplaire passe au suivant. Renvoie le nombre traité.
    public function expireOverdue(): int
    {
        $expired = Reservation::where('status', 'disponible')->whereDate('pickup_deadline', '<', today())->get();
        foreach ($expired as $reservation) {
            DB::transaction(function () use ($reservation) {
                $reservation->update(['status' => 'expiree']);
                if ($reservation->book_copy_id) {
                    BookCopy::whereKey($reservation->book_copy_id)->where('status', 'reserve')->update(['status' => 'disponible']);
                }
            });
            $reservation->member->user->notify(new LibraryNotification(
                'reservation_expiree', 'Réservation expirée',
                "Votre réservation pour « {$reservation->book->title} » a expiré car le livre n'a pas été retiré à temps.",
                '/espace/reservations'
            ));
            ActivityLog::record('reservation.expiration', "Expiration de la réservation #{$reservation->id}", $reservation);
            $this->assignNextCopy($reservation->book_id);
        }

        return $expired->count();
    }

    // Position dans la file d'attente (1 = premier).
    public function queuePosition(Reservation $reservation): ?int
    {
        if (! in_array($reservation->status, ['en_attente', 'confirmee'], true)) {
            return null;
        }

        return Reservation::where('book_id', $reservation->book_id)->whereIn('status', ['en_attente', 'confirmee'])
            ->where(fn ($q) => $q->where('reserved_at', '<', $reservation->reserved_at)
                ->orWhere(fn ($q2) => $q2->where('reserved_at', $reservation->reserved_at)->where('id', '<', $reservation->id)))
            ->count() + 1;
    }
}
