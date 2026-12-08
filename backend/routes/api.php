<?php

use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\MeController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\Staff\BookController;
use App\Http\Controllers\Staff\BookCopyController;
use App\Http\Controllers\Staff\DashboardController;
use App\Http\Controllers\Staff\LoanController;
use App\Http\Controllers\Staff\MemberController;
use App\Http\Controllers\Staff\PenaltyController;
use App\Http\Controllers\Staff\ReferenceController;
use App\Http\Controllers\Staff\RegistrationController;
use App\Http\Controllers\Staff\ReportController;
use App\Http\Controllers\Staff\ReservationController;
use App\Http\Controllers\Staff\SubscriptionController;
use Illuminate\Support\Facades\Route;

/*
| API REST de Dar Lektab (préfixe automatique : /api)
| Documentation OpenAPI : /api/docs (fichier public/openapi.yaml)
|
| Trois niveaux d'accès :
|  1. Public                 : catalogue, paramètres publics, connexion / inscription
|  2. Connecté (auth:sanctum): profil, notifications, espace adhérent (role:adherent)
|  3. Personnel              : role:admin,bibliothecaire  — et role:admin pour l'administration
*/

// ---------- 1. Public ----------
Route::get('/settings/public', [PublicController::class, 'settings']);
Route::get('/home', [PublicController::class, 'home']);
Route::get('/categories', [PublicController::class, 'categories']);
Route::get('/authors', [PublicController::class, 'authors']);
Route::get('/publishers', [PublicController::class, 'publishers']);
Route::get('/languages', [PublicController::class, 'languages']);
Route::get('/catalog', [CatalogController::class, 'index']);
Route::get('/catalog/{book}', [CatalogController::class, 'show']);
// Assistant virtuel : consultation du catalogue et des règles, sans écriture (limité en nombre de requêtes)
Route::post('/chatbot', [ChatbotController::class, 'ask'])->middleware('throttle:chatbot');

Route::post('/registration-status', [RegistrationController::class, 'track'])->middleware('throttle:30,1');

Route::middleware('throttle:login')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/register', [AuthController::class, 'register']);
});
Route::middleware('throttle:sensitive')->group(function () {
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

// ---------- 2. Utilisateur connecté ----------
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'password']);
    Route::put('/profile/preferences', [ProfileController::class, 'preferences']);
    Route::post('/profile/photo', [ProfileController::class, 'photo']);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);

    // Espace adhérent
    Route::middleware('role:adherent')->prefix('me')->group(function () {
        Route::get('/dashboard', [MeController::class, 'dashboard']);
        Route::get('/loans', [MeController::class, 'loans']);
        Route::post('/loans/{loan}/extend', [MeController::class, 'extend']);
        Route::get('/reservations', [MeController::class, 'reservations']);
        Route::post('/reservations', [MeController::class, 'reserve']);
        Route::post('/reservations/{reservation}/cancel', [MeController::class, 'cancelReservation']);
        Route::get('/penalties', [MeController::class, 'penalties']);
        Route::get('/favorites', [MeController::class, 'favorites']);
        Route::post('/favorites/{book}', [MeController::class, 'toggleFavorite']);
        Route::get('/card', [MeController::class, 'card']);
    });

    // ---------- 3. Personnel (administrateur + bibliothécaire) ----------
    Route::middleware('role:admin,bibliothecaire')->prefix('staff')->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'librarian']);

        Route::get('/registrations', [RegistrationController::class, 'index']);
        Route::get('/registrations/{id}/proof', [RegistrationController::class, 'proof']);
        Route::post('/registrations/{id}', [RegistrationController::class, 'review']);
        Route::get('/members', [MemberController::class, 'index']);
        Route::post('/members', [MemberController::class, 'store']);
        Route::get('/members/{member}', [MemberController::class, 'show']);
        Route::put('/members/{member}', [MemberController::class, 'update']);
        Route::post('/members/{member}/renew', [MemberController::class, 'renew']);
        Route::post('/members/{member}/toggle-status', [MemberController::class, 'toggleStatus']);
        Route::get('/members/{member}/eligibility', [MemberController::class, 'eligibility']);

        // Livres : lecture pour le personnel ; écriture contrôlée par la Gate "manage-catalog" (admin)
        Route::get('/books', [BookController::class, 'index']);
        Route::get('/books/export', [BookController::class, 'export']);
        Route::get('/books/check-isbn', [BookController::class, 'checkIsbn']);
        Route::get('/books/{book}', [BookController::class, 'show']);
        Route::get('/books/{book}/available-copies', [BookCopyController::class, 'available']);
        Route::get('/copies/lookup', [BookCopyController::class, 'lookup']);

        Route::get('/loans', [LoanController::class, 'index']);
        Route::post('/loans', [LoanController::class, 'store']);
        Route::get('/loans/{loan}', [LoanController::class, 'show']);
        Route::post('/loans/{loan}/return', [LoanController::class, 'return']);
        Route::post('/loans/{loan}/lost', [LoanController::class, 'lost']);
        Route::post('/loans/{loan}/extend', [LoanController::class, 'extend']);

        Route::get('/reservations', [ReservationController::class, 'index']);
        Route::post('/reservations', [ReservationController::class, 'store']);
        Route::post('/reservations/{reservation}/confirm', [ReservationController::class, 'confirm']);
        Route::post('/reservations/{reservation}/cancel', [ReservationController::class, 'cancel']);

        Route::get('/penalties', [PenaltyController::class, 'index']);
        Route::post('/penalties/{penalty}/pay', [PenaltyController::class, 'pay']);
        Route::post('/penalties/{penalty}/cancel', [PenaltyController::class, 'cancel']); // Gate : admin
        Route::get('/payments/{payment}', [PenaltyController::class, 'receipt']);

        Route::get('/reports/{type}', [ReportController::class, 'show']); // rapports financiers : admin
    });

    // ---------- 3b. Administrateur uniquement ----------
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'admin']);

        Route::post('/books', [BookController::class, 'store']);
        Route::post('/books/import', [BookController::class, 'import']);
        Route::post('/books/{book}', [BookController::class, 'update']); // POST (multipart) pour l'envoi de la couverture
        Route::post('/books/{book}/toggle-archive', [BookController::class, 'toggleArchive']);
        Route::delete('/books/{book}', [BookController::class, 'destroy']);
        Route::post('/books/{book}/copies', [BookCopyController::class, 'store']);
        Route::put('/copies/{copy}', [BookCopyController::class, 'update']);
        Route::delete('/copies/{copy}', [BookCopyController::class, 'destroy']);

        Route::get('/references/{type}', [ReferenceController::class, 'index']);
        Route::post('/references/{type}', [ReferenceController::class, 'store']);
        Route::put('/references/{type}/{id}', [ReferenceController::class, 'update']);
        Route::delete('/references/{type}/{id}', [ReferenceController::class, 'destroy']);

        Route::delete('/members/{member}', [MemberController::class, 'destroy']);
        Route::get('/subscriptions', [SubscriptionController::class, 'index']);

        Route::get('/staff', [AdminController::class, 'staffIndex']);
        Route::post('/staff', [AdminController::class, 'staffStore']);
        Route::put('/staff/{user}', [AdminController::class, 'staffUpdate']);

        Route::get('/settings', [AdminController::class, 'settings']);
        Route::put('/settings', [AdminController::class, 'updateSettings']);
        Route::post('/settings/logo', [AdminController::class, 'uploadLogo']);

        Route::get('/activity-logs', [AdminController::class, 'activityLogs']);
    });
});
