<?php

namespace App\Http\Controllers;

use App\Services\Chatbot\ChatbotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Assistant virtuel (public et espace adhérent) : consultation uniquement, aucune écriture.
// Limité par le RateLimiter « chatbot » (voir AppServiceProvider).
class ChatbotController extends Controller
{
    public function ask(Request $request, ChatbotService $chatbot): JsonResponse
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:500'],
            'history' => ['nullable', 'array', 'max:10'],
            'history.*.role' => ['required', 'in:user,assistant'],
            'history.*.content' => ['required', 'string', 'max:2000'],
            'book_id' => ['nullable', 'integer', 'min:1'],
        ], [
            'message.required' => 'Écrivez votre question.',
            'message.max' => 'Votre question est trop longue (500 caractères au maximum).',
        ]);

        return response()->json($chatbot->answer(trim($data['message']), $this->history($data['history'] ?? []), $data['book_id'] ?? null));
    }

    // L'historique doit commencer par l'utilisateur et alterner les rôles (exigence de l'API) : on le normalise.
    private function history(array $history): array
    {
        $clean = [];
        foreach ($history as $turn) {
            if (! $clean && $turn['role'] !== 'user') {
                continue; // message de bienvenue de l'interface
            }
            if ($clean && end($clean)['role'] === $turn['role']) {
                $clean[array_key_last($clean)]['content'] .= "\n".$turn['content'];

                continue;
            }
            $clean[] = ['role' => $turn['role'], 'content' => $turn['content']];
        }
        // Le dernier message envoyé ensuite est celui de l'utilisateur : l'historique doit finir par l'assistant
        if ($clean && end($clean)['role'] === 'user') {
            array_pop($clean);
        }

        return $clean;
    }
}
