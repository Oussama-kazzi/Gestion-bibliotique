<?php

namespace App\Services\Chatbot;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

// Choisit le mode de réponse de l'assistant :
// - IA (Claude) si une clé API est configurée et que le quota quotidien n'est pas atteint ;
// - sinon, ou si le service IA échoue (réseau, clé invalide, délai dépassé…), le mode hors ligne à base de règles.
// Les conversations ne sont pas enregistrées.
class ChatbotService
{
    public function __construct(private ClaudeAssistant $ai, private RuleBasedAssistant $rules) {}

    /** @return array{reply: string, books: array, mode: string} */
    public function answer(string $message, array $history = [], ?int $contextBookId = null): array
    {
        if (ClaudeAssistant::isConfigured() && $this->takeAiQuota()) {
            try {
                return [...$this->ai->answer($message, $history, $contextBookId), 'mode' => 'ia'];
            } catch (Throwable $e) {
                // On ne journalise ni la question ni la clé : seulement le type d'erreur
                Log::warning('Assistant : service IA indisponible, réponse en mode hors ligne', ['error' => class_basename($e), 'message' => mb_substr($e->getMessage(), 0, 200)]);
            }
        }

        return [...$this->rules->answer($message, $contextBookId), 'mode' => 'hors_ligne'];
    }

    // Plafond de questions envoyées à l'IA par jour (maîtrise des coûts). Au-delà : mode hors ligne.
    private function takeAiQuota(): bool
    {
        $limit = (int) config('services.chatbot.ai_daily_limit');
        if ($limit <= 0) {
            return true;
        }
        $key = 'chatbot:ai:'.now()->toDateString();
        Cache::add($key, 0, now()->endOfDay());

        return Cache::increment($key) <= $limit;
    }
}
