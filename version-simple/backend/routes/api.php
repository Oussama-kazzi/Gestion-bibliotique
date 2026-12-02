<?php

use App\Http\Controllers\AdherentController;
use App\Http\Controllers\EmpruntController;
use App\Http\Controllers\LivreController;
use Illuminate\Support\Facades\Route;

// Ce fichier contient les routes de notre API.
// Une route = une adresse (URL) + une méthode HTTP (GET, POST...) + la fonction à appeler.
// Laravel ajoute automatiquement "/api" devant : /livres devient /api/livres

// --- Livres ---
Route::get('/livres', [LivreController::class, 'index']);          // liste des livres
Route::post('/livres', [LivreController::class, 'store']);         // ajouter un livre
Route::delete('/livres/{id}', [LivreController::class, 'destroy']); // supprimer un livre

// --- Emprunts ---
Route::get('/emprunts', [EmpruntController::class, 'index']);              // liste des emprunts
Route::post('/emprunts', [EmpruntController::class, 'store']);             // nouvel emprunt
Route::put('/emprunts/{id}/retour', [EmpruntController::class, 'retour']); // retour d'un livre

// --- Adhérents ---
Route::get('/adherents', [AdherentController::class, 'index']);                    // liste des adhérents
Route::post('/adherents', [AdherentController::class, 'store']);                   // ajouter un adhérent
Route::put('/adherents/{id}', [AdherentController::class, 'update']);              // modifier un adhérent
Route::delete('/adherents/{id}', [AdherentController::class, 'destroy']);          // supprimer un adhérent
Route::put('/adherents/{id}/renouveler', [AdherentController::class, 'renouveler']); // renouveler l'inscription
