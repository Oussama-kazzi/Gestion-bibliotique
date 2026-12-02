<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    // php artisan db:seed  -> données de démonstration (comptes de test, livres, emprunts...)
    public function run(): void
    {
        $this->call(DemoSeeder::class);
    }
}
