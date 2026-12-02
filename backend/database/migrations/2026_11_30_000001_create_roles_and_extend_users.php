<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Rôles (administrateur, bibliothécaire, adhérent) et colonnes supplémentaires des utilisateurs.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name', 30)->unique();   // admin, bibliothecaire, adherent
            $table->string('label', 60);            // libellé affiché
            $table->timestamps();
        });

        DB::table('roles')->insert([
            ['id' => 1, 'name' => 'admin', 'label' => 'Administrateur', 'created_at' => now(), 'updated_at' => now()],
            ['id' => 2, 'name' => 'bibliothecaire', 'label' => 'Bibliothécaire', 'created_at' => now(), 'updated_at' => now()],
            ['id' => 3, 'name' => 'adherent', 'label' => 'Adhérent', 'created_at' => now(), 'updated_at' => now()],
        ]);

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')->after('id')->default(3)->constrained('roles')->restrictOnDelete();
            $table->string('phone', 30)->nullable()->after('email');
            $table->boolean('is_active')->default(true)->after('password');
            $table->string('theme', 10)->default('system')->after('is_active'); // light / dark / system
            $table->boolean('email_notifications')->default(true)->after('theme');
            $table->timestamp('last_login_at')->nullable()->after('email_notifications');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('role_id');
            $table->dropColumn(['phone', 'is_active', 'theme', 'email_notifications', 'last_login_at']);
        });
        Schema::dropIfExists('roles');
    }
};
