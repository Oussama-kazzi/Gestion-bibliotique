<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Cette migration crée la table "adherents" (les membres de la bibliothèque).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('adherents', function (Blueprint $table) {
            $table->id();
            $table->string('numero_carte')->unique(); // unique() = deux adhérents ne peuvent pas avoir le même numéro
            $table->string('nom');
            $table->string('prenom');
            $table->string('telephone');
            $table->date('date_inscription');
            $table->date('date_expiration');          // après cette date, l'adhérent est "Expiré"
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('adherents');
    }
};
