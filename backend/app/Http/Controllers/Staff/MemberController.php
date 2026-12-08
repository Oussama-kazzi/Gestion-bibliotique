<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Loan;
use App\Models\Member;
use App\Models\Reservation;
use App\Services\LoanService;
use App\Services\MemberService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Support\Settings;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rule;

// Gestion des adhérents (administrateur et bibliothécaire).
class MemberController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Member::with('user:id,email,is_active')->search($request->input('q'))
            ->withCount(['loans as open_loans_count' => fn ($q) => $q->whereIn('status', Loan::OPEN_STATUSES)]);

        match ($request->input('status')) {
            'actif' => $query->where('status', 'actif')->whereDate('expires_at', '>=', today()),
            'expire' => $query->whereDate('expires_at', '<', today()),
            'suspendu' => $query->where('status', 'suspendu'),
            default => null,
        };

        $sort = $request->input('sort', 'recent');
        match ($sort) {
            'name' => $query->orderBy('last_name')->orderBy('first_name'),
            'expiration' => $query->orderBy('expires_at'),
            default => $query->latest(),
        };

        return response()->json($query->paginate($request->integer('per_page', 15))->withQueryString());
    }

    public function store(Request $request, MemberService $service): JsonResponse
    {
        $data = $this->validated($request);
        $request->validate(['payment_received' => ['accepted']]);
        $member = DB::transaction(function () use ($service, $data, $request) {
            $staff = $request->user();
            $amount = Settings::get('membership_fee');
            unset($data['registered_at'], $data['expires_at']);
            $member = $service->register([...$data, 'amount' => $amount], null, $staff);
            DB::table('registrations')->insert([
                'user_id' => $member->user_id, 'first_name' => $member->first_name, 'last_name' => $member->last_name,
                'address' => $member->address, 'amount' => $amount, 'method' => 'cash', 'payment_status' => 'confirmed',
                'status' => 'approved', 'confirmed_by' => $staff->id, 'reviewed_by' => $staff->id,
                'confirmed_at' => now(), 'created_at' => now(), 'updated_at' => now(),
            ]);
            ActivityLog::record('inscription.confirm', 'Paiement reçu au guichet', $member, ['amount' => $amount]);
            ActivityLog::record('inscription.approve', 'Inscription approuvée au guichet', $member);
            return $member;
        });

        // Le mot de passe est choisi par l'adhérent lui-même via le lien reçu par e-mail.
        Password::sendResetLink(['email' => $member->user->email]);

        return response()->json(['message' => 'Adhérent inscrit. Un lien pour choisir son mot de passe lui a été envoyé.', 'member' => $member], 201);
    }

    public function show(Member $member, LoanService $loans): JsonResponse
    {
        $member->load('user:id,email,is_active,last_login_at', 'subscriptions.creator:id,name');

        return response()->json([
            'member' => $member,
            'loans' => $member->loans()->with('copy.book:id,title,isbn', 'penalty')->latest('borrowed_at')->latest('id')->limit(50)->get(),
            'reservations' => $member->reservations()->with('book:id,title')->latest('reserved_at')->limit(30)->get(),
            'penalties' => $member->penalties()->with('payments', 'loan.copy.book:id,title')->latest()->get(),
            'unpaid_total' => $member->unpaidPenaltiesTotal(),
            'eligibility' => $loans->eligibilityProblems($member),
        ]);
    }

    public function update(Request $request, Member $member): JsonResponse
    {
        $data = $this->validated($request, $member);
        $member->update(collect($data)->except('email')->all());
        $member->user->update(['email' => $data['email'], 'phone' => $data['phone'] ?? null, 'name' => $member->full_name]);
        ActivityLog::record('adherent.modification', "Modification de l'adhérent {$member->full_name}", $member);

        return response()->json(['message' => 'Adhérent modifié.', 'member' => $member->refresh()]);
    }

    public function renew(Request $request, Member $member, MemberService $service): JsonResponse
    {
        $data = $request->validate(['months' => ['nullable', 'integer', 'min:1', 'max:60']]);
        $member = $service->renew($member, $request->user(), $data['months'] ?? null);

        return response()->json(['message' => 'Adhésion renouvelée jusqu\'au '.$member->expires_at->format('d/m/Y').'.', 'member' => $member]);
    }

    // Activer / suspendre le compte (un compte suspendu ne peut ni se connecter ni emprunter).
    public function toggleStatus(Member $member): JsonResponse
    {
        $active = $member->status !== 'actif';
        $member->update(['status' => $active ? 'actif' : 'suspendu']);
        $member->user->update(['is_active' => $active]);
        ActivityLog::record($active ? 'adherent.activation' : 'adherent.suspension',
            ($active ? 'Activation' : 'Suspension')." du compte de {$member->full_name}", $member);

        return response()->json(['message' => $active ? 'Compte activé.' : 'Compte suspendu.', 'member' => $member]);
    }

    public function destroy(Member $member): JsonResponse
    {
        if ($member->loans()->exists() || $member->penalties()->exists()) {
            return response()->json(['message' => 'Impossible de supprimer un adhérent qui a un historique d\'emprunts ou de pénalités. Suspendez plutôt son compte.'], 422);
        }
        $name = $member->full_name;
        $user = $member->user;
        $member->reservations()->whereIn('status', Reservation::ACTIVE_STATUSES)->update(['status' => 'annulee']);
        $member->delete();
        $user->delete();
        ActivityLog::record('adherent.suppression', "Suppression de l'adhérent {$name}");

        return response()->json(['message' => 'Adhérent supprimé.']);
    }

    // Vérification rapide avant un emprunt (utilisée par l'écran "Nouvel emprunt").
    public function eligibility(Member $member, LoanService $loans): JsonResponse
    {
        return response()->json([
            'member' => $member->loadCount(['loans as open_loans_count' => fn ($q) => $q->whereIn('status', Loan::OPEN_STATUSES)]),
            'problems' => $loans->eligibilityProblems($member),
            'unpaid_total' => $member->unpaidPenaltiesTotal(),
            'ready_reservations' => $member->reservations()->where('status', 'disponible')->with('copy', 'book:id,title')->get(),
        ]);
    }

    private function validated(Request $request, ?Member $member = null): array
    {
        return $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($member?->user_id)],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9 +().-]{6,30}$/'],
            'address' => ['nullable', 'string', 'max:255'],
            'registered_at' => [$member ? 'required' : 'nullable', 'date'],
            'expires_at' => [$member ? 'required' : 'nullable', 'date', 'after_or_equal:registered_at'],
        ]);
    }
}
