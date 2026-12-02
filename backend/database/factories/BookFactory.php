<?php

namespace Database\Factories;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Book> */
class BookFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => ucfirst(fake()->words(3, true)),
            'isbn' => fake()->unique()->isbn13(),
            'category_id' => Category::factory(),
            'published_at' => fake()->date(),
            'language' => 'Français',
            'description' => fake()->sentence(12),
            'pages' => fake()->numberBetween(80, 900),
            'shelf_location' => 'ROM-'.fake()->numberBetween(1, 12),
        ];
    }

    public function configure(): static
    {
        return $this->afterCreating(fn (Book $book) => $book->authors()->attach(Author::factory()->create()));
    }
}
