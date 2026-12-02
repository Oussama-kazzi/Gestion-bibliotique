<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Loan extends Model
{
    use HasFactory;

    public const OPEN_STATUSES = ['en_cours', 'en_retard'];

    protected $fillable = [
        'member_id', 'book_copy_id', 'librarian_id', 'borrowed_at', 'due_at', 'returned_at', 'status',
        'daily_penalty_rate', 'extensions_count', 'return_condition', 'notes',
    ];

    protected $hidden = ['open_copy_id'];

    protected $appends = ['days_late', 'estimated_penalty'];

    protected function casts(): array
    {
        return [
            'borrowed_at' => 'date:Y-m-d',
            'due_at' => 'date:Y-m-d',
            'returned_at' => 'date:Y-m-d',
            'daily_penalty_rate' => 'decimal:2',
            'extensions_count' => 'integer',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function copy(): BelongsTo
    {
        return $this->belongsTo(BookCopy::class, 'book_copy_id');
    }

    public function librarian(): BelongsTo
    {
        return $this->belongsTo(User::class, 'librarian_id');
    }

    public function extensions(): HasMany
    {
        return $this->hasMany(LoanExtension::class);
    }

    public function penalty(): HasOne
    {
        return $this->hasOne(Penalty::class);
    }

    public function isOpen(): bool
    {
        return in_array($this->status, self::OPEN_STATUSES, true);
    }

    // Jours de retard = max(0, date de retour (ou aujourd'hui) - date prévue)
    public function getDaysLateAttribute(): int
    {
        if ($this->status === 'perdu' || $this->due_at === null) {
            return 0;
        }
        $end = $this->returned_at ?? today();

        return max(0, (int) $this->due_at->diffInDays($end, false));
    }

    public function getEstimatedPenaltyAttribute(): string
    {
        return number_format($this->days_late * (float) $this->daily_penalty_rate, 2, '.', '');
    }
}
