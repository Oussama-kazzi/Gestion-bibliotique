<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Penalty;
use App\Services\PenaltyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

// Pénalités et paiements. L'annulation est réservée à l'administrateur (avec motif obligatoire).
class PenaltyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Penalty::with('member:id,first_name,last_name,membership_number', 'loan.copy.book:id,title', 'payments');
        if ($status = $request->input('status')) {
            $status === 'a_regler' ? $query->whereIn('status', ['impayee', 'partielle']) : $query->where('status', $status);
        }
        if ($q = $request->input('q')) {
            $query->whereHas('member', fn ($m) => $m->search($q));
        }
        if ($request->filled('member_id')) {
            $query->where('member_id', $request->integer('member_id'));
        }

        return response()->json([
            'page' => $query->latest()->paginate($request->integer('per_page', 15))->withQueryString(),
            'totals' => [
                'unpaid' => (float) Penalty::whereIn('status', ['impayee', 'partielle'])->selectRaw('COALESCE(SUM(amount - paid_amount),0) t')->value('t'),
                'collected' => (float) Payment::sum('amount'),
            ],
        ]);
    }

    public function pay(Request $request, Penalty $penalty, PenaltyService $service): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:100000'],
            'method' => ['required', Rule::in(['especes', 'carte', 'virement'])],
        ]);
        $payment = $service->pay($penalty, (float) $data['amount'], $data['method'], $request->user());

        return response()->json(['message' => 'Paiement enregistré (réf. '.$payment->reference.').', 'payment' => $payment->load('penalty')], 201);
    }

    public function cancel(Request $request, Penalty $penalty, PenaltyService $service): JsonResponse
    {
        Gate::authorize('cancel-penalty');
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:255']]);

        return response()->json(['message' => 'Pénalité annulée.', 'penalty' => $service->cancel($penalty, $data['reason'], $request->user())]);
    }

    // Données du reçu de paiement (affiché et imprimé par le frontend)
    public function receipt(Payment $payment): JsonResponse
    {
        return response()->json($payment->load('penalty.member', 'penalty.loan.copy.book:id,title', 'receiver:id,name'));
    }
}
