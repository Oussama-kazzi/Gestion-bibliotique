<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Loan;
use App\Models\Member;
use App\Services\LoanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Emprunts et retours (administrateur et bibliothécaire).
class LoanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Loan::with('member:id,first_name,last_name,membership_number', 'copy:id,book_id,inventory_number,barcode', 'copy.book:id,title,isbn', 'penalty');

        if ($status = $request->input('status')) {
            $status === 'ouverts' ? $query->whereIn('status', Loan::OPEN_STATUSES) : $query->where('status', $status);
        }
        if ($q = $request->input('q')) {
            $query->where(fn ($w) => $w->whereHas('member', fn ($m) => $m->search($q))
                ->orWhereHas('copy', fn ($c) => $c->where('barcode', $q)->orWhere('inventory_number', 'like', "%{$q}%")
                    ->orWhereHas('book', fn ($b) => $b->where('title', 'like', "%{$q}%"))));
        }
        if ($request->filled('from')) {
            $query->whereDate('borrowed_at', '>=', $request->date('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('borrowed_at', '<=', $request->date('to'));
        }
        if ($request->input('due') === 'aujourdhui') {
            $query->whereIn('status', Loan::OPEN_STATUSES)->whereDate('due_at', today());
        }

        $request->input('sort') === 'due' ? $query->orderBy('due_at') : $query->latest('borrowed_at')->latest('id');

        return response()->json($query->paginate($request->integer('per_page', 15))->withQueryString());
    }

    public function show(Loan $loan): JsonResponse
    {
        return response()->json($loan->load('member.user:id,email', 'copy.book.authors:id,name', 'librarian:id,name', 'extensions', 'penalty.payments'));
    }

    public function store(Request $request, LoanService $service): JsonResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'integer', 'exists:members,id'],
            'book_copy_id' => ['required', 'integer', 'exists:book_copies,id'],
        ]);
        $loan = $service->borrow(Member::findOrFail($data['member_id']), $data['book_copy_id'], $request->user());

        return response()->json(['message' => 'Emprunt enregistré. Retour prévu le '.$loan->due_at->format('d/m/Y').'.', 'loan' => $loan], 201);
    }

    public function return(Request $request, Loan $loan, LoanService $service): JsonResponse
    {
        $data = $request->validate([
            'condition' => ['required', Rule::in(['neuf', 'bon', 'moyen', 'abime'])],
            'maintenance' => ['nullable', 'boolean'],
        ]);
        $loan = $service->return($loan, $data['condition'], (bool) ($data['maintenance'] ?? false), $request->user());

        $message = 'Retour enregistré.';
        if ($loan->penalty) {
            $message .= " Retard de {$loan->penalty->days_late} jour(s) : pénalité de ".number_format((float) $loan->penalty->amount, 2, ',', ' ').' MAD.';
        }

        return response()->json(['message' => $message, 'loan' => $loan]);
    }

    public function lost(Loan $loan, LoanService $service): JsonResponse
    {
        return response()->json(['message' => 'Exemplaire déclaré perdu. Des frais de remplacement ont été appliqués.', 'loan' => $service->markLost($loan)]);
    }

    public function extend(Request $request, Loan $loan, LoanService $service): JsonResponse
    {
        $extension = $service->extend($loan, $request->user());

        return response()->json(['message' => 'Emprunt prolongé jusqu\'au '.$extension->new_due_at->format('d/m/Y').'.', 'loan' => $loan->refresh()]);
    }
}
