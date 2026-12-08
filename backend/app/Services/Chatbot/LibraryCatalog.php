<?php

namespace App\Services\Chatbot;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use App\Models\Loan;
use App\Support\Settings;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

// Seule porte d'entrée de l'assistant vers les données : des fonctions en LECTURE SEULE, aux paramètres validés.
// - Aucune requête SQL n'est fabriquée à partir du texte de l'utilisateur ou du modèle : uniquement Eloquent + bindings.
// - Seuls des livres non archivés et des informations publiques sont renvoyés : jamais d'adhérent, d'emprunteur,
//   d'e-mail, de code-barres ni de numéro d'inventaire.
// - La disponibilité est recalculée en base à chaque appel (pas de cache).
class LibraryCatalog
{
    public const MAX_RESULTS = 8;

    // ---------- Livres ----------

    // Recherche par texte libre (titre, auteur, ISBN), auteur, catégorie ; tolère les fautes de frappe.
    // "match" indique comment les résultats ont été trouvés : exact, category, similar (approchant) ou none.
    public function searchBooks(?string $query = null, ?string $author = null, ?string $category = null, bool $availableOnly = false, int $limit = 6): array
    {
        $query = $this->clean($query);
        $author = $this->clean($author);
        $category = $this->clean($category);
        $limit = max(1, min($limit, self::MAX_RESULTS));

        $categoryIds = $category ? $this->matchCategories($category)->pluck('id')->all() : [];
        $authorIds = $author ? $this->matchAuthors($author)->pluck('id')->all() : [];

        if (($category && ! $categoryIds) || ($author && ! $authorIds)) {
            return $this->result([], 'none', 0, [
                'category_not_found' => $category && ! $categoryIds ? $category : null,
                'author_not_found' => $author && ! $authorIds ? $author : null,
            ]);
        }

        $base = function () use ($categoryIds, $authorIds, $availableOnly): Builder {
            $q = $this->baseQuery();
            if ($categoryIds) {
                $q->whereIn('category_id', $categoryIds);
            }
            if ($authorIds) {
                $q->whereHas('authors', fn (Builder $a) => $a->whereIn('authors.id', $authorIds));
            }
            if ($availableOnly) {
                $q->whereHas('copies', fn (Builder $c) => $c->where('status', 'disponible'));
            }

            return $q;
        };

        if (! $query) {
            $q = $base();
            $total = (clone $q)->count();

            return $this->result($this->format($q->orderByDesc('available_copies_count')->orderBy('title')->limit($limit)->get()), $total ? 'exact' : 'none', $total);
        }

        // 1. Correspondance directe (titre, auteur, ISBN)
        $q = $base()->where(function (Builder $w) use ($query) {
            $like = '%'.$this->escapeLike($query).'%';
            $w->where('title', 'like', $like)->orWhere('isbn', 'like', $like)
                ->orWhereHas('authors', fn (Builder $a) => $a->where('name', 'like', $like));
        });
        $total = (clone $q)->count();
        if ($total > 0) {
            return $this->result($this->format($q->orderBy('title')->limit($limit)->get()), 'exact', $total);
        }

        // 2. Le texte désigne une catégorie (« programmation », « romans »…)
        if (! $categoryIds && ($ids = $this->matchCategories($query)->pluck('id')->all())) {
            $q = $base()->whereIn('category_id', $ids);
            $total = (clone $q)->count();
            if ($total > 0) {
                return $this->result($this->format($q->orderByDesc('available_copies_count')->orderBy('title')->limit($limit)->get()), 'category', $total);
            }
        }

        // 3. Recherche approchante (fautes d'orthographe, accents oubliés) sur les titres et les auteurs
        $ids = $this->fuzzyBookIds($query, $limit);
        if ($ids) {
            $books = $base()->whereKey($ids)->get()->sortBy(fn (Book $b) => array_search($b->id, $ids))->values();
            if ($books->isNotEmpty()) {
                return $this->result($this->format($books), 'similar', $books->count());
            }
        }

        return $this->result([], 'none', 0);
    }

