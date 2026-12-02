<?php

namespace Tests\Feature;

use App\Models\BookCopy;
use App\Models\Loan;
use App\Models\Penalty;
use App\Models\Reservation;
use App\Services\LoanService;
use App\Support\Settings;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class LoanWorkflowTest extends TestCase
{
    private function borrow($member, $copy, $as = null)
    {
        return $this->as($as ?? $this->librarian())->postJson('/api/staff/loans', ['member_id' => $member->id, 'book_copy_id' => $copy->id]);
    }

    public function test_successful_loan_updates_copy_and_stores_rules(): void
    {
        $member = $this->member();
        $copy = $this->copy();
        $this->borrow($member, $copy)->assertCreated();

        $loan = Loan::firstOrFail();
        $this->assertSame('en_cours', $loan->status);
        $this->assertSame(today()->addDays(14)->toDateString(), $loan->due_at->toDateString());
        $this->assertSame('5.00', $loan->daily_penalty_rate);
        $this->assertSame('emprunte', $copy->fresh()->status);
        $this->assertDatabaseHas('activity_logs', ['action' => 'emprunt.creation']);
        $this->assertSame(1, $member->user->notifications()->count(), "L'adhérent est notifié");
    }

    public function test_expired_or_suspended_member_cannot_borrow(): void
    {
        $this->borrow($this->member(['expires_at' => today()->subDay()]), $this->copy())->assertStatus(422)->assertJsonValidationErrors('member_id');
        $this->borrow($this->member(['status' => 'suspendu']), $this->copy())->assertStatus(422);
        $this->assertSame(0, Loan::count());
    }

    public function test_borrowing_limit_is_enforced(): void
    {
        Settings::set(['max_active_loans' => 2]);
        $member = $this->member();
        $this->borrow($member, $this->copy())->assertCreated();
        $this->borrow($member, $this->copy())->assertCreated();
        $this->borrow($member, $this->copy())->assertStatus(422);
        $this->assertSame(2, Loan::count());
    }

    public function test_unpaid_penalties_above_threshold_block_loans(): void
    {
        Settings::set(['max_unpaid_penalties' => 50]);
        $member = $this->member();
        Penalty::create(['member_id' => $member->id, 'type' => 'retard', 'amount' => 60]);
        $this->borrow($member, $this->copy())->assertStatus(422);

        Penalty::first()->update(['paid_amount' => 20, 'status' => 'partielle']); // reste 40 <= 50
        $this->borrow($member, $this->copy())->assertCreated();
    }

    public function test_unavailable_copy_cannot_be_borrowed(): void
    {
        foreach (['emprunte', 'maintenance', 'perdu', 'archive'] as $status) {
            $this->borrow($this->member(), $this->copy(['status' => $status]))->assertStatus(422)->assertJsonValidationErrors('book_copy_id');
        }
    }

    public function test_reserved_copy_only_goes_to_the_reserving_member(): void
    {
        $copy = $this->copy(['status' => 'reserve']);
        $owner = $this->member();
        $reservation = Reservation::create([
            'member_id' => $owner->id, 'book_id' => $copy->book_id, 'book_copy_id' => $copy->id,
            'status' => 'disponible', 'reserved_at' => now(), 'pickup_deadline' => today()->addDays(3),
        ]);
        $this->borrow($this->member(), $copy)->assertStatus(422);
        $this->borrow($owner, $copy)->assertCreated();
        $this->assertSame('terminee', $reservation->fresh()->status);
    }

    public function test_database_forbids_two_open_loans_on_the_same_copy(): void
    {
        // Même si deux requêtes passaient les vérifications en même temps, l'index unique "open_copy_id" bloque la 2e.
        $copy = $this->copy();
        $row = ['book_copy_id' => $copy->id, 'borrowed_at' => today(), 'due_at' => today()->addDays(14), 'status' => 'en_cours', 'daily_penalty_rate' => 5];
        DB::table('loans')->insert($row + ['member_id' => $this->member()->id]);
        $this->expectException(QueryException::class);
        DB::table('loans')->insert($row + ['member_id' => $this->member()->id]);
    }

    public function test_service_rejects_second_loan_of_same_copy(): void
    {
        $copy = $this->copy();
        $service = app(LoanService::class);
        $service->borrow($this->member(), $copy->id);
        try {
            $service->borrow($this->member(), $copy->id);
            $this->fail('Le deuxième emprunt aurait dû être refusé');
        } catch (ValidationException) {
            $this->assertSame(1, Loan::whereIn('status', Loan::OPEN_STATUSES)->count());
        }
    }

    public function test_extension_rules(): void
    {
        Settings::set(['max_extensions' => 1, 'extension_days' => 7]);
        $member = $this->member();
        $this->borrow($member, $copy = $this->copy())->assertCreated();
        $loan = Loan::first();

        $this->as($member->user)->postJson("/api/me/loans/{$loan->id}/extend")->assertOk();
        $this->assertSame(today()->addDays(21)->toDateString(), $loan->fresh()->due_at->toDateString());
        // Deuxième prolongation : limite atteinte
        $this->as($member->user)->postJson("/api/me/loans/{$loan->id}/extend")->assertStatus(422);
        $this->assertDatabaseHas('loan_extensions', ['loan_id' => $loan->id, 'status' => 'refusee']);

        // Refusée si quelqu'un attend le livre
        Settings::set(['max_extensions' => 5]);
        Reservation::create(['member_id' => $this->member()->id, 'book_id' => $copy->book_id, 'status' => 'confirmee', 'reserved_at' => now()]);
        $this->as($member->user)->postJson("/api/me/loans/{$loan->id}/extend")->assertStatus(422)
            ->assertJsonPath('errors.loan.0', "D'autres adhérents attendent ce livre.");
    }

    public function test_daily_task_marks_overdue_loans_and_notifies(): void
    {
        $member = $this->member();
        $loan = Loan::create([
            'member_id' => $member->id, 'book_copy_id' => $this->copy(['status' => 'emprunte'])->id,
            'borrowed_at' => today()->subDays(20), 'due_at' => today()->subDays(6), 'status' => 'en_cours', 'daily_penalty_rate' => 5,
        ]);
        $this->artisan('bibliotheque:taches-quotidiennes')->assertSuccessful();
        $this->assertSame('en_retard', $loan->fresh()->status);
        $this->assertSame('retard', $member->user->notifications()->first()->data['kind']);
        $this->assertNotEmpty(BookCopy::all());
    }
}
