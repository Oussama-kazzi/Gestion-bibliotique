<?php

namespace App\Console\Commands;

use App\Models\Loan;
use App\Models\Member;
use App\Notifications\LibraryNotification;
use App\Services\ReservationService;
use App\Support\Settings;
use Illuminate\Console\Command;

// Tâches automatiques quotidiennes (planifiées dans routes/console.php) :
// 1. passer en "en_retard" les emprunts dont la date est dépassée (+ notification)
// 2. rappeler les retours qui approchent
// 3. expirer les réservations non retirées
// 4. prévenir les adhésions qui expirent dans 7 jours
class DailyTasks extends Command
{
    protected $signature = 'bibliotheque:taches-quotidiennes';

    protected $description = 'Retards, rappels, réservations expirées et adhésions qui expirent';

    public function handle(ReservationService $reservations): int
    {
        // 1. Retards
        $overdue = Loan::with('member.user', 'copy.book')->where('status', 'en_cours')->whereDate('due_at', '<', today())->get();
        foreach ($overdue as $loan) {
            $loan->update(['status' => 'en_retard']);
            $loan->member->user->notify(new LibraryNotification(
                'retard', 'Emprunt en retard',
                "« {$loan->copy->book->title} » devait être rendu le {$loan->due_at->format('d/m/Y')}. Une pénalité de {$loan->daily_penalty_rate} MAD par jour de retard s'applique.",
                '/espace/emprunts'
            ));
        }
        $this->info("Emprunts passés en retard : {$overdue->count()}");

        // 2. Rappels avant échéance
        $days = (int) Settings::get('reminder_days_before_due');
        $reminders = 0;
        if ($days > 0) {
            $soon = Loan::with('member.user', 'copy.book')->where('status', 'en_cours')->whereDate('due_at', today()->addDays($days))->get();
            foreach ($soon as $loan) {
                $loan->member->user->notify(new LibraryNotification(
                    'rappel', 'Retour à prévoir',
                    "Pensez à rendre « {$loan->copy->book->title} » avant le {$loan->due_at->format('d/m/Y')}.",
                    '/espace/emprunts'
                ));
            }
            $reminders = $soon->count();
        }
        $this->info("Rappels envoyés : {$reminders}");

        // 3. Réservations non retirées
        $this->info('Réservations expirées : '.$reservations->expireOverdue());

        // 4. Adhésions qui expirent dans 7 jours
        $expiring = Member::with('user')->where('status', 'actif')->whereDate('expires_at', today()->addDays(7))->get();
        foreach ($expiring as $member) {
            $member->user->notify(new LibraryNotification(
                'adhesion_expiration', 'Adhésion bientôt expirée',
                "Votre adhésion expire le {$member->expires_at->format('d/m/Y')}. Pensez à la renouveler à l'accueil.",
                '/espace/carte'
            ));
        }
        $this->info("Adhésions bientôt expirées : {$expiring->count()}");

        return self::SUCCESS;
    }
}
