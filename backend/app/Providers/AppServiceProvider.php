<?php

namespace App\Providers;

use App\Models\User;
use App\Support\VercelBlobAdapter;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use League\Flysystem\Filesystem;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Disque « vercel-blob » : images persistantes en production (voir config/filesystems.php)
        Storage::extend('vercel-blob', function ($app, array $config) {
            $adapter = new VercelBlobAdapter((string) ($config['token'] ?? ''));

            return new FilesystemAdapter(new Filesystem($adapter, $config), $adapter, $config);
        });

        // Limitation du nombre de requêtes (protection contre les abus et la force brute)
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute((int) env('API_THROTTLE', 180))->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(config('app.login_throttle'))->by(strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(config('app.login_throttle') * 4)->by($request->ip()),
        ]);
        RateLimiter::for('sensitive', fn (Request $request) => Limit::perMinute(config('app.login_throttle'))->by($request->ip()));
        // Assistant virtuel : par minute et par jour, par compte connecté ou par adresse IP
        RateLimiter::for('chatbot', function (Request $request) {
            $who = $request->user()?->id ? 'u'.$request->user()->id : $request->ip();
            $tooMany = fn () => response()->json(['message' => 'Vous avez posé beaucoup de questions en peu de temps. Patientez un instant avant de réessayer.'], 429);

            return [
                Limit::perMinute((int) config('services.chatbot.per_minute'))->by('min:'.$who)->response($tooMany),
                Limit::perDay((int) config('services.chatbot.per_day'))->by('day:'.$who)->response($tooMany),
            ];
        });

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
