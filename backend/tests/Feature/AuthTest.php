<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Models\Role;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class AuthTest extends TestCase
{
    public function test_each_role_can_log_in_and_gets_its_role(): void
    {
        foreach ([User::ADMIN, User::LIBRARIAN, User::MEMBER] as $role) {
            $user = User::factory()->create(['role_id' => Role::idFor($role), 'password' => 'Secret123']);
            $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Secret123'])
                ->assertOk()->assertJsonPath('user.role', $role);
            $this->postJson('/api/logout')->assertOk();
        }
    }

    public function test_wrong_password_is_rejected_with_french_message(): void
    {
        $user = User::factory()->create(['password' => 'Secret123']);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'mauvais'])
            ->assertStatus(422)->assertJsonPath('errors.email.0', 'Adresse e-mail ou mot de passe incorrect.');
        $this->assertGuest('web');
    }

    public function test_deactivated_account_cannot_log_in(): void
    {
        $user = User::factory()->create(['password' => 'Secret123', 'is_active' => false]);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Secret123'])->assertStatus(422);
        $this->assertGuest('web');
    }

    public function test_login_is_rate_limited(): void
    {
        $user = User::factory()->create(['password' => 'Secret123']);
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['email' => $user->email, 'password' => 'faux'])->assertStatus(422);
        }
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Secret123'])->assertStatus(429);
    }

    public function test_registration_creates_user_member_and_subscription(): void
    {
        $this->postJson('/api/register', [
            'first_name' => 'Salma', 'last_name' => 'Tazi', 'email' => 'salma@exemple.ma',
            'password' => 'MotDePasse1', 'password_confirmation' => 'MotDePasse1',
        ])->assertCreated()->assertJsonPath('user.role', 'adherent');

        $member = Member::whereHas('user', fn ($q) => $q->where('email', 'salma@exemple.ma'))->firstOrFail();
        $this->assertMatchesRegularExpression('/^BH-\d{6}$/', $member->membership_number);
        $this->assertTrue($member->is_valid);
        $this->assertSame(1, $member->subscriptions()->count());
        $this->assertNotSame('MotDePasse1', $member->user->password, 'Le mot de passe doit être haché');
    }

    public function test_registration_validates_password_strength_and_unique_email(): void
    {
        User::factory()->create(['email' => 'pris@exemple.ma']);
        $this->postJson('/api/register', [
            'first_name' => 'A', 'last_name' => 'B', 'email' => 'pris@exemple.ma', 'password' => 'court', 'password_confirmation' => 'court',
        ])->assertStatus(422)->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_password_reset_flow(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        // Même réponse pour une adresse inconnue (aucune fuite d'information)
        $this->postJson('/api/forgot-password', ['email' => 'inconnu@exemple.ma'])->assertOk();

        $token = null;
        Notification::assertSentTo($user, ResetPassword::class, function ($n) use (&$token) {
            $token = $n->token;

            return true;
        });
        $this->postJson('/api/reset-password', [
            'token' => $token, 'email' => $user->email, 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ])->assertOk();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Nouveau123'])->assertOk();
    }

    public function test_invalid_reset_token_is_rejected(): void
    {
        $user = User::factory()->create();
        $this->postJson('/api/reset-password', [
            'token' => 'faux', 'email' => $user->email, 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ])->assertStatus(422);
        $this->assertSame(Password::INVALID_TOKEN, Password::broker()->reset(
            ['email' => $user->email, 'token' => 'faux', 'password' => 'x'], fn () => null
        ));
    }
}
