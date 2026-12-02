<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Role extends Model
{
    protected $fillable = ['name', 'label'];

    public static function idFor(string $name): int
    {
        return (int) static::where('name', $name)->value('id');
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }
}
