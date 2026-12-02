<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Paramètre de l'application (clé / valeur). Voir App\Support\Settings pour les valeurs par défaut.
class Setting extends Model
{
    protected $fillable = ['key', 'value'];
}
