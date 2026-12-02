<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

// Vérifie le rôle de l'utilisateur côté serveur. Exemple : ->middleware('role:admin,bibliothecaire')
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! $user->is_active) {
            return response()->json(['message' => 'Votre compte est désactivé ou vous n\'êtes pas connecté.'], 403);
        }

        if (! $user->hasRole(...$roles)) {
            return response()->json(['message' => "Vous n'avez pas l'autorisation d'accéder à cette ressource."], 403);
        }

        return $next($request);
    }
}
