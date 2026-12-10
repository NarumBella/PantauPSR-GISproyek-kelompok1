<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // AI agent Pantau PSR (Claude API). Kosongkan untuk memakai profil `ant auth login` di mesin lokal.
    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
    ],

    // Asisten AI: "claude" memakai ANTHROPIC_API_KEY; selain itu API kompatibel OpenAI (bawaan Gemini, ada tingkat gratis)
    'asisten' => [
        'penyedia' => env('ASISTEN_PENYEDIA', 'gemini'),
        'url' => env('ASISTEN_URL', 'https://generativelanguage.googleapis.com/v1beta/openai'),
        'model' => env('ASISTEN_MODEL', 'gemini-3.5-flash-lite'),
        'key' => env('ASISTEN_API_KEY'),
        'penalaran' => env('ASISTEN_PENALARAN', 'low'),   // reasoning_effort: low, medium, high; kosongkan bila penyedia menolak
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
