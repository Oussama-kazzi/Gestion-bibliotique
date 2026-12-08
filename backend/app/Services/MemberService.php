<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Member;
use App\Models\Role;
use App\Models\Subscription;
use App\Models\User;
use App\Notifications\LibraryNotification;
use App\Support\Settings;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

// Inscription et renouvellement des adhérents.
class MemberService
{
    /**
     * Crée le compte utilisateur + la fiche adhérent + le premier abonnement.
     * Si aucun mot de passe n'est fourni (inscription au guichet), un mot de passe aléatoire est
     * généré : l'adhérent choisira le sien avec "Mot de passe oublié".
     */
    public function register(array $data, ?string $password = null, ?User $createdBy = null, ?User $applicant = null): Member
    {
        $member = DB::transaction(function () use ($data, $password, $createdBy, $applicant) {
            $user = $applicant ?? User::create([
                'role_id' => Role::idFor(User::MEMBER),
                'name' => $data['first_name'].' '.$data['last_name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'password' => $password ?? Str::random(40),
            ]);

            $start = Carbon::parse($data['registered_at'] ?? today());
            $end = isset($data['expires_at'])
                ? Carbon::parse($data['expires_at'])
                : $start->copy()->addMonths((int) Settings::get('membership_duration_months'));

            $member = Member::create([
                'user_id' => $user->id,
                'membership_number' => 'TMP-'.Str::random(8),
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'],
                'phone' => $data['phone'] ?? null,
                'address' => $data['address'] ?? null,
                'registered_at' => $start,
                'expires_at' => $end,
                'status' => 'actif',
            ]);
            // Numéro d'adhérent lisible et unique, basé sur l'identifiant : BH-000042
            $member->update(['membership_number' => sprintf('BH-%06d', $member->id)]);

            Subscription::create([
                'member_id' => $member->id, 'starts_at' => $start, 'ends_at' => $end,
                'amount' => $data['amount'] ?? Settings::get('membership_fee'), 'type' => 'inscription', 'created_by' => $createdBy?->id,
            ]);

            return $member;
        });

        ActivityLog::record('adherent.creation', "Inscription de l'adhérent {$member->full_name} ({$member->membership_number})", $member);
        $welcome = new LibraryNotification(
            'inscription', 'Bienvenue !',
            "Votre inscription est confirmée. Votre numéro d'adhérent est {$member->membership_number}. Elle est valable jusqu'au {$member->expires_at->format('d/m/Y')}.",
            '/espace/carte'
        );
        DB::afterCommit(fn () => rescue(fn () => $member->user->notify($welcome)));

        return $member;
    }

    // Renouvelle l'adhésion : la nouvelle période commence à l'ancienne date de fin (ou aujourd'hui si expirée).
    public function renew(Member $member, ?User $by = null, ?int $months = null): Member
    {
        $months ??= (int) Settings::get('membership_duration_months');
        $start = $member->expires_at->isBefore(today()) ? today() : $member->expires_at->copy();
        $end = $start->copy()->addMonths($months);

        DB::transaction(function () use ($member, $start, $end, $by) {
            Subscription::create([
                'member_id' => $member->id, 'starts_at' => $start, 'ends_at' => $end,
                'amount' => Settings::get('membership_fee'), 'type' => 'renouvellement', 'created_by' => $by?->id,
            ]);
            $member->update(['expires_at' => $end]);
        });

        ActivityLog::record('adherent.renouvellement', "Renouvellement de {$member->full_name} jusqu'au {$end->format('d/m/Y')}", $member);
        $member->user->notify(new LibraryNotification(
            'adhesion_renouvelee', 'Adhésion renouvelée',
            "Votre adhésion est renouvelée jusqu'au {$end->format('d/m/Y')}.", '/espace/carte'
        ));

        return $member->refresh();
    }
}
