<?php

use Illuminate\Support\Facades\Route;

// L'interface est l'application React (frontend/). Laravel sert uniquement l'API.
Route::get('/', fn () => response()->json([
    'application' => config('app.name'),
    'api' => url('/api'),
    'documentation' => url('/api/docs'),
]));

// Documentation interactive de l'API (Swagger UI) basée sur public/openapi.yaml
Route::view('/api/docs', 'swagger');
