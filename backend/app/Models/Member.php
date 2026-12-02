<?php

namespace App\Models;

use App\Support\PublicFiles;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

// Adhérent de la bibliothèque (lié à un compte utilisateur).
class Member extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id', 'membership_number', 'first_name', 'last_name', 'phone', 'address',
        'registered_at', 'expires_at', 'status', 'photo_path',
    ];

    protected $appends = ['full_name', 'is_valid', 'photo_url'];

    protected function casts(): array
    {
        return ['registered_at' => 'date:Y-m-d', 'expires_at' => 'date:Y-m-d'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class);
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    public function penalties(): HasMany
    {
        return $this->hasMany(Penalty::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function favoriteBooks(): BelongsToMany
    {
        return $this->belongsToMany(Book::class, 'favorites')->withTimestamps();
    }

    public function getFullNameAttribute(): string
    {
        return $this->first_name.' '.$this->last_name;
    }

    public function getPhotoUrlAttribute(): ?string
    {
        return PublicFiles::url($this->photo_path);
    }

    // Adhésion valide = compte actif ET date d'expiration non dépassée.
    public function getIsValidAttribute(): bool
    {
        return $this->status === 'actif' && $this->expires_at !== null && ! $this->expires_at->isBefore(today());
    }

    public function unpaidPenaltiesTotal(): float
    {
        return (float) $this->penalties()->whereIn('status', ['impayee', 'partielle'])
            ->selectRaw('COALESCE(SUM(amount - paid_amount), 0) as total')->value('total');
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        if (! $term) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($term) {
            $q->where('first_name', 'like', "%{$term}%")
                ->orWhere('last_name', 'like', "%{$term}%")
                ->orWhere('membership_number', 'like', "%{$term}%")
                ->orWhere('phone', 'like', "%{$term}%")
                ->orWhereHas('user', fn (Builder $u) => $u->where('email', 'like', "%{$term}%"));
        });
    }
}
