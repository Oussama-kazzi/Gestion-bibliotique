<?php

namespace Tests;

use App\Models\BookCopy;
use App\Models\Member;
use App\Models\Role;
use App\Models\User;
use App\Support\Settings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Cache;

// Base des tests : base MySQL dédiée "bibliotheque_test" recréée à chaque test (RefreshDatabase).
abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        // Comme le navigateur : les requêtes viennent de l'application React (domaine "stateful" de Sanctum)
        $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/']);
        Settings::set(['email_notifications_enabled' => false]); // pas d'e-mails pendant les tests
    }

    protected function admin(): User
    {
        return User::factory()->create(['role_id' => Role::idFor(User::ADMIN)]);
    }

    protected function librarian(): User
    {
        return User::factory()->create(['role_id' => Role::idFor(User::LIBRARIAN)]);
    }

    protected function member(array $attributes = []): Member
    {
        return Member::factory()->create($attributes);
    }

    protected function copy(array $attributes = []): BookCopy
    {
        return BookCopy::factory()->create($attributes);
    }

    // Requête JSON authentifiée (garde "web" = session, comme l'application React)
    protected function as(User $user): static
    {
        $this->app['auth']->forgetGuards(); // le garde Sanctum garde sinon l'utilisateur de la requête précédente

        return $this->actingAs($user, 'web');
    }
}
