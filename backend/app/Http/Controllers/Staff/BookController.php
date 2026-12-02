<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\CatalogController;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use App\Models\Loan;
use App\Models\Publisher;
use App\Models\Reservation;
use App\Support\PublicFiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

// Gestion des livres. Lecture : personnel ; création / modification / archivage : administrateur.
class BookController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = CatalogController::filteredQuery($request);
        match ($request->input('archived')) {
            'oui' => $query->where('is_archived', true),
            'tous' => null,
            default => $query->where('is_archived', false),
        };

        return response()->json($query->paginate($request->integer('per_page', 15))->withQueryString());
    }

    public function show(Book $book): JsonResponse
    {
        $book->load('authors:id,name', 'category:id,name', 'publisher:id,name')
            ->loadCount(['copies as available_copies_count' => fn ($q) => $q->where('status', 'disponible')]);

        return response()->json([
            'book' => $book,
            'copies' => $book->copies()->with('activeLoan.member:id,first_name,last_name,membership_number')->orderBy('inventory_number')->get(),
            'loans' => Loan::whereHas('copy', fn ($q) => $q->where('book_id', $book->id))
                ->with('member:id,first_name,last_name,membership_number', 'copy:id,inventory_number')
                ->latest('borrowed_at')->latest('id')->limit(100)->get(),
            'reservations' => $book->reservations()->whereIn('status', Reservation::ACTIVE_STATUSES)
                ->with('member:id,first_name,last_name,membership_number')->orderBy('reserved_at')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('manage-catalog');
        $data = $this->validated($request);
        $book = DB::transaction(function () use ($request, $data) {
            $book = Book::create(collect($data)->except(['author_ids', 'cover'])->all());
            $book->authors()->sync($data['author_ids']);
            $this->saveCover($request, $book);

            return $book;
        });
        ActivityLog::record('livre.creation', "Ajout du livre « {$book->title} »", $book);

        return response()->json(['message' => 'Livre ajouté.', 'book' => $book->load('authors')], 201);
    }

    public function update(Request $request, Book $book): JsonResponse
    {
        Gate::authorize('manage-catalog');
        $data = $this->validated($request, $book);
        $removed = null;
        DB::transaction(function () use ($request, $data, $book, &$removed) {
            $book->update(collect($data)->except(['author_ids', 'cover', 'remove_cover'])->all());
            $book->authors()->sync($data['author_ids']);
            if ($request->boolean('remove_cover') && $book->cover_path) {
                $removed = $book->cover_path;
                $book->update(['cover_path' => null]);
            }
            $this->saveCover($request, $book);
        });
        PublicFiles::delete($removed); // fichier supprimé seulement après l'enregistrement en base
        ActivityLog::record('livre.modification', "Modification du livre « {$book->title} »", $book);

        return response()->json(['message' => 'Livre modifié.', 'book' => $book->load('authors')]);
    }

    // Archiver : le livre disparaît du catalogue public mais son historique est conservé.
    public function toggleArchive(Book $book): JsonResponse
    {
        Gate::authorize('manage-catalog');
        if (! $book->is_archived && $book->copies()->whereIn('status', ['emprunte', 'reserve'])->exists()) {
            return response()->json(['message' => 'Impossible d\'archiver : des exemplaires sont empruntés ou réservés.'], 422);
        }
        $book->update(['is_archived' => ! $book->is_archived]);
        if ($book->is_archived) {
            $book->reservations()->whereIn('status', ['en_attente', 'confirmee'])->update(['status' => 'annulee', 'cancel_reason' => 'Livre archivé']);
        }
        ActivityLog::record($book->is_archived ? 'livre.archivage' : 'livre.desarchivage',
            ($book->is_archived ? 'Archivage' : 'Désarchivage')." du livre « {$book->title} »", $book);

        return response()->json(['message' => $book->is_archived ? 'Livre archivé.' : 'Livre réactivé.', 'book' => $book]);
    }

    public function destroy(Book $book): JsonResponse
    {
        Gate::authorize('manage-catalog');
        if ($book->copies()->exists()) {
            return response()->json(['message' => 'Ce livre possède des exemplaires : archivez-le plutôt que de le supprimer.'], 422);
        }
        $title = $book->title;
        $cover = $book->cover_path;
        $book->delete();
        PublicFiles::delete($cover); // pas de couverture orpheline dans le stockage
        ActivityLog::record('livre.suppression', "Suppression du livre « {$title} »");

        return response()->json(['message' => 'Livre supprimé.']);
    }

    // Détection des doublons : l'ISBN existe-t-il déjà ?
    public function checkIsbn(Request $request): JsonResponse
    {
        $isbn = self::normalizeIsbn((string) $request->input('isbn'));
        $existing = Book::where('isbn', $isbn)->when($request->filled('ignore'), fn ($q) => $q->whereKeyNot($request->integer('ignore')))->first(['id', 'title']);

        return response()->json(['exists' => (bool) $existing, 'book' => $existing]);
    }

    // Export CSV (séparateur ";" pour Excel en français)
    public function export(Request $request): StreamedResponse
    {
        $books = CatalogController::filteredQuery($request)->with('publisher:id,name')->get();
        ActivityLog::record('livre.export', 'Export CSV du catalogue ('.$books->count().' livres)');

        return response()->streamDownload(function () use ($books) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM UTF-8 pour Excel
            fputcsv($out, ['isbn', 'titre', 'auteurs', 'categorie', 'editeur', 'date_publication', 'langue', 'pages', 'emplacement', 'description', 'exemplaires', 'disponibles'], ';');
            foreach ($books as $b) {
                fputcsv($out, [
                    $b->isbn, $b->title, $b->authors->pluck('name')->join(' | '), $b->category?->name, $b->publisher?->name,
                    $b->published_at?->format('Y-m-d'), $b->language, $b->pages, $b->shelf_location, $b->description,
                    $b->copies_count, $b->available_copies_count,
                ], ';');
            }
            fclose($out);
        }, 'catalogue-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    // Import CSV : même format que l'export. Les ISBN déjà présents sont ignorés (pas de doublon).
    public function import(Request $request): JsonResponse
    {
        Gate::authorize('manage-catalog');
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt', 'max:5120']]);

        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $first = fgets($handle);
        $delimiter = substr_count($first, ';') >= substr_count($first, ',') ? ';' : ',';
        $header = array_map(fn ($h) => strtolower(trim(str_replace("\xEF\xBB\xBF", '', $h))), str_getcsv($first, $delimiter));
        foreach (['isbn', 'titre', 'auteurs', 'categorie'] as $required) {
            if (! in_array($required, $header, true)) {
                return response()->json(['message' => "Colonne obligatoire manquante dans le fichier : « {$required} »."], 422);
            }
        }

        $created = 0;
        $skipped = [];
        $line = 1;
        DB::transaction(function () use ($handle, $delimiter, $header, &$created, &$skipped, &$line) {
            while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
                $line++;
                if (count(array_filter($row)) === 0) {
                    continue;
                }
                $r = array_combine($header, array_pad(array_slice($row, 0, count($header)), count($header), null));
                $isbn = self::normalizeIsbn((string) $r['isbn']);
                if (! $isbn || ! trim((string) $r['titre'])) {
                    $skipped[] = "Ligne {$line} : ISBN ou titre manquant";

                    continue;
                }
                if (Book::where('isbn', $isbn)->exists()) {
                    $skipped[] = "Ligne {$line} : ISBN {$isbn} déjà présent";

                    continue;
                }
                $category = Category::firstOrCreate(['name' => trim($r['categorie'] ?: 'Non classé')]);
                $publisher = ! empty($r['editeur']) ? Publisher::firstOrCreate(['name' => trim($r['editeur'])]) : null;
                $book = Book::create([
                    'isbn' => $isbn, 'title' => trim($r['titre']), 'category_id' => $category->id,
                    'publisher_id' => $publisher?->id,
                    'published_at' => ! empty($r['date_publication']) && strtotime($r['date_publication']) ? $r['date_publication'] : null,
                    'language' => trim($r['langue'] ?? '') ?: 'Français',
                    'pages' => is_numeric($r['pages'] ?? null) ? (int) $r['pages'] : null,
                    'shelf_location' => $r['emplacement'] ?? null,
                    'description' => $r['description'] ?? null,
                ]);
                $authorIds = collect(explode('|', (string) $r['auteurs']))->map(fn ($n) => trim($n))->filter()
                    ->map(fn ($n) => Author::firstOrCreate(['name' => $n])->id);
                $book->authors()->sync($authorIds);
                $created++;
            }
        });
        fclose($handle);
        ActivityLog::record('livre.import', "Import CSV : {$created} livre(s) ajouté(s), ".count($skipped).' ignoré(s)');

        return response()->json([
            'message' => "{$created} livre(s) importé(s), ".count($skipped).' ligne(s) ignorée(s).',
            'created' => $created, 'skipped' => $skipped,
        ]);
    }

    public static function normalizeIsbn(string $isbn): string
    {
        return strtoupper(preg_replace('/[^0-9Xx]/', '', $isbn));
    }

    private function validated(Request $request, ?Book $book = null): array
    {
        $request->merge(['isbn' => self::normalizeIsbn((string) $request->input('isbn'))]);
        // Les formulaires multipart envoient les listes sous forme "1,2,3"
        if (is_string($request->input('author_ids'))) {
            $request->merge(['author_ids' => array_filter(explode(',', $request->input('author_ids')))]);
        }

        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'isbn' => ['required', 'regex:/^(\d{9}[\dX]|\d{13})$/', Rule::unique('books', 'isbn')->ignore($book?->id)],
            'author_ids' => ['required', 'array', 'min:1'],
            'author_ids.*' => ['integer', 'exists:authors,id'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'publisher_id' => ['nullable', 'integer', 'exists:publishers,id'],
            'published_at' => ['nullable', 'date', 'before_or_equal:today'],
            'language' => ['required', 'string', 'max:30'],
            'description' => ['nullable', 'string', 'max:5000'],
            'pages' => ['nullable', 'integer', 'min:1', 'max:20000'],
            'shelf_location' => ['nullable', 'string', 'max:50'],
            'cover' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ], [
            'isbn.regex' => "L'ISBN doit contenir 10 ou 13 chiffres (le dernier caractère d'un ISBN-10 peut être X).",
            'isbn.unique' => 'Un livre avec cet ISBN existe déjà dans le catalogue.',
            'author_ids.required' => 'Sélectionnez au moins un auteur.',
        ]);
    }

    private function saveCover(Request $request, Book $book): void
    {
        if (! $request->hasFile('cover')) {
            return;
        }
        // store() génère un nom de fichier aléatoire : impossible d'écraser un autre fichier.
        // L'ancienne couverture n'est supprimée qu'une fois la nouvelle enregistrée.
        PublicFiles::replace($request->file('cover'), 'covers', $book->cover_path, fn (string $path) => $book->update(['cover_path' => $path]));
    }
}
