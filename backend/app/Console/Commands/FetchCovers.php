<?php

namespace App\Console\Commands;

use App\Models\Book;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

// Télécharge les vraies couvertures des livres depuis Open Library (service public et gratuit).
// Recherche par titre + auteur (plus fiable que l'ISBN), puis l'image est enregistrée dans
// storage/app/public/covers : le site n'appelle plus de service externe à l'affichage.
//   php artisan bibliotheque:couvertures            -> livres sans couverture
//   php artisan bibliotheque:couvertures --force    -> remplace aussi les couvertures existantes
class FetchCovers extends Command
{
    protected $signature = 'bibliotheque:couvertures {--force : Remplacer les couvertures déjà enregistrées} {--book= : Identifiant d\'un seul livre} {--query= : Recherche libre (ex. titre original) pour --book} {--cover-id= : Identifiant de couverture Open Library choisi à la main, pour --book}';

    protected $description = 'Télécharge les couvertures des livres depuis Open Library';

    private const UA = 'DarLektab/1.0 (projet universitaire)';

    public function handle(): int
    {
        $books = Book::with('authors')
            ->when($this->option('book'), fn ($q, $id) => $q->whereKey($id))
            ->when(! $this->option('force'), fn ($q) => $q->whereNull('cover_path'))
            ->orderBy('id')->get();

        $found = 0;
        $missing = [];
        foreach ($books as $book) {
            $coverId = $this->findCoverId($book);
            if (! $coverId) {
                $missing[] = $book->title;
                $this->warn("  — aucune couverture : {$book->title}");

                continue;
            }
            $image = Http::withHeaders(['User-Agent' => self::UA])->timeout(30)->retry(2, 1500)
                ->get("https://covers.openlibrary.org/b/id/{$coverId}-L.jpg");
            // Open Library renvoie une image d'1 pixel quand la couverture n'existe pas : on l'ignore
            if (! $image->successful() || strlen($image->body()) < 2000) {
                $missing[] = $book->title;

                continue;
            }
            if ($book->cover_path) {
                Storage::disk('public')->delete($book->cover_path);
            }
            $path = 'covers/'.Str::slug($book->title).'-'.$book->id.'-'.$coverId.'.jpg'; // nom unique : pas d'ancienne image en cache
            Storage::disk('public')->put($path, $image->body());
            $book->update(['cover_path' => $path]);
            $found++;
            $this->line("  ✓ {$book->title}");
            usleep(250_000); // politesse envers le service public
        }

        $this->info("Couvertures enregistrées : {$found} / {$books->count()}");
        if ($missing) {
            $this->warn('Sans couverture : '.implode(', ', $missing));
        }

        return self::SUCCESS;
    }

    // Cherche l'identifiant de couverture : titre + auteur, puis titre seul, puis ISBN.
    private function findCoverId(Book $book): ?int
    {
        if ($this->option('cover-id')) {
            return (int) $this->option('cover-id');
        }
        $author = $book->authors->first()?->name;
        $title = preg_replace('/\s*\(.*\)$/', '', $book->title); // « Discours… (Al-Muqaddima) » -> « Discours… »
        $queries = array_filter([
            $this->option('query') ? ['q' => $this->option('query')] : null,
            $author ? ['title' => $title, 'author' => $author] : null,
            ['title' => $title],
            preg_match('/^\d{10}(\d{3})?$/', $book->isbn) ? ['isbn' => $book->isbn] : null,
            $author ? ['q' => $title.' '.$author] : null, // recherche libre en dernier recours
        ]);

        foreach ($queries as $query) {
            $response = Http::withHeaders(['User-Agent' => self::UA])->timeout(30)->retry(2, 1500)
                ->get('https://openlibrary.org/search.json', $query + ['fields' => 'cover_i,title,author_name', 'limit' => 10]);
            if (! $response->successful()) {
                continue;
            }
            foreach ($response->json('docs', []) as $doc) {
                if (! empty($doc['cover_i'])) {
                    return (int) $doc['cover_i'];
                }
            }
        }

        return null;
    }
}
