<?php

namespace Database\Factories;

use App\Models\Member;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Member> */
class MemberFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'membership_number' => 'BH-T'.fake()->unique()->numberBetween(100000, 999999),
            'first_name' => fake()->firstName(),
            'last_name' => fake()->lastName(),
            'phone' => '06'.fake()->numerify('########'),
            'registered_at' => today()->subMonths(2),
            'expires_at' => today()->addMonths(10),
            'status' => 'actif',
        ];
    }

    public function expired(): static
    {
        return $this->state(['registered_at' => today()->subMonths(14), 'expires_at' => today()->subMonths(2)]);
    }
}
