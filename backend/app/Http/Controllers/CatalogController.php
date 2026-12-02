<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\Reservation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Catalogue public : recherche, filtres, tri, pagination et fiche d'un livre.
class CatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:120'],
            'author_id' => ['nullable', 'integer'],
            'language' => ['nullable', 'string', 'max:30'],
            'sort' => ['nullable', 'in:title,recent,popular,year'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:60'],
        ]);

        $query = self::filteredQuery($request)->where('is_archived', false);

        return response()->json($query->paginate($request->integer('per_page', 12))->withQueryString());
    }

    // Requête de recherche partagée avec la gestion des livres (BookController).
    public static function filteredQuery(Request $request): Builder
    {
        $query = Book::query()->withAvailability()->with('authors:id,name', 'category:id,name,slug', 'publisher:id,name')
            ->search($request->input('q'));

        if ($category = $request->input('category')) {
            $query->whereHas('category', fn (Builder $q) => is_numeric($category) ? $q->whereKey($category) : $q->where('slug', $category));
        }
        if ($request->filled('author_id')) {
            $query->whereHas('authors', fn (Builder $q) => $q->whereKey($request->integer('author_id')));
        }
        if ($request->filled('publisher_id')) {
            $query->where('publisher_id', $request->integer('publisher_id'));
        }
        if ($request->filled('language')) {
            $query->where('language', $request->input('language'));
        }
        if ($request->boolean('available')) {
            $query->whereHas('copies', fn (Builder $q) => $q->where('status', 'disponible'));
        }

        match ($request->input('sort')) {
            'recent' => $query->latest(),
            'popular' => $query->withCount('loans')->orderByDesc('loans_count'),
            'year' => $query->orderByDesc('published_at'),
            default => $query->orderBy('title'),
        };

        return $query;
    }

    public function show(Request $request, Book $book): JsonResponse
    {
        $user = $request->user('sanctum');
        abort_if($book->is_archived && ! $user?->isStaff(), 404);

        $book->load('authors:id,name,biography', 'category:id,name,slug', 'publisher:id,name,country')
            ->loadCount([
                'copies as copies_count' => fn ($q) => $q->whereNotIn('status', ['archive', 'perdu']),
                'copies as available_copies_count' => fn ($q) => $q->where('status', 'disponible'),
                'reservations as queue_count' => fn ($q) => $q->whereIn('status', ['en_attente', 'confirmee']),
            ]);

        $similar = Book::where('category_id', $book->category_id)->whereKeyNot($book->id)->where('is_archived', false)
            ->withAvailability()->with('authors:id,name')->inRandomOrder()->limit(6)->get();

        // Informations personnelles de l'adhérent connecté (favori, réservation en cours)
        $personal = null;
        if ($member = $user?->member) {
            $personal = [
                'is_favorite' => $member->favoriteBooks()->whereKey($book->id)->exists(),
                'reservation' => Reservation::where('member_id', $member->id)->where('book_id', $book->id)
                    ->whereIn('status', Reservation::ACTIVE_STATUSES)->first(),
            ];
        }

        return response()->json(['book' => $book, 'similar' => $similar, 'personal' => $personal]);
    }
}
