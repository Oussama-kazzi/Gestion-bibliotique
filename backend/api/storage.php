<?php

// Fichiers publics sur Vercel (couvertures, logo, photos) : le lien symbolique public/storage
// n'existe pas sur Vercel, on lit donc directement storage/app/public. Images uniquement.
$base = realpath(__DIR__.'/../storage/app/public');
$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
$relative = rawurldecode((string) preg_replace('#^/storage/#', '', $path));
$file = $base ? realpath($base.DIRECTORY_SEPARATOR.$relative) : false;

$types = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif'];
$extension = $file ? strtolower(pathinfo($file, PATHINFO_EXTENSION)) : '';

// Refuse tout chemin qui sort du dossier public (../), tout dossier et tout type non-image
if (! $file || ! str_starts_with($file, $base.DIRECTORY_SEPARATOR) || ! is_file($file) || ! isset($types[$extension])) {
    http_response_code(404);
    exit;
}

header('Content-Type: '.$types[$extension]);
header('Content-Length: '.filesize($file));
header('Cache-Control: public, max-age=86400');
header('X-Content-Type-Options: nosniff');
readfile($file);
