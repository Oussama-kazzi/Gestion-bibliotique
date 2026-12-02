<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Circulation : emprunts, prolongations, réservations, pénalités, paiements, favoris.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->restrictOnDelete();
            $table->foreignId('book_copy_id')->constrained()->restrictOnDelete();
            $table->foreignId('librarian_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('borrowed_at');
            $table->date('due_at');
            $table->date('returned_at')->nullable();
            $table->enum('status', ['en_cours', 'en_retard', 'retourne', 'perdu'])->default('en_cours');
            // Taux appliqué au moment de l'emprunt : un changement de paramètre ne modifie pas l'historique.
            $table->decimal('daily_penalty_rate', 8, 2);
            $table->unsignedTinyInteger('extensions_count')->default(0);
            $table->enum('return_condition', ['neuf', 'bon', 'moyen', 'abime'])->nullable();
            $table->string('notes')->nullable();
            // Protection en base : un exemplaire ne peut avoir qu'UN emprunt ouvert à la fois.
            $table->unsignedBigInteger('open_copy_id')->nullable()
                ->storedAs("CASE WHEN status IN ('en_cours','en_retard') THEN book_copy_id ELSE NULL END");
            $table->timestamps();

            $table->unique('open_copy_id');
            $table->index(['status', 'due_at']);
            $table->index('borrowed_at');
            $table->index('returned_at');
        });

        Schema::create('loan_extensions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('loan_id')->constrained()->cascadeOnDelete();
            $table->date('previous_due_at');
            $table->date('new_due_at')->nullable();
            $table->enum('status', ['approuvee', 'refusee']);
            $table->string('reason')->nullable();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->foreignId('book_id')->constrained()->cascadeOnDelete();
            $table->foreignId('book_copy_id')->nullable()->constrained()->nullOnDelete(); // exemplaire mis de côté
            $table->enum('status', ['en_attente', 'confirmee', 'disponible', 'annulee', 'expiree', 'terminee'])->default('en_attente');
            $table->timestamp('reserved_at');
            $table->timestamp('available_at')->nullable();
            $table->date('pickup_deadline')->nullable();
            $table->foreignId('processed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('cancel_reason')->nullable();
            $table->timestamps();

            $table->index(['book_id', 'status', 'reserved_at']);
            $table->index(['member_id', 'status']);
        });

        Schema::create('penalties', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->restrictOnDelete();
            $table->foreignId('loan_id')->nullable()->constrained()->nullOnDelete();
            $table->enum('type', ['retard', 'perte', 'degradation']);
            $table->unsignedInteger('days_late')->default(0);
            $table->decimal('amount', 10, 2);
            $table->decimal('paid_amount', 10, 2)->default(0);
            $table->enum('status', ['impayee', 'partielle', 'payee', 'annulee'])->default('impayee');
            $table->string('cancel_reason')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['member_id', 'status']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('penalty_id')->constrained()->restrictOnDelete();
            $table->decimal('amount', 10, 2);
            $table->enum('method', ['especes', 'carte', 'virement']);
            $table->string('reference', 30)->unique();
            $table->foreignId('received_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('paid_at');
            $table->timestamps();

            $table->index('paid_at');
        });

        Schema::create('favorites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->foreignId('book_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['member_id', 'book_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('favorites');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('penalties');
        Schema::dropIfExists('reservations');
        Schema::dropIfExists('loan_extensions');
        Schema::dropIfExists('loans');
    }
};
