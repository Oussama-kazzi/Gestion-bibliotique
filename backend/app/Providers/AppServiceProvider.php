<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Limitation du nombre de requêtes (protection contre les abus et la force brute)
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute((int) env('API_THROTTLE', 180))->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(config('app.login_throttle'))->by(strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(config('app.login_throttle') * 4)->by($request->ip()),
        ]);
        RateLimiter::for('sensitive', fn (Request $request) => Limit::perMinute(config('app.login_throttle'))->by($request->ip()));

        // Mots de passe : 8 caractères minimum avec lettres et chiffres
        Password::defaults(fn () => Password::min(8)->letters()->numbers());

        // Autorisations "fines" utilisées dans les contrôleurs (en plus du middleware de rôle)
        Gate::define('cancel-penalty', fn (User $user) => $user->hasRole(User::ADMIN));
        Gate::define('manage-catalog', fn (User $user) => $user->hasRole(User::ADMIN));
        Gate::define('view-financial-reports', fn (User $user) => $user->hasRole(User::ADMIN));

        // Lien de réinitialisation du mot de passe : il pointe vers la page React
        ResetPassword::createUrlUsing(function ($user, string $token) {
            return rtrim(config('app.frontend_url'), '/').'/reinitialiser-mot-de-passe?token='.$token.'&email='.urlencode($user->email);
        });
    }
}
