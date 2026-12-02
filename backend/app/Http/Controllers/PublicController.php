<?php

namespace App\Http\Controllers;

use App\Models\Author;
use App\Models\Book;
use App\Models\BookCopy;
use App\Models\Category;
use App\Models\Loan;
use App\Models\Member;
use App\Models\Publisher;
use App\Support\Settings;
use Illuminate\Http\JsonResponse;

// Données publiques (site vitrine) : paramètres, page d'accueil, listes de référence.
class PublicController extends Controller
{
    public function settings(): JsonResponse
    {
        return response()->json(Settings::public());
    }

    public function home(): JsonResponse
    {
        $base = fn () => Book::query()->where('is_archived', false)->withAvailability()->with('authors:id,name', 'category:id,name,slug');

        // Catégories avec quelques couvertures réelles (pour les visuels de la page d'accueil)
        $categories = Category::withCount(['books' => fn ($q) => $q->where('is_archived', false)])
            ->orderByDesc('books_count')->limit(8)->get()
            ->each(fn (Category $c) => $c->setAttribute('sample_books', $c->books()->where('is_archived', false)
                ->orderByRaw('cover_path is null')->latest('id')->limit(3)->get(['id', 'title', 'isbn', 'cover_path'])));

        return response()->json([
            'new_arrivals' => $base()->latest()->limit(12)->get(),
            'popular' => $base()->withCount('loans')->orderByDesc('loans_count')->limit(12)->get(),
            'categories' => $categories,
            // Statistiques agrégées uniquement (aucune donnée personnelle)
            'stats' => [
                'books' => Book::where('is_archived', false)->count(),
                'copies' => BookCopy::whereNotIn('status', ['perdu', 'archive'])->count(),
                'members' => Member::count(),
                'categories' => Category::count(),
                'authors' => Author::count(),
                'loans_completed' => Loan::where('status', 'retourne')->count(),
            ],
        ]);
    }

    public function categories(): JsonResponse
    {
        return response()->json(
            Category::withCount(['books' => fn ($q) => $q->where('is_archived', false)])->orderBy('name')->get()
        );
    }

    public function authors(): JsonResponse
    {
        return response()->json(Author::orderBy('name')->get(['id', 'name']));
    }

    public function publishers(): JsonResponse
    {
        return response()->json(Publisher::orderBy('name')->get(['id', 'name', 'country']));
    }

    public function languages(): JsonResponse
    {
        return response()->json(Book::where('is_archived', false)->distinct()->orderBy('language')->pluck('language'));
    }
}
