<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Member;
use App\Models\Reservation;
use App\Notifications\LibraryNotification;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Réservations côté personnel : liste, validation, annulation, réservation au guichet.
class ReservationController extends Controller
{
    public function index(Request $request, ReservationService $service): JsonResponse
    {
        $query = Reservation::with('member:id,first_name,last_name,membership_number', 'book:id,title,isbn', 'copy:id,inventory_number,barcode');
        if ($status = $request->input('status')) {
            $status === 'actives' ? $query->whereIn('status', Reservation::ACTIVE_STATUSES) : $query->where('status', $status);
        }
        if ($q = $request->input('q')) {
            $query->where(fn ($w) => $w->whereHas('member', fn ($m) => $m->search($q))->orWhereHas('book', fn ($b) => $b->where('title', 'like', "%{$q}%")));
        }
        $page = $query->orderBy('reserved_at')->paginate($request->integer('per_page', 15))->withQueryString();
        $page->getCollection()->each(fn ($r) => $r->queue_position = $service->queuePosition($r));

        return response()->json($page);
    }

    public function store(Request $request, ReservationService $service): JsonResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'integer', 'exists:members,id'],
            'book_id' => ['required', 'integer', 'exists:books,id'],
        ]);
        $reservation = $service->reserve(Member::findOrFail($data['member_id']), Book::findOrFail($data['book_id']));
        $service->confirm($reservation, $request->user()); // réservation au guichet = validée directement

        return response()->json(['message' => 'Réservation enregistrée et validée.', 'reservation' => $reservation->refresh()], 201);
    }

    public function confirm(Request $request, Reservation $reservation, ReservationService $service): JsonResponse
    {
        $reservation = $service->confirm($reservation, $request->user());
        $message = $reservation->status === 'disponible'
            ? 'Réservation validée : un exemplaire a été mis de côté.'
            : 'Réservation validée : l\'adhérent est dans la file d\'attente.';

        return response()->json(['message' => $message, 'reservation' => $reservation]);
    }

    public function cancel(Request $request, Reservation $reservation, ReservationService $service): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);
        $service->cancel($reservation, $request->user(), $data['reason']);
        $reservation->member->user->notify(new LibraryNotification(
            'reservation_annulee', 'Réservation annulée',
            "Votre réservation pour « {$reservation->book->title} » a été annulée par la bibliothèque. Motif : {$data['reason']}",
            '/espace/reservations'
        ));

        return response()->json(['message' => 'Réservation annulée.']);
    }
}