    // Fiche détaillée d'un livre : exemplaires par statut, emplacements, file d'attente, prochain retour prévu.
    public function bookDetails(int $id): ?array
    {
        $book = $this->baseQuery()->with('publisher:id,name')->find($id);
        if (! $book) {
            return null;
        }

        $copies = $book->copies()->whereNotIn('status', ['archive', 'perdu'])->get(['status', 'location']);
        $nextReturn = Loan::whereIn('status', Loan::OPEN_STATUSES)
            ->whereHas('copy', fn (Builder $c) => $c->where('book_id', $book->id))->min('due_at');

        return [
            ...$this->formatBook($book),
            'publisher' => $book->publisher?->name,
            'pages' => $book->pages,
            'description' => Str::limit((string) $book->description, 600),
            'copies_by_status' => $copies->countBy('status')->all(),
            'available_locations' => $copies->where('status', 'disponible')->pluck('location')->filter()->unique()->values()->all(),
            'reservation_queue' => $book->reservations()->whereIn('status', ['en_attente', 'confirmee'])->count(),
            'next_expected_return' => $nextReturn ? substr((string) $nextReturn, 0, 10) : null,
        ];
    }

    // Recherche d'un livre par titre exact ou approchant (pour « ce livre », « le livre X »).
    public function findBookByTitle(string $title): ?array
    {
        $found = $this->searchBooks($title, limit: 1);

        return $found['books'] ? $this->bookDetails($found['books'][0]['id']) : null;
    }

    // ---------- Référentiels et règles ----------

    public function categories(): array
    {
        return Category::withCount(['books' => fn ($q) => $q->where('is_archived', false)])->orderBy('name')->get()
            ->map(fn (Category $c) => ['name' => $c->name, 'description' => $c->description, 'books' => $c->books_count])->all();
    }

    // Paramètres publics de la bibliothèque (ceux que le site affiche déjà) et procédures du site.
    public function libraryInfo(): array
    {
        $s = Settings::public();

        return [
            'name' => $s['library_name'],
            'opening_hours' => $s['opening_hours'],
            'address' => $s['contact_address'],
            'phone' => $s['contact_phone'],
            'email' => $s['contact_email'],
            'currency' => $s['currency'],
            'membership_fee' => $s['membership_fee'],
            'membership_duration_months' => $s['membership_duration_months'],
            'loan_duration_days' => $s['loan_duration_days'],
            'max_active_loans' => $s['max_active_loans'],
            'max_extensions' => $s['max_extensions'],
            'extension_days' => $s['extension_days'],
            'daily_penalty_rate' => $s['daily_penalty_rate'],
            'lost_book_fee' => $s['lost_book_fee'],
            'max_unpaid_penalties_before_block' => $s['max_unpaid_penalties'],
            'reservation_pickup_days' => $s['reservation_pickup_days'],
            'how_to_register' => "Déposer une demande en ligne ou s’inscrire au guichet. Le personnel confirme le paiement et approuve la demande avant l’activation. L'adhésion est valable {$s['membership_duration_months']} mois.",
            'how_to_reserve' => "Se connecter à l'espace adhérent, ouvrir la fiche du livre dans le catalogue et cliquer sur « Réserver ». Quand un exemplaire est prêt, l'adhérent est prévenu et dispose de {$s['reservation_pickup_days']} jours pour venir le retirer au guichet.",
            'how_to_borrow' => "L'emprunt se fait au guichet avec la carte d'adhérent : le bibliothécaire enregistre le prêt.",
            'how_to_extend' => "Depuis l'espace adhérent (page « Mes emprunts »), si le livre n'est pas réservé par quelqu'un d'autre et dans la limite de {$s['max_extensions']} prolongation(s) de {$s['extension_days']} jours.",
        ];
    }

    // ---------- Interne ----------

    private function baseQuery(): Builder
    {
        return Book::query()->where('is_archived', false)->withAvailability()
            ->with('authors:id,name', 'category:id,name');
    }

    private function result(array $books, string $match, int $total, array $extra = []): array
    {
        return array_filter(['match' => $match, 'total' => $total, 'books' => $books, ...$extra], fn ($v) => $v !== null);
    }

    private function format(Collection $books): array
    {
        return $books->map(fn (Book $b) => $this->formatBook($b))->values()->all();
    }

    private function formatBook(Book $b): array
    {
        return [
            'id' => $b->id,
            'title' => $b->title,
            'isbn' => $b->isbn,
            'authors' => $b->authors->pluck('name')->all(),
            'category' => $b->category?->name,
            'year' => $b->published_at?->year,
            'language' => $b->language,
            'available_copies' => (int) $b->available_copies_count,
            'total_copies' => (int) $b->copies_count,
            'shelf_location' => $b->shelf_location,
            'cover_url' => $b->cover_url,
            'url' => '/catalogue/'.$b->id,
        ];
    }

