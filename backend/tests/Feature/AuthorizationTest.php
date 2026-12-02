<?php

namespace Tests\Feature;

use App\Models\Loan;
use App\Models\Penalty;
use App\Models\Reservation;
use Tests\TestCase;

// Les permissions sont vérifiées CÔTÉ SERVEUR, pour chaque rôle.
class AuthorizationTest extends TestCase
{
    public function test_guest_gets_401_on_protected_routes_but_can_read_catalog(): void
    {
        $this->getJson('/api/catalog')->assertOk();
        $this->getJson('/api/settings/public')->assertOk();
        foreach (['/api/user', '/api/me/dashboard', '/api/staff/loans', '/api/admin/dashboard'] as $url) {
            $this->getJson($url)->assertStatus(401)->assertJsonPath('message', 'Vous devez être connecté.');
        }
    }

    public function test_member_cannot_reach_staff_or_admin_routes(): void
    {
        $user = $this->member()->user;
        $this->as($user)->getJson('/api/me/dashboard')->assertOk();
        foreach (['/api/staff/dashboard', '/api/staff/members', '/api/staff/loans', '/api/admin/dashboard', '/api/admin/settings'] as $url) {
            $this->as($user)->getJson($url)->assertForbidden();
        }
        $this->as($user)->postJson('/api/staff/loans', [])->assertForbidden();
    }

    public function test_librarian_cannot_reach_admin_only_features(): void
    {
        $lib = $this->librarian();
        $this->as($lib)->getJson('/api/staff/dashboard')->assertOk();
        $this->as($lib)->getJson('/api/staff/reports/emprunts')->assertOk();
        $this->as($lib)->getJson('/api/admin/dashboard')->assertForbidden();
        $this->as($lib)->putJson('/api/admin/settings', [])->assertForbidden();
        $this->as($lib)->getJson('/api/admin/activity-logs')->assertForbidden();
        $this->as($lib)->getJson('/api/staff/reports/paiements')->assertForbidden();   // rapport financier
        $this->as($lib)->getJson('/api/staff/reports/penalites')->assertForbidden();
        $this->as($lib)->getJson('/api/me/dashboard')->assertForbidden();             // pas d'espace adhérent
    }

    public function test_only_admin_can_cancel_a_penalty(): void
    {
        $penalty = Penalty::create(['member_id' => $this->member()->id, 'type' => 'retard', 'amount' => 10]);
        $this->as($this->librarian())->postJson("/api/staff/penalties/{$penalty->id}/cancel", ['reason' => 'Geste commercial'])->assertForbidden();
        $this->as($this->admin())->postJson("/api/staff/penalties/{$penalty->id}/cancel", ['reason' => 'Geste commercial'])->assertOk();
    }

    public function test_member_cannot_act_on_another_members_records(): void
    {
        $alice = $this->member();
        $bob = $this->member();
        $loan = Loan::create([
            'member_id' => $bob->id, 'book_copy_id' => $this->copy(['status' => 'emprunte'])->id,
            'borrowed_at' => today(), 'due_at' => today()->addDays(14), 'status' => 'en_cours', 'daily_penalty_rate' => 5,
        ]);
        $reservation = Reservation::create(['member_id' => $bob->id, 'book_id' => $this->copy()->book_id, 'status' => 'en_attente', 'reserved_at' => now()]);

        $this->as($alice->user)->postJson("/api/me/loans/{$loan->id}/extend")->assertForbidden();
        $this->as($alice->user)->postJson("/api/me/reservations/{$reservation->id}/cancel")->assertForbidden();
        // La liste "mes emprunts" ne contient que ses propres emprunts
        $this->as($alice->user)->getJson('/api/me/loans?status=')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_suspended_user_is_blocked_even_with_an_open_session(): void
    {
        $member = $this->member();
        $member->user->update(['is_active' => false]);
        $this->as($member->user)->getJson('/api/me/dashboard')->assertForbidden();
    }
}
