<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Historique des inscriptions et renouvellements d'un adhérent.
class Subscription extends Model
{
    protected $fillable = ['member_id', 'starts_at', 'ends_at', 'amount', 'type', 'created_by'];

    protected function casts(): array
    {
        return ['starts_at' => 'date:Y-m-d', 'ends_at' => 'date:Y-m-d', 'amount' => 'decimal:2'];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
