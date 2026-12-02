<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

// Profil de l'utilisateur connecté (tous les rôles).
class ProfileController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'first_name' => [Rule::requiredIf((bool) $user->member), 'nullable', 'string', 'max:80'],
            'last_name' => [Rule::requiredIf((bool) $user->member), 'nullable', 'string', 'max:80'],
            'name' => [Rule::requiredIf(! $user->member), 'nullable', 'string', 'max:160'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        if ($user->member) {
            $user->member->update([
                'first_name' => $data['first_name'], 'last_name' => $data['last_name'],
                'phone' => $data['phone'] ?? null, 'address' => $data['address'] ?? null,
            ]);
            $data['name'] = $data['first_name'].' '.$data['last_name'];
        }
        $user->update(['name' => $data['name'], 'email' => $data['email'], 'phone' => $data['phone'] ?? null]);
        ActivityLog::record('profil.modification', 'Mise à jour du profil', $user);

        return response()->json(['user' => AuthController::profile($user->refresh())]);
    }

    public function password(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);
        $request->user()->update(['password' => $request->password]);
        ActivityLog::record('profil.mot_de_passe', 'Changement du mot de passe', $request->user());

        return response()->json(['message' => 'Mot de passe modifié.']);
    }

    public function preferences(Request $request): JsonResponse
    {
        $data = $request->validate([
            'theme' => ['required', Rule::in(['light', 'dark', 'system'])],
            'email_notifications' => ['required', 'boolean'],
        ]);
        $request->user()->update($data);

        return response()->json(['user' => AuthController::profile($request->user())]);
    }

    // Photo de profil (adhérents) : image JPG/PNG/WEBP de 2 Mo maximum, stockée avec un nom aléatoire.
    public function photo(Request $request): JsonResponse
    {
        $member = $request->user()->member;
        abort_unless($member, 403, 'Seuls les adhérents ont une photo de carte.');
        $request->validate(['photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=4000,max_height=4000']]);

        if ($member->photo_path) {
            Storage::disk('public')->delete($member->photo_path);
        }
        $member->update(['photo_path' => $request->file('photo')->store('photos', 'public')]);

        return response()->json(['user' => AuthController::profile($request->user()->refresh())]);
    }
}
