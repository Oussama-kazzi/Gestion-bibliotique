<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Settings;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    private function application(): array
    {
        return ['email' => 'reader@example.test', 'password' => 'Valid1234', 'password_confirmation' => 'Valid1234',
            'method' => 'cash', 'first_name' => 'Lina', 'last_name' => 'Tazi'];
    }

    public static function roles(): array
    {
        return [['admin', 'cash'], ['librarian', 'transfer']];
    }

    #[DataProvider('roles')]
    public function test_manual_activation(string $role, string $method): void
    {
        Settings::set(['bank_details' => 'Banque de démonstration', 'membership_fee' => 120, 'email_notifications_enabled' => true]);
        $data = [...$this->application(), 'method' => $method];
        if ($method === 'transfer') {
            $data['proof'] = UploadedFile::fake()->createWithContent('preuve.pdf', "%PDF-1.4\npreuve\n%%EOF");
        }
        $token = $this->postJson('/api/register', $data)->assertCreated()->json('token');
        $user = User::whereEmail($data['email'])->firstOrFail();
        $id = DB::table('registrations')->where('user_id', $user->id)->value('id');
        $url = "/api/staff/registrations/{$id}";
        $this->assertFalse($user->is_active);
        $this->assertNull($user->member);
        $credentials = ['email' => $user->email, 'password' => $data['password']];
        $this->postJson('/api/login', $credentials)->assertUnprocessable();
        $this->getJson('/api/me/card')->assertUnauthorized();
        $this->postJson('/api/me/reservations', [])->assertUnauthorized();
        $this->postJson('/api/registration-status', ['token' => $token])->assertOk()->assertJsonPath('status', 'pending');
        $reader = $this->member()->user;
        $reader->update(['password' => 'Reader1234']);
        $this->postJson('/api/login', ['email' => $reader->email, 'password' => 'Reader1234'])->assertOk();
        $this->postJson($url, ['action' => 'approve'])->assertForbidden();
        $this->getJson($url.'/proof')->assertForbidden();
        $staff = $this->$role();
        $staff->update(['password' => 'Staff1234']);
        $this->postJson('/api/login', ['email' => $staff->email, 'password' => 'Staff1234'])->assertOk();
        $this->app['auth']->forgetGuards();
        if ($method === 'transfer') {
            $this->get($url.'/proof')->assertOk()->assertHeader('Content-Type', 'application/pdf');
        }
        $this->postJson($url, ['action' => 'approve'])->assertUnprocessable();
        $this->postJson($url, ['action' => 'confirm'])->assertNoContent();
        $this->postJson($url, ['action' => 'confirm'])->assertConflict();
        Settings::set(['membership_fee' => 150, 'membership_duration_months' => 9]);
        $this->postJson($url, ['action' => 'approve'])->assertNoContent();
        $this->postJson($url, ['action' => 'approve'])->assertConflict();
        $member = $user->refresh()->member;
        $this->assertTrue($user->is_active);
        $this->assertTrue($member->registered_at->isToday());
        $this->assertTrue($member->expires_at->isSameDay(today()->addMonths(9)));
        $this->assertMatchesRegularExpression('/^BH-[0-9]{6}$/', $member->membership_number);
        $this->assertSame(1, $user->notifications()->count());
        $messages = \Illuminate\Support\Facades\Mail::mailer('array')->getSymfonyTransport()->messages();
        $this->assertCount(1, $messages);
        $this->assertSame($user->email, $messages->first()->getOriginalMessage()->getTo()[0]->getAddress());
        $this->assertSame(1, $member->subscriptions()->count());
        $this->assertDatabaseHas('subscriptions', ['member_id' => $member->id, 'amount' => 120, 'created_by' => $staff->id]);
        $this->assertDatabaseHas('registrations', ['id' => $id, 'confirmed_by' => $staff->id, 'reviewed_by' => $staff->id]);
        $this->postJson('/api/logout');
        $this->postJson('/api/login', $credentials)->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/me/card')->assertOk()->assertJsonPath('member.membership_number', $member->membership_number);
    }

    public function test_invalid_proofs_and_existing_accounts_are_rejected(): void
    {
        Settings::set(['bank_details' => 'Coordonnées de démonstration']);
        $data = [...$this->application(), 'method' => 'transfer'];
        $this->postJson('/api/register', $data)->assertJsonValidationErrors('proof');
        foreach ([
            UploadedFile::fake()->createWithContent('preuve.pdf', 'Texte simple')->mimeType('text/plain'),
            UploadedFile::fake()->create('preuve.pdf', 513, 'application/pdf'),
        ] as $proof) {
            $this->postJson('/api/register', [...$data, 'proof' => $proof])->assertJsonValidationErrors('proof');
        }
        $old = $this->member();
        $this->postJson('/api/register', [...$this->application(), 'email' => $old->user->email])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertTrue($old->user->refresh()->is_active);
        $this->assertDatabaseCount('registrations', 0);
    }

    public function test_rejection_and_resubmission(): void
    {
        $data = $this->application();
        $token = $this->postJson('/api/register', $data)->assertCreated()->json('token');
        $url = '/api/staff/registrations/'.DB::table('registrations')->value('id');
        $this->as($this->admin())->postJson($url, ['action' => 'reject'])->assertUnprocessable();
        $this->postJson($url, ['action' => 'reject', 'reason' => 'Dossier incomplet'])->assertNoContent();
        $this->postJson('/api/registration-status', ['token' => $token])->assertJsonPath('reason', 'Dossier incomplet');
        $this->postJson('/api/logout');
        $this->postJson('/api/register', $data)->assertCreated();
        $this->postJson('/api/registration-status', ['token' => $token])->assertJsonPath('status', 'rejected');
        $this->assertDatabaseCount('registrations', 2);
    }
}
