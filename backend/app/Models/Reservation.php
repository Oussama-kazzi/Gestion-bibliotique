<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Reservation extends Model
{
    use HasFactory;

    // Statuts "actifs" : la réservation est encore dans la file d'attente ou en attente de retrait.
    public const ACTIVE_STATUSES = ['en_attente', 'confirmee', 'disponible'];

    protected $fillable = [
        'member_id', 'book_id', 'book_copy_id', 'status', 'reserved_at', 'available_at',
        'pickup_deadline', 'processed_by', 'cancel_reason',
    ];

    protected function casts(): array
    {
        return ['reserved_at' => 'datetime', 'available_at' => 'datetime', 'pickup_deadline' => 'date:Y-m-d'];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }

    public function copy(): BelongsTo
    {
        return $this->belongsTo(BookCopy::class, 'book_copy_id');
    }
}
