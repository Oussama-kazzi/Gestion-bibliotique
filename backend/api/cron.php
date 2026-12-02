<?php

// Tâche quotidienne sur Vercel (remplace la ligne cron « php artisan schedule:run » d'un serveur classique).
// Vercel Cron appelle /cron/daily avec l'en-tête « Authorization: Bearer <CRON_SECRET> » ; tout autre appel est refusé.
$secret = $_SERVER['CRON_SECRET'] ?? getenv('CRON_SECRET') ?: '';
$header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';

if ($secret === '' || ! hash_equals('Bearer '.$secret, $header)) {
    http_response_code(401);
    exit;
}

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$status = $app->make(Illuminate\Contracts\Console\Kernel::class)->call('bibliotheque:taches-quotidiennes');

header('Content-Type: application/json');
echo json_encode(['status' => $status === 0 ? 'ok' : 'error']);
