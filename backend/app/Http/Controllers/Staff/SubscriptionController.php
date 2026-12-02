<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Abonnements (inscriptions et renouvellements) — administrateur.
class SubscriptionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Subscription::with('member:id,first_name,last_name,membership_number,expires_at', 'creator:id,name');
        if ($type = $request->input('type')) {
            $query->where('type', $type);
        }
        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->date('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->date('to'));
        }
        if ($q = $request->input('q')) {
            $query->whereHas('member', fn ($m) => $m->search($q));
        }

        return response()->json([
            'page' => $query->latest()->paginate($request->integer('per_page', 15))->withQueryString(),
            'summary' => [
                'expiring_soon' => Member::whereBetween('expires_at', [today(), today()->addDays(30)])->count(),
                'expired' => Member::whereDate('expires_at', '<', today())->count(),
                'revenue_year' => (float) Subscription::whereYear('created_at', now()->year)->sum('amount'),
            ],
        ]);
    }
}
