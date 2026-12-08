<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Assistant virtuel (docs/CHATBOT.md). La clé reste côté serveur, jamais envoyée au navigateur.
    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
    ],

    'chatbot' => [
        'ai_enabled' => (bool) env('CHATBOT_AI_ENABLED', true),     // false : toujours le mode hors ligne
        'model' => env('CHATBOT_MODEL', 'claude-opus-5-5'),
        'effort' => env('CHATBOT_EFFORT', 'low'),                     // low : réponses rapides et économiques
        'timeout' => (float) env('CHATBOT_TIMEOUT', 30),              // secondes par appel à l'API
        'ai_daily_limit' => (int) env('CHATBOT_AI_DAILY_LIMIT', 300), // questions envoyées à l'IA par jour (0 = illimité)
        'per_minute' => (int) env('CHATBOT_PER_MINUTE', 10),          // par visiteur (IP) ou par compte
        'per_day' => (int) env('CHATBOT_PER_DAY', 150),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
