<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Category extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'slug', 'description'];

    protected static function booted(): void
    {
        // Le slug (ex : "romans-classiques") est généré automatiquement depuis le nom.
        static::saving(function (Category $category) {
            $category->slug = Str::slug($category->name);
        });
    }

    public function books(): HasMany
    {
        return $this->hasMany(Book::class);
    }
}
