<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Une migration = un fichier PHP qui crée (ou modifie) une table dans MySQL.
// On la lance avec la commande : php artisan migrate
return new class extends Migration
{
    // up() : ce qui se passe quand on lance la migration (création de la table)
    public function up(): void
    {
        Schema::create('livres', function (Blueprint $table) {
            $table->id();                 // id automatique : 1, 2, 3...
            $table->string('titre');      // titre du livre (texte)
            $table->string('auteur');     // nom de l'auteur (texte)
            $table->integer('quantite');  // nombre d'exemplaires disponibles
            $table->timestamps();         // created_at et updated_at (dates automatiques)
        });
    }

    // down() : ce qui se passe si on annule la migration (suppression de la table)
    public function down(): void
    {
        Schema::dropIfExists('livres');
    }
};
