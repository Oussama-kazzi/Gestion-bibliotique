<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Le modèle Emprunt représente la table "emprunts" dans MySQL.
class Emprunt extends Model
{
    // Les colonnes qu'on a le droit de remplir avec Emprunt::create([...])
    protected $fillable = [
        'livre_id',
        'nom_emprunteur',
        'date_emprunt',
        'date_retour_prevue',
        'date_retour_reelle',
        'penalite',
    ];

    // Relation : un emprunt concerne UN SEUL livre.
    // Laravel utilise la colonne livre_id pour retrouver le livre.
    public function livre()
    {
        return $this->belongsTo(Livre::class);
    }
}