    private function clean(?string $value): ?string
    {
        $value = trim(preg_replace('/\s+/u', ' ', (string) $value), " \t\n\r\0\x0B«»\"'“”?!.,;:");

        return $value === '' ? null : Str::limit($value, 100, '');
    }

    private function escapeLike(string $value): string
    {
        return addcslashes($value, '%_\\');
    }

    // Texte normalisé pour comparer : minuscules, sans accents ni ponctuation.
    public static function normalize(string $text): string
    {
        $text = Str::lower(Str::ascii($text));

        return trim(preg_replace('/\s+/', ' ', preg_replace('/[^a-z0-9 ]+/', ' ', $text)));
    }

    // Catégories dont le nom ou la description contient le mot cherché (« roman » -> romans classiques, littérature…).
    private function matchCategories(string $term): Collection
    {
        $needle = self::normalize($term);
        $stem = rtrim($needle, 's');
        if (strlen($stem) < 3) {
            return collect();
        }
        $categories = Category::get(['id', 'name', 'description']);

        $byName = $categories->filter(fn (Category $c) => str_contains(self::normalize($c->name), $stem)
            || $this->similar($needle, self::normalize($c->name)) >= 0.8);

        return $byName->isNotEmpty() ? $byName
            : $categories->filter(fn (Category $c) => preg_match('/\b'.preg_quote($stem, '/').'s?\b/', self::normalize((string) $c->description)));
    }

    // Auteurs par nom exact, partiel ou approchant (« victor ugo » -> Victor Hugo).
    private function matchAuthors(string $name): Collection
    {
        $exact = Author::where('name', 'like', '%'.$this->escapeLike($name).'%')->get(['id', 'name']);
        if ($exact->isNotEmpty()) {
            return $exact;
        }
        $needle = self::normalize($name);

        return Author::get(['id', 'name'])->filter(fn (Author $a) => $this->nameScore($needle, self::normalize($a->name)) >= 0.75)->values();
    }

    // Identifiants des livres dont le titre ou un auteur ressemble au texte cherché (meilleurs d'abord).
    private function fuzzyBookIds(string $query, int $limit): array
    {
        $needle = self::normalize($query);
        if (strlen($needle) < 3) {
            return [];
        }

        $scores = [];
        Book::where('is_archived', false)->with('authors:id,name')->select('id', 'title')->limit(5000)->get()
            ->each(function (Book $b) use ($needle, &$scores) {
                $score = $this->nameScore($needle, self::normalize($b->title));
                foreach ($b->authors as $a) {
                    $score = max($score, $this->nameScore($needle, self::normalize($a->name)) - 0.02);
                }
                if ($score >= 0.72) {
                    $scores[$b->id] = $score;
                }
            });
        arsort($scores);

        return array_slice(array_keys($scores), 0, $limit);
    }

    // Ressemblance entre deux textes normalisés (0 à 1), en comparant aussi mot à mot pour les noms partiels.
    private function nameScore(string $needle, string $hay): float
    {
        if ($needle === '' || $hay === '') {
            return 0;
        }
        $score = $this->similar($needle, $hay);
        if (str_contains($hay, $needle) && strlen($needle) >= 4) {
            $score = max($score, 0.9);
        }

        // Chaque mot cherché doit ressembler à un mot du titre / nom (« etrenger » ~ « etranger »)
        $words = array_filter(explode(' ', $needle), fn ($w) => strlen($w) >= 3);
        $hayWords = explode(' ', $hay);
        if ($words) {
            $sum = 0;
            foreach ($words as $w) {
                $best = 0;
                foreach ($hayWords as $h) {
                    $best = max($best, $this->similar($w, $h));
                }
                $sum += $best;
            }
            $wordScore = $sum / count($words);
            // Pénalise les titres longs dont un seul mot correspond
            $coverage = min(1, count($words) / max(1, count(array_filter($hayWords, fn ($w) => strlen($w) >= 3))));
            $score = max($score, $wordScore * (0.85 + 0.15 * $coverage));
        }

        return $score;
    }

    private function similar(string $a, string $b): float
    {
        if ($a === $b) {
            return 1;
        }
        $max = max(strlen($a), strlen($b));

        return $max === 0 ? 0 : 1 - levenshtein($a, $b) / $max;
    }
}
