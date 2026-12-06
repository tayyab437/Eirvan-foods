<?php
declare(strict_types=1);

/**
 * Copy this template to `private/config/secrets.php` on IONOS (never commit real secrets).
 * Permissions on IONOS: chmod 600 private/config/secrets.php
 */
return [
    'app_env' => 'production',
    'app_debug' => false,

    // Firebase project & Firestore database ID
    'firebase_project_id' => 'gen-lang-client-0351129330',
    'firestore_database_id' => 'ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc',

    // Path to downloaded Google Cloud / Firebase Service Account JSON key (outside public_html)
    'service_account_path' => __DIR__ . '/../credentials/service-account.json',

    // Server-side Gemini API Key (never exposed in React/Vite frontend)
    'gemini_api_key' => 'REPLACE_WITH_YOUR_SERVER_SIDE_GEMINI_API_KEY',

    // Exact canonical production origin allowed to call the API (www.eirvanfoods.com 301-redirects to apex)
    'allowed_origins' => [
        'https://eirvanfoods.com',
    ],

    // Optional trusted reverse proxy IPs if IONOS sits behind a CDN
    'trusted_proxies' => [],
];
