<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use App\Support\PublicFiles;
use App\Support\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

// Fonctions réservées à l'administrateur : personnel, paramètres, journal d'activité.
class AdminController extends Controller
{
    // ---- Personnel (bibliothécaires et administrateurs) ----
    public function staffIndex(Request $request): JsonResponse
    {
        $query = User::whereHas('role', fn ($q) => $q->whereIn('name', [User::ADMIN, User::LIBRARIAN]))->orderBy('name');
        if ($q = $request->input('q')) {
            $query->where(fn ($w) => $w->where('name', 'like', "%{$q}%")->orWhere('email', 'like', "%{$q}%"));
        }

        return response()->json($query->paginate(20));
    }

    public function staffStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'role' => ['required', Rule::in([User::ADMIN, User::LIBRARIAN])],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);
        $user = User::create([...$data, 'role_id' => Role::idFor($data['role'])]);
        ActivityLog::record('personnel.creation', "Création du compte {$user->role->label} : {$user->email}", $user);

        return response()->json(['message' => 'Compte créé.', 'user' => $user], 201);
    }

    public function staffUpdate(Request $request, User $user): JsonResponse
    {
        abort_unless($user->isStaff(), 404);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'role' => ['required', Rule::in([User::ADMIN, User::LIBRARIAN])],
            'is_active' => ['required', 'boolean'],
            'password' => ['nullable', 'confirmed', Password::defaults()],
        ]);
        // Sécurité : l'administrateur ne peut pas se retirer ses propres droits ni se désactiver.
        if ($user->is($request->user()) && ($data['role'] !== User::ADMIN || ! $data['is_active'])) {
            return response()->json(['message' => 'Vous ne pouvez pas retirer vos propres droits d\'administrateur ni désactiver votre compte.'], 422);
        }
        $user->update([
            ...collect($data)->except(['role', 'password'])->all(),
            'role_id' => Role::idFor($data['role']),
            ...(! empty($data['password']) ? ['password' => $data['password']] : []),
        ]);
        ActivityLog::record('personnel.modification', "Modification du compte {$user->email}", $user, ['role' => $data['role'], 'actif' => $data['is_active']]);

        return response()->json(['message' => 'Compte modifié.', 'user' => $user->refresh()]);
    }

    // ---- Paramètres ----
    public function settings(): JsonResponse
    {
        return response()->json(Settings::all());
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'library_name' => ['required', 'string', 'max:80'],
            'contact_email' => ['required', 'email'],
            'contact_phone' => ['nullable', 'string', 'max:30'],
            'contact_address' => ['nullable', 'string', 'max:255'],
            'opening_hours' => ['nullable', 'string', 'max:500'],
            'about_text' => ['nullable', 'string', 'max:3000'],
            'loan_duration_days' => ['required', 'integer', 'min:1', 'max:120'],
            'max_active_loans' => ['required', 'integer', 'min:1', 'max:30'],
            'max_extensions' => ['required', 'integer', 'min:0', 'max:10'],
            'extension_days' => ['required', 'integer', 'min:1', 'max:60'],
            'daily_penalty_rate' => ['required', 'numeric', 'min:0', 'max:1000'],
            'max_unpaid_penalties' => ['required', 'numeric', 'min:0', 'max:100000'],
            'lost_book_fee' => ['required', 'numeric', 'min:0', 'max:100000'],
            'reservation_pickup_days' => ['required', 'integer', 'min:1', 'max:30'],
            'membership_duration_months' => ['required', 'integer', 'min:1', 'max:60'],
            'bank_details' => ['nullable', 'string', 'max:500'],
            'membership_fee' => ['required', 'numeric', 'min:0', 'max:100000'],
            'email_notifications_enabled' => ['required', 'boolean'],
            'reminder_days_before_due' => ['required', 'integer', 'min:0', 'max:30'],
            'currency' => ['required', 'string', 'max:5'],
            'default_theme' => ['required', Rule::in(['light', 'dark', 'system'])],
        ]);
        Settings::set($data);
        ActivityLog::record('parametres.modification', 'Modification des paramètres de la bibliothèque', null, $data);

        return response()->json(['message' => 'Paramètres enregistrés.', 'settings' => Settings::all()]);
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $request->validate(['logo' => ['required', 'image', 'mimes:png,jpg,jpeg,webp', 'max:1024']]);
        PublicFiles::replace($request->file('logo'), 'logos', Settings::get('logo_path'), fn (string $path) => Settings::set(['logo_path' => $path]));
        ActivityLog::record('parametres.logo', 'Nouveau logo de la bibliothèque');

        return response()->json(['message' => 'Logo mis à jour.', 'settings' => Settings::all()]);
    }

    // ---- Journal d'activité ----
    public function activityLogs(Request $request): JsonResponse
    {
        $query = ActivityLog::with('user:id,name,email')->latest('created_at')->latest('id');
        if ($q = $request->input('q')) {
            $query->where(fn ($w) => $w->where('description', 'like', "%{$q}%")->orWhere('action', 'like', "%{$q}%"));
        }
        if ($action = $request->input('action')) {
            $query->where('action', 'like', $action.'%');
        }
        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->date('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->date('to'));
        }

        return response()->json($query->paginate(25)->withQueryString());
    }
}
