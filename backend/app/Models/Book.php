<?php

namespace App\Models;

use App\Support\PublicFiles;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

// Notice bibliographique. Les exemplaires physiques sont des BookCopy.
class Book extends Model
{
    use HasFactory;

    protected $fillable = [
        'title', 'isbn', 'category_id', 'publisher_id', 'published_at', 'language', 'description',
        'cover_path', 'pages', 'shelf_location', 'is_archived',
    ];

    protected $appends = ['cover_url'];

    protected function casts(): array
    {
        return ['published_at' => 'date:Y-m-d', 'is_archived' => 'boolean', 'pages' => 'integer'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(Publisher::class);
    }

    public function authors(): BelongsToMany
    {
        return $this->belongsToMany(Author::class, 'book_author');
    }

    public function copies(): HasMany
    {
        return $this->hasMany(BookCopy::class);
    }

    public function loans(): HasManyThrough
    {
        return $this->hasManyThrough(Loan::class, BookCopy::class);
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    public function getCoverUrlAttribute(): ?string
    {
        return PublicFiles::url($this->cover_path);
    }

    // Ajoute les compteurs d'exemplaires (total / disponibles) à la requête.
    public function scopeWithAvailability(Builder $query): Builder
    {
        return $query->withCount([
            'copies as copies_count' => fn ($q) => $q->whereNotIn('status', ['archive', 'perdu']),
            'copies as available_copies_count' => fn ($q) => $q->where('status', 'disponible'),
        ]);
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        if (! $term) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($term) {
            $q->where('title', 'like', "%{$term}%")
                ->orWhere('isbn', 'like', "%{$term}%")
                ->orWhereHas('authors', fn (Builder $a) => $a->where('name', 'like', "%{$term}%"));
        });
    }
}
