<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

// Exemplaire physique d'un livre (numéro d'inventaire + code-barres uniques).
class BookCopy extends Model
{
    use HasFactory;

    public const STATUSES = ['disponible', 'emprunte', 'reserve', 'maintenance', 'perdu', 'archive'];

    public const CONDITIONS = ['neuf', 'bon', 'moyen', 'abime'];

    protected $fillable = ['book_id', 'inventory_number', 'barcode', 'condition', 'acquired_at', 'location', 'status'];

    protected function casts(): array
    {
        return ['acquired_at' => 'date:Y-m-d'];
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class);
    }

    public function activeLoan(): HasOne
    {
        return $this->hasOne(Loan::class)->whereIn('status', Loan::OPEN_STATUSES);
    }
}
