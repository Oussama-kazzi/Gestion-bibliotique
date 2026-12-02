<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Adhérents et historique de leurs abonnements.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table) {
            $table->id();
            // Chaque adhérent possède un compte utilisateur (rôle "adherent") pour se connecter.
            $table->foreignId('user_id')->unique()->constrained()->restrictOnDelete();
            $table->string('membership_number', 20)->unique();
            $table->string('first_name', 80);
            $table->string('last_name', 80);
            $table->string('phone', 30)->nullable();
            $table->string('address')->nullable();
            $table->date('registered_at');
            $table->date('expires_at');
            $table->enum('status', ['actif', 'suspendu'])->default('actif');
            $table->string('photo_path')->nullable();
            $table->timestamps();

            $table->index(['last_name', 'first_name']);
            $table->index('expires_at');
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->date('starts_at');
            $table->date('ends_at');
            $table->decimal('amount', 10, 2)->default(0);
            $table->enum('type', ['inscription', 'renouvellement']);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('members');
    }
};
