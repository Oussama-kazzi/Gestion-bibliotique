<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use App\Models\Role;
use App\Support\Settings;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

// Connexion, inscription, déconnexion et mot de passe oublié.
class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'method' => ['required', 'in:cash,transfer'],
            'proof' => ['required_if:method,transfer', 'prohibited_if:method,cash', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:512'],
            'address' => ['nullable', 'string', 'max:255'],
            'password' => ['required', 'confirmed', PasswordRule::defaults()],
        ]);

        if ($data['method'] === 'transfer' && ! Settings::get('bank_details')) {
            throw ValidationException::withMessages(['method' => 'Le virement est actuellement indisponible.']);
        }

        $token = Str::random(48);
        DB::transaction(function () use ($data, $request, $token) {
            $user = User::where('email', $data['email'])->lockForUpdate()->first();
            if ($user) {
                $previous = DB::table('registrations')->where('user_id', $user->id)->latest('id')->lockForUpdate()->first(['status', 'payment_status']);
                if ($previous?->status === 'rejected' && $previous->payment_status === 'confirmed' && Hash::check($data['password'], $user->password)) {
                    throw ValidationException::withMessages(['email' => 'Un paiement a déjà été reçu. Contactez le guichet avec votre dossier.']);
                }
                if (! $previous || $previous->status !== 'rejected' || ! Hash::check($data['password'], $user->password)) {
                    throw ValidationException::withMessages(['email' => 'Cette adresse est déjà utilisée.']);
                }
            } else {
                $user = new User;
            }
            $user->forceFill([
                'role_id' => Role::idFor(User::MEMBER), 'is_active' => false,
                'email' => $data['email'], 'password' => $data['password'],
                'name' => $data['first_name'].' '.$data['last_name'], 'phone' => $data['phone'] ?? null,
            ])->save();
            $file = $request->file('proof');
            DB::table('registrations')->insert([
                'user_id' => $user->id,
                'first_name' => $data['first_name'], 'last_name' => $data['last_name'],
                'address' => $data['address'] ?? null, 'method' => $data['method'],
                'tracking_hash' => hash('sha256', $token), 'amount' => Settings::get('membership_fee'), 'payment_status' => $file ? 'review' : 'pending',
                'proof' => $file ? base64_encode($file->getContent()) : null, 'proof_type' => $file?->getMimeType(),
                'status' => 'pending', 'reason' => null, 'confirmed_by' => null, 'confirmed_at' => null,
                'reviewed_by' => null, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }, 3);
        return response()->json(['token' => $token, 'message' => "Votre demande d'inscription a bien été reçue."], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $guard = Auth::guard('web');
        $activeAccount = function (User $user): bool {
            if ($user->is_active) {
                return true;
            }

            $application = DB::table('registrations')->where('user_id', $user->id)->latest('id')->first(['status', 'reason', 'payment_status']);
            $message = match ($application?->status) {
                'pending' => 'Votre inscription est en attente de validation. '.($application->payment_status === 'confirmed' ? 'Paiement confirmé.' : 'Paiement en attente de confirmation.'),
                'rejected' => 'Inscription refusée : '.$application->reason.($application->payment_status === 'confirmed' ? '. Contactez le guichet pour votre paiement.' : '. Vous pouvez soumettre une nouvelle demande avec vos identifiants.'),
                default => 'Ce compte est désactivé. Contactez la bibliothèque.',
            };
            throw ValidationException::withMessages(['email' => $message]);
        };
        if (! $guard->attemptWhen($credentials, $activeAccount, $request->boolean('remember'))) {
            throw ValidationException::withMessages(['email' => __('auth.failed')]);
        }
        $user = $guard->user();

        // Nouvelle session après connexion (protection contre la fixation de session)
        $request->session()->regenerate();
        $user->update(['last_login_at' => now()]);
        ActivityLog::record('connexion', "Connexion de {$user->email}", $user);

        return response()->json(['user' => $this->profile($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Vous êtes déconnecté.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->profile($request->user())]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email']]);
        Password::sendResetLink($request->only('email'));

        // Même réponse que le compte existe ou non (on ne révèle pas les adresses enregistrées).
        return response()->json(['message' => __('passwords.sent')]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'token' => ['required'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::defaults()],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => __($status)]);
        }

        return response()->json(['message' => __('passwords.reset')]);
    }

    // Profil renvoyé au frontend (rôle + fiche adhérent éventuelle).
    public static function profile(User $user): array
    {
        $user->loadMissing('role', 'member');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role->name,
            'role_label' => $user->role->label,
            'theme' => $user->theme,
            'email_notifications' => $user->email_notifications,
            'member' => $user->member,
        ];
    }
}
