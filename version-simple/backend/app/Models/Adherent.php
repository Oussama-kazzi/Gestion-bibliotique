<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Le modèle Adherent représente la table "adherents" dans MySQL.
class Adherent extends Model
{
    // Les colonnes qu'on a le droit de remplir avec create() et update()
    protected $fillable = [
        'numero_carte',
        'nom',
        'prenom',
        'telephone',
        'date_inscription',
        'date_expiration',
    ];
}
