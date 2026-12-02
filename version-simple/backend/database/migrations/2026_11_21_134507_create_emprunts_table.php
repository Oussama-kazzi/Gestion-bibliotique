<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Cette migration crée la table "emprunts".
// Elle doit être lancée APRÈS celle des livres, car un emprunt est lié à un livre.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('emprunts', function (Blueprint $table) {
            $table->id();

            // livre_id : le numéro (id) du livre emprunté.
            // constrained() = ce numéro doit exister dans la table "livres".
            // cascadeOnDelete() = si on supprime le livre, ses emprunts sont supprimés aussi.
            $table->foreignId('livre_id')->constrained('livres')->cascadeOnDelete();

            $table->string('nom_emprunteur');           // nom de la personne
            $table->date('date_emprunt');               // jour où le livre est pris
            $table->date('date_retour_prevue');         // jour où il doit être rendu
            $table->date('date_retour_reelle')->nullable(); // vide tant que le livre n'est pas rendu
            $table->integer('penalite')->default(0);    // pénalité en DH (0 au départ)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('emprunts');
    }
};
