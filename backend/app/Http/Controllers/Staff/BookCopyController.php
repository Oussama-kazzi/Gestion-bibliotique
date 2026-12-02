<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Book;
use App\Models\BookCopy;
use App\Models\Reservation;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

// Exemplaires physiques. Recherche par code : personnel ; création / modification : administrateur.
class BookCopyController extends Controller
{
    // Recherche par code-barres / QR code / numéro d'inventaire (scanner ou saisie manuelle).
    public function lookup(Request $request): JsonResponse
    {
        $code = trim((string) $request->validate(['code' => ['required', 'string', 'max:64']])['code']);
        $copy = BookCopy::where('barcode', $code)->orWhere('inventory_number', $code)
            ->with('book.authors:id,name', 'activeLoan.member:id,first_name,last_name,membership_number')->first();

        if (! $copy) {
            return response()->json(['message' => "Aucun exemplaire ne correspond au code « {$code} »."], 404);
        }
        $reservation = $copy->status === 'reserve'
            ? Reservation::where('book_copy_id', $copy->id)->where('status', 'disponible')->with('member:id,first_name,last_name,membership_number')->first()
            : null;

        return response()->json(['copy' => $copy, 'reservation' => $reservation]);
    }

    // Exemplaires disponibles d'un livre (pour l'écran "Nouvel emprunt")
    public function available(Book $book): JsonResponse
    {
        return response()->json($book->copies()->whereIn('status', ['disponible', 'reserve'])->orderBy('inventory_number')->get());
    }

    public function store(Request $request, Book $book): JsonResponse
    {
        Gate::authorize('manage-catalog');
        $data = $request->validate([
            'quantity' => ['nullable', 'integer', 'min:1', 'max:50'],
            'condition' => ['required', Rule::in(BookCopy::CONDITIONS)],
            'acquired_at' => ['nullable', 'date', 'before_or_equal:today'],
            'location' => ['nullable', 'string', 'max:50'],
        ]);

        $created = collect();
        for ($i = 0; $i < ($data['quantity'] ?? 1); $i++) {
            $copy = BookCopy::create([
                'book_id' => $book->id, 'condition' => $data['condition'],
                'acquired_at' => $data['acquired_at'] ?? today(), 'location' => $data['location'] ?? $book->shelf_location,
                'inventory_number' => 'TMP-'.uniqid('', true), 'barcode' => 'TMP-'.uniqid('', true), 'status' => 'disponible',
            ]);
            // Numéros uniques basés sur l'identifiant : INV-2026-000123 et BH000123
            $copy->update([
                'inventory_number' => sprintf('INV-%s-%06d', now()->format('Y'), $copy->id),
                'barcode' => sprintf('BH%08d', $copy->id),
            ]);
            $created->push($copy);
        }
        ActivityLog::record('exemplaire.creation', $created->count()." exemplaire(s) ajouté(s) pour « {$book->title} »", $book);

        // De nouveaux exemplaires peuvent satisfaire des réservations en attente.
        app(ReservationService::class)->assignNextCopy($book->id);

        return response()->json(['message' => $created->count().' exemplaire(s) ajouté(s).', 'copies' => $created], 201);
    }

    public function update(Request $request, BookCopy $copy): JsonResponse
    {
        Gate::authorize('manage-catalog');
        // Les statuts "emprunté" et "réservé" sont gérés uniquement par les emprunts et réservations.
        $data = $request->validate([
            'condition' => ['required', Rule::in(BookCopy::CONDITIONS)],
            'location' => ['nullable', 'string', 'max:50'],
            'status' => ['required', Rule::in(['disponible', 'maintenance', 'perdu', 'archive'])],
        ]);
        if (in_array($copy->status, ['emprunte', 'reserve'], true) && $data['status'] !== $copy->status) {
            return response()->json(['message' => 'Cet exemplaire est emprunté ou réservé : son statut changera automatiquement au retour.'], 422);
        }
        if (in_array($copy->status, ['emprunte', 'reserve'], true)) {
            unset($data['status']);
        }
        $copy->update($data);
        ActivityLog::record('exemplaire.modification', "Modification de l'exemplaire {$copy->inventory_number}", $copy, $data);
        if (($data['status'] ?? null) === 'disponible') {
            app(ReservationService::class)->assignNextCopy($copy->book_id);
        }

        return response()->json(['message' => 'Exemplaire modifié.', 'copy' => $copy->refresh()]);
    }

    public function destroy(BookCopy $copy): JsonResponse
    {
        Gate::authorize('manage-catalog');
        if ($copy->loans()->exists()) {
            return response()->json(['message' => 'Cet exemplaire a un historique d\'emprunts : passez-le au statut « Archivé ».'], 422);
        }
        $copy->delete();
        ActivityLog::record('exemplaire.suppression', "Suppression de l'exemplaire {$copy->inventory_number}");

        return response()->json(['message' => 'Exemplaire supprimé.']);
    }
}
