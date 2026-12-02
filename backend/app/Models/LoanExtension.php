<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoanExtension extends Model
{
    protected $fillable = ['loan_id', 'previous_due_at', 'new_due_at', 'status', 'reason', 'requested_by'];

    protected function casts(): array
    {
        return ['previous_due_at' => 'date:Y-m-d', 'new_due_at' => 'date:Y-m-d'];
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }
}
