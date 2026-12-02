<?php

use App\Http\Middleware\EnsureRole;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use League\Flysystem\UnableToWriteFile;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Authentification SPA de Sanctum : cookie de session + protection CSRF pour React.
        $middleware->statefulApi();
        $middleware->alias(['role' => EnsureRole::class]);
        // Pas de page de connexion côté Laravel : un visiteur non connecté reçoit une erreur 401 (jamais une redirection)
        $middleware->redirectGuestsTo(fn () => null);
        $middleware->throttleApi('api');
        // Derrière un proxy (Vercel) : TRUSTED_PROXIES=* pour lire HTTPS et l'IP réelle. Désactivé si la variable est absente.
        if ($proxies = env('TRUSTED_PROXIES')) {
            $middleware->trustProxies(at: $proxies === '*' ? '*' : explode(',', $proxies));
        }
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Messages d'erreur en français pour l'API
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Vous devez être connecté.'], 401);
            }
        });
        $exceptions->render(function (AccessDeniedHttpException|AuthorizationException $e, Request $request) {
            if ($request->is('api/*')) {
                $message = $e->getMessage();
                if ($message === '' || $message === 'This action is unauthorized.') {
                    $message = "Vous n'avez pas l'autorisation d'effectuer cette action.";
                }

                return response()->json(['message' => $message], 403);
            }
        });
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('api/*')) {
                $message = $e->getPrevious() instanceof ModelNotFoundException
                    ? 'Élément introuvable.' : 'Ressource introuvable.';

                return response()->json(['message' => $message], 404);
            }
        });
        // Stockage des images (Vercel Blob) momentanément indisponible : message clair, rien n'a été modifié
        $exceptions->render(function (UnableToWriteFile $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => "L'image n'a pas pu être enregistrée. Réessayez dans quelques instants."], 503);
            }
        });
        $exceptions->render(function (TooManyRequestsHttpException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Trop de tentatives. Veuillez réessayer dans quelques instants.'], 429);
            }
        });
    })->create();
