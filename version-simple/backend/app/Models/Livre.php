<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Le modèle Livre représente la table "livres" dans MySQL.
// Grâce à lui, on peut écrire Livre::all() au lieu d'écrire du SQL (SELECT * FROM livres).
class Livre extends Model
{
    // Les colonnes qu'on a le droit de remplir avec Livre::create([...])
    protected $fillable = ['titre', 'auteur', 'quantite'];

    // Relation : un livre peut avoir PLUSIEURS emprunts.
    public function emprunts()
    {
        return $this->hasMany(Emprunt::class);
    }
}
