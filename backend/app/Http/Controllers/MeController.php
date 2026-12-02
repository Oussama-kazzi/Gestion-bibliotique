<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\Loan;
use App\Models\Member;
use App\Models\Reservation;
use App\Services\LoanService;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Espace adhérent. Toutes les requêtes sont limitées à l'adhérent connecté :
// un adhérent ne peut jamais lire les données d'un autre.
class MeController extends Controller
{
    private function member(Request $request): Member
    {
        $member = $request->user()->member;
        abort_unless($member, 403, 'Aucune fiche adhérent n\'est associée à ce compte.');

        return $member;
    }

    public function dashboard(Request $request, ReservationService $reservations): JsonResponse
    {
        $member = $this->member($request);
        $openLoans = $member->loans()->whereIn('status', Loan::OPEN_STATUSES)->with('copy.book.authors:id,name')->orderBy('due_at')->get();
        $activeReservations = $member->reservations()->whereIn('status', Reservation::ACTIVE_STATUSES)->with('book.authors:id,name')->orderBy('reserved_at')->get()
            ->each(fn ($r) => $r->queue_position = $reservations->queuePosition($r));

        // Recommandations : livres disponibles des catégories que l'adhérent emprunte le plus
        $categoryIds = Book::whereIn('id', $member->loans()->join('book_copies', 'book_copies.id', '=', 'loans.book_copy_id')->select('book_copies.book_id'))
            ->pluck('category_id')->countBy()->sortDesc()->keys()->take(3);
        $readBookIds = $member->loans()->join('book_copies', 'book_copies.id', '=', 'loans.book_copy_id')->pluck('book_copies.book_id');
        $recommended = Book::where('is_archived', false)
            ->when($categoryIds->isNotEmpty(), fn ($q) => $q->whereIn('category_id', $categoryIds))
            ->whereNotIn('id', $readBookIds)->withAvailability()->with('authors:id,name')
            ->withCount('loans')->orderByDesc('loans_count')->limit(6)->get();

        return response()->json([
            'member' => $member,
            'loans' => $openLoans,
            'overdue_count' => $openLoans->where('status', 'en_retard')->count(),
            'reservations' => $activeReservations,
            'unpaid_penalties' => $member->unpaidPenaltiesTotal(),
            'favorites' => $member->favoriteBooks()->withAvailability()->with('authors:id,name')->latest('favorites.created_at')->limit(6)->get(),
            'recommended' => $recommended,
            'notifications' => $request->user()->notifications()->latest()->limit(5)->get(),
            'total_loans' => $member->loans()->count(),
        ]);
    }

    public function loans(Request $request): JsonResponse
    {
        $member = $this->member($request);
        $loans = $member->loans()->with('copy.book.authors:id,name', 'extensions', 'penalty')
            ->when($request->input('status') === 'actifs', fn ($q) => $q->whereIn('status', Loan::OPEN_STATUSES))
            ->when($request->input('status') === 'historique', fn ($q) => $q->whereNotIn('status', Loan::OPEN_STATUSES))
            ->latest('borrowed_at')->latest('id')->paginate(15);

        return response()->json($loans);
    }

    public function extend(Request $request, Loan $loan, LoanService $service): JsonResponse
    {
        abort_unless($loan->member_id === $this->member($request)->id, 403);
        $extension = $service->extend($loan, $request->user());

        return response()->json([
            'message' => 'Prolongation accordée jusqu\'au '.$extension->new_due_at->format('d/m/Y').'.',
            'loan' => $loan->refresh(),
        ]);
    }

    public function reservations(Request $request, ReservationService $service): JsonResponse
    {
        $reservations = $this->member($request)->reservations()->with('book.authors:id,name')->latest('reserved_at')->get()
            ->each(fn ($r) => $r->queue_position = $service->queuePosition($r));

        return response()->json($reservations);
    }

    public function reserve(Request $request, ReservationService $service): JsonResponse
    {
        $data = $request->validate(['book_id' => ['required', 'integer', 'exists:books,id']]);
        $reservation = $service->reserve($this->member($request), Book::findOrFail($data['book_id']));

        return response()->json([
            'message' => 'Réservation enregistrée. Elle sera validée par la bibliothèque.',
            'reservation' => $reservation,
        ], 201);
    }

    public function cancelReservation(Request $request, Reservation $reservation, ReservationService $service): JsonResponse
    {
        abort_unless($reservation->member_id === $this->member($request)->id, 403);
        $service->cancel($reservation, $request->user(), 'Annulée par l\'adhérent');

        return response()->json(['message' => 'Réservation annulée.']);
    }

    public function penalties(Request $request): JsonResponse
    {
        $member = $this->member($request);

        return response()->json([
            'penalties' => $member->penalties()->with('loan.copy.book:id,title', 'payments')->latest()->get(),
            'unpaid_total' => $member->unpaidPenaltiesTotal(),
        ]);
    }

    public function favorites(Request $request): JsonResponse
    {
        return response()->json(
            $this->member($request)->favoriteBooks()->withAvailability()->with('authors:id,name', 'category:id,name')
                ->latest('favorites.created_at')->get()
        );
    }

    public function toggleFavorite(Request $request, Book $book): JsonResponse
    {
        $member = $this->member($request);
        $result = $member->favoriteBooks()->toggle($book->id);
        $added = ! empty($result['attached']);

        return response()->json([
            'is_favorite' => $added,
            'message' => $added ? 'Ajouté à vos favoris.' : 'Retiré de vos favoris.',
        ]);
    }

    public function card(Request $request): JsonResponse
    {
        $member = $this->member($request)->load('user:id,email');

        return response()->json(['member' => $member]);
    }
}
