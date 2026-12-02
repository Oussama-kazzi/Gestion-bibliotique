<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Catalogue : auteurs, catégories, éditeurs, livres (notices) et exemplaires physiques.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('authors', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->text('biography')->nullable();
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->string('slug', 120)->unique();
            $table->string('description')->nullable();
            $table->timestamps();
        });

        Schema::create('publishers', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('country', 80)->nullable();
            $table->timestamps();
        });

        // Un "livre" est une notice bibliographique ; les exemplaires physiques sont dans book_copies.
        Schema::create('books', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('isbn', 17)->unique();
            $table->foreignId('category_id')->constrained()->restrictOnDelete();
            $table->foreignId('publisher_id')->nullable()->constrained()->nullOnDelete();
            $table->date('published_at')->nullable();
            $table->string('language', 30)->default('Français');
            $table->text('description')->nullable();
            $table->string('cover_path')->nullable();
            $table->unsignedInteger('pages')->nullable();
            $table->string('shelf_location', 50)->nullable();
            $table->boolean('is_archived')->default(false);
            $table->timestamps();

            $table->index('title');
            $table->index(['is_archived', 'created_at']);
        });

        Schema::create('book_author', function (Blueprint $table) {
            $table->foreignId('book_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->constrained()->restrictOnDelete();
            $table->primary(['book_id', 'author_id']);
        });

        Schema::create('book_copies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('book_id')->constrained()->restrictOnDelete();
            $table->string('inventory_number', 40)->unique();
            $table->string('barcode', 64)->unique();
            $table->enum('condition', ['neuf', 'bon', 'moyen', 'abime'])->default('bon');
            $table->date('acquired_at')->nullable();
            $table->string('location', 50)->nullable();
            $table->enum('status', ['disponible', 'emprunte', 'reserve', 'maintenance', 'perdu', 'archive'])->default('disponible');
            $table->timestamps();

            $table->index(['book_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('book_copies');
        Schema::dropIfExists('book_author');
        Schema::dropIfExists('books');
        Schema::dropIfExists('publishers');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('authors');
    }
};
