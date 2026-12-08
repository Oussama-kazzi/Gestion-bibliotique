<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Support\Facades\Cache;

// Accès centralisé aux paramètres de la bibliothèque.
// Les valeurs par défaut sont ici ; l'administrateur peut les modifier (table "settings").
class Settings
{
    public const DEFAULTS = [
        // Identité
        'library_name' => 'Dar Lektab',
        'logo_path' => null,
        'contact_email' => 'contact@darlektab.ma',
        'contact_phone' => '+212 5 22 00 00 00',
        'contact_address' => '12, avenue Hassan II, Casablanca',
        'opening_hours' => "Lundi - Vendredi : 9h00 - 18h00\nSamedi : 9h00 - 13h00\nDimanche : fermé",
        'about_text' => 'Dar Lektab est la bibliothèque de quartier qui met à votre disposition plusieurs milliers de livres : romans, sciences, histoire, jeunesse… Inscrivez-vous pour emprunter, réserver et suivre vos lectures en ligne.',
        // Règles de prêt
        'loan_duration_days' => 14,
        'max_active_loans' => 3,
        'max_extensions' => 1,
        'extension_days' => 7,
        'daily_penalty_rate' => 5,
        'max_unpaid_penalties' => 50,       // au-delà, les nouveaux emprunts sont bloqués
        'lost_book_fee' => 200,
        'reservation_pickup_days' => 3,
        'membership_duration_months' => 12,
        'membership_fee' => 100,
        'bank_details' => '',
        // Notifications
        'email_notifications_enabled' => true,
        'reminder_days_before_due' => 2,
        // Divers
        'currency' => 'MAD',
        'default_theme' => 'system',
    ];

    // Paramètres visibles par tout le monde (site public). Les règles de prêt sont publiques aussi.
    public const PUBLIC_KEYS = [
        'library_name', 'logo_path', 'contact_email', 'contact_phone', 'contact_address', 'opening_hours',
        'about_text', 'loan_duration_days', 'max_active_loans', 'daily_penalty_rate', 'reservation_pickup_days',
        'bank_details', 'currency', 'default_theme', 'membership_fee', 'membership_duration_months', 'max_extensions', 'extension_days',
        'lost_book_fee', 'max_unpaid_penalties',
    ];

    public const NUMERIC_KEYS = [
        'loan_duration_days', 'max_active_loans', 'max_extensions', 'extension_days', 'daily_penalty_rate',
        'max_unpaid_penalties', 'lost_book_fee', 'reservation_pickup_days', 'membership_duration_months',
        'membership_fee', 'reminder_days_before_due',
    ];

    public static function all(): array
    {
        $stored = Cache::rememberForever('settings', fn () => Setting::pluck('value', 'key')->all());
        $values = [];
        foreach (self::DEFAULTS as $key => $default) {
            $raw = array_key_exists($key, $stored) ? $stored[$key] : $default;
            $values[$key] = self::cast($key, $raw);
        }
        $values['logo_url'] = PublicFiles::url($values['logo_path']);

        return $values;
    }

    public static function get(string $key): mixed
    {
        return self::all()[$key] ?? null;
    }

    public static function public(): array
    {
        $all = self::all();

        return array_intersect_key($all, array_flip([...self::PUBLIC_KEYS, 'logo_url']));
    }

    public static function set(array $values): void
    {
        foreach ($values as $key => $value) {
            if (! array_key_exists($key, self::DEFAULTS)) {
                continue;
            }
            if (is_bool($value)) {
                $value = $value ? '1' : '0';
            }
            Setting::updateOrCreate(['key' => $key], ['value' => $value === null ? null : (string) $value]);
        }
        Cache::forget('settings');
    }

    private static function cast(string $key, mixed $value): mixed
    {
        if (in_array($key, self::NUMERIC_KEYS, true)) {
            return $value + 0;
        }
        if (is_bool(self::DEFAULTS[$key])) {
            return filter_var($value, FILTER_VALIDATE_BOOLEAN);
        }

        return $value;
    }
}
