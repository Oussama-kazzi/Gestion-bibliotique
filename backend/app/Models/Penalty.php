<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Penalty extends Model
{
    use HasFactory;

    protected $fillable = [
        'member_id', 'loan_id', 'type', 'days_late', 'amount', 'paid_amount', 'status', 'cancel_reason', 'cancelled_by',
    ];

    protected $appends = ['remaining_amount'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'paid_amount' => 'decimal:2', 'days_late' => 'integer'];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    public function getRemainingAmountAttribute(): string
    {
        if ($this->status === 'annulee') {
            return '0.00';
        }

        return number_format(max(0, (float) $this->amount - (float) $this->paid_amount), 2, '.', '');
    }
}
