<?php

namespace Database\Factories;

use App\Models\Book;
use App\Models\BookCopy;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<BookCopy> */
class BookCopyFactory extends Factory
{
    public function definition(): array
    {
        $n = fake()->unique()->numberBetween(1, 9999999);

        return [
            'book_id' => Book::factory(),
            'inventory_number' => sprintf('INV-T-%07d', $n),
            'barcode' => sprintf('BHT%07d', $n),
            'condition' => 'bon',
            'acquired_at' => now()->subYear(),
            'status' => 'disponible',
        ];
    }
}
