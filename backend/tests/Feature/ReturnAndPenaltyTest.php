<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Loan;
use App\Models\Penalty;
use App\Support\Settings;
use Tests\TestCase;

class ReturnAndPenaltyTest extends TestCase
{
    private function openLoan(int $dueInDays, float $rate = 5, array $copy = []): Loan
    {
        return Loan::create([
            'member_id' => $this->member()->id, 'book_copy_id' => $this->copy(['status' => 'emprunte'] + $copy)->id,
            'borrowed_at' => today()->subDays(14 - $dueInDays), 'due_at' => today()->addDays($dueInDays),
            'status' => $dueInDays < 0 ? 'en_retard' : 'en_cours', 'daily_penalty_rate' => $rate,
        ]);
    }

    public function test_on_time_return_has_no_penalty_and_frees_the_copy(): void
    {
        $loan = $this->openLoan(3);
        $this->as($this->librarian())->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'bon'])->assertOk();
        $loan->refresh();
        $this->assertSame('retourne', $loan->status);
        $this->assertSame(today()->toDateString(), $loan->returned_at->toDateString());
        $this->assertSame('disponible', $loan->copy->status);
        $this->assertSame(0, Penalty::count());
    }

    public function test_late_return_penalty_is_days_times_rate(): void
    {
        $loan = $this->openLoan(-4);    // 4 jours de retard, 5 MAD/jour
        $this->as($this->librarian())->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'bon'])
            ->assertOk()->assertJsonPath('loan.penalty.amount', '20.00');
        $penalty = Penalty::firstOrFail();
        $this->assertSame(4, $penalty->days_late);
        $this->assertSame('impayee', $penalty->status);
    }

    public function test_penalty_uses_the_rate_stored_at_borrowing_time(): void
    {
        $loan = $this->openLoan(-3, rate: 2);       // taux à l'époque : 2 MAD
        Settings::set(['daily_penalty_rate' => 10]); // l'administrateur augmente le taux ensuite
        $this->as($this->librarian())->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'bon'])->assertOk();
        $this->assertSame('6.00', Penalty::first()->amount);
    }

    public function test_duplicate_return_is_rejected(): void
    {
        $loan = $this->openLoan(2);
        $lib = $this->librarian();
        $this->as($lib)->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'bon'])->assertOk();
        $this->as($lib)->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'bon'])->assertStatus(422);
        $this->assertSame(1, ActivityLog::where('action', 'emprunt.retour')->count());
    }

    public function test_return_records_condition_and_can_send_copy_to_maintenance(): void
    {
        $loan = $this->openLoan(1);
        $this->as($this->librarian())->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'abime', 'maintenance' => true])->assertOk();
        $this->assertSame('abime', $loan->fresh()->return_condition);
        $this->assertSame('maintenance', $loan->copy->fresh()->status);
    }

    public function test_lost_copy_closes_loan_and_charges_fee(): void
    {
        Settings::set(['lost_book_fee' => 150]);
        $loan = $this->openLoan(2);
        $this->as($this->librarian())->postJson("/api/staff/loans/{$loan->id}/lost")->assertOk();
        $this->assertSame('perdu', $loan->fresh()->status);
        $this->assertSame('perdu', $loan->copy->fresh()->status);
        $this->assertSame('150.00', Penalty::where('type', 'perte')->first()->amount);
    }

    public function test_partial_then_full_payment(): void
    {
        $penalty = Penalty::create(['member_id' => $this->member()->id, 'type' => 'retard', 'amount' => 25]);
        $lib = $this->librarian();
        $this->as($lib)->postJson("/api/staff/penalties/{$penalty->id}/pay", ['amount' => 10, 'method' => 'especes'])->assertCreated();
        $this->assertSame('partielle', $penalty->fresh()->status);
        $this->assertSame('15.00', $penalty->fresh()->remaining_amount);

        // Paiement supérieur au reste dû : refusé
        $this->as($lib)->postJson("/api/staff/penalties/{$penalty->id}/pay", ['amount' => 20, 'method' => 'carte'])->assertStatus(422);

        $this->as($lib)->postJson("/api/staff/penalties/{$penalty->id}/pay", ['amount' => 15, 'method' => 'carte'])->assertCreated();
        $this->assertSame('payee', $penalty->fresh()->status);
        $this->assertSame(2, $penalty->payments()->count());
        $this->assertSame(2, ActivityLog::where('action', 'penalite.paiement')->count(), 'Paiements journalisés');

        // Déjà payée : plus de paiement possible
        $this->as($lib)->postJson("/api/staff/penalties/{$penalty->id}/pay", ['amount' => 1, 'method' => 'carte'])->assertStatus(422);
    }

    public function test_cancellation_requires_a_reason_and_is_logged(): void
    {
        $penalty = Penalty::create(['member_id' => $this->member()->id, 'type' => 'retard', 'amount' => 25]);
        $admin = $this->admin();
        $this->as($admin)->postJson("/api/staff/penalties/{$penalty->id}/cancel", ['reason' => ''])->assertStatus(422);
        $this->as($admin)->postJson("/api/staff/penalties/{$penalty->id}/cancel", ['reason' => 'Retard justifié par certificat'])->assertOk();
        $this->assertSame('annulee', $penalty->fresh()->status);
        $this->assertSame('0.00', $penalty->fresh()->remaining_amount);
        $this->assertDatabaseHas('activity_logs', ['action' => 'penalite.annulation', 'user_id' => $admin->id]);
    }
}
