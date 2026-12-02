<?php

use Illuminate\Support\Facades\Schedule;

// Tâches planifiées. En local, lancer : php artisan schedule:work
// En production : une tâche cron "* * * * * php artisan schedule:run".
Schedule::command('bibliotheque:taches-quotidiennes')->dailyAt('00:05')->withoutOverlapping();
