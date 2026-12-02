<?php

// Point d'entrée sur Vercel (runtime vercel-php) : toutes les requêtes /api/* et /sanctum/* arrivent ici
// et sont transmises au front controller habituel de Laravel. Inutilisé en local (php artisan serve).
// Sans ces lignes, Symfony prend /api (dossier de ce fichier) pour la racine du site et retire « /api » des URL :
// /api/home deviendrait /home. On présente donc le script comme le public/index.php d'un serveur classique.
$_SERVER['SCRIPT_FILENAME'] = __DIR__.'/../public/index.php';
$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['PHP_SELF'] = '/index.php';

require __DIR__.'/../public/index.php';
