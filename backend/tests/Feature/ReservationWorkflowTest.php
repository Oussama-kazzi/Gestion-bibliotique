<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\Loan;
use App\Models\Reservation;
use Tests\TestCase;

class ReservationWorkflowTest extends TestCase
{
    public function test_member_reserves_and_duplicates_are_prevented(): void
    {
        $member = $this->member();
        $book = Book::factory()->create();
        $this->as($member->user)->postJson('/api/me/reservations', ['book_id' => $book->id])->assertCreated();
        $this->as($member->user)->postJson('/api/me/reservations', ['book_id' => $book->id])->assertStatus(422)
            ->assertJsonPath('errors.book_id.0', 'Vous avez déjà une réservation en cours pour ce livre.');
        $this->assertSame(1, Reservation::count());
    }

    public function test_expired_member_cannot_reserve(): void
    {
        $member = $this->member(['expires_at' => today()->subDay()]);
        $this->as($member->user)->postJson('/api/me/reservations', ['book_id' => Book::factory()->create()->id])->assertStatus(422);
    }

    public function test_confirming_with_an_available_copy_sets_it_aside(): void
    {
        $copy = $this->copy();
        $member = $this->member();
        $this->as($member->user)->postJson('/api/me/reservations', ['book_id' => $copy->book_id])->assertCreated();
        $reservation = Reservation::first();

        $this->as($this->librarian())->postJson("/api/staff/reservations/{$reservation->id}/confirm")->assertOk();
        $reservation->refresh();
        $this->assertSame('disponible', $reservation->status);
        $this->assertSame($copy->id, $reservation->book_copy_id);
        $this->assertSame('reserve', $copy->fresh()->status);
        $this->assertSame(today()->addDays(3)->toDateString(), $reservation->pickup_deadline->toDateString());
        $this->assertTrue($member->user->notifications()->get()->contains(fn ($n) => $n->data['kind'] === 'reservation_disponible'));
    }

    public function test_waiting_list_is_served_in_chronological_order_on_return(): void
    {
        $copy = $this->copy(['status' => 'emprunte']);
        $loan = Loan::create(['member_id' => $this->member()->id, 'book_copy_id' => $copy->id, 'borrowed_at' => today()->subDays(5),
            'due_at' => today()->addDays(9), 'status' => 'en_cours', 'daily_penalty_rate' => 5]);
        $first = Reservation::create(['member_id' => $this->member()->id, 'book_id' => $copy->book_id, 'status' => 'confirmee', 'reserved_at' => now()->subHours(5)]);
        $second = Reservation::create(['member_id' => $this->member()->id, 'book_id' => $copy->book_id, 'status' => 'confirmee', 'reserved_at' => now()->subHours(2)]);

        $this->as($this->librarian())->postJson("/api/staff/loans/{$loan->id}/return", ['condition' => 'bon'])->assertOk();
        $this->assertSame('disponible', $first->fresh()->status, 'Le premier de la file reçoit l\'exemplaire');
        $this->assertSame('confirmee', $second->fresh()->status);
        $this->assertSame('reserve', $copy->fresh()->status);
    }

    public function test_uncollected_reservation_expires_and_passes_to_next(): void
    {
        $copy = $this->copy(['status' => 'reserve']);
        $late = Reservation::create(['member_id' => $this->member()->id, 'book_id' => $copy->book_id, 'book_copy_id' => $copy->id,
            'status' => 'disponible', 'reserved_at' => now()->subDays(10), 'pickup_deadline' => today()->subDay()]);
        $next = Reservation::create(['member_id' => $this->member()->id, 'book_id' => $copy->book_id, 'status' => 'confirmee', 'reserved_at' => now()->subDays(5)]);

        $this->artisan('bibliotheque:taches-quotidiennes')->assertSuccessful();
        $this->assertSame('expiree', $late->fresh()->status);
        $this->assertSame('disponible', $next->fresh()->status);
        $this->assertSame($copy->id, $next->fresh()->book_copy_id);
    }

    public function test_cancelling_a_ready_reservation_releases_the_copy(): void
    {
        $copy = $this->copy(['status' => 'reserve']);
        $member = $this->member();
        $reservation = Reservation::create(['member_id' => $member->id, 'book_id' => $copy->book_id, 'book_copy_id' => $copy->id,
            'status' => 'disponible', 'reserved_at' => now(), 'pickup_deadline' => today()->addDays(3)]);
        $this->as($member->user)->postJson("/api/me/reservations/{$reservation->id}/cancel")->assertOk();
        $this->assertSame('annulee', $reservation->fresh()->status);
        $this->assertSame('disponible', $copy->fresh()->status);
    }

    public function test_staff_cancellation_requires_reason(): void
    {
        $reservation = Reservation::create(['member_id' => $this->member()->id, 'book_id' => Book::factory()->create()->id, 'status' => 'en_attente', 'reserved_at' => now()]);
        $lib = $this->librarian();
        $this->as($lib)->postJson("/api/staff/reservations/{$reservation->id}/cancel", [])->assertStatus(422);
        $this->as($lib)->postJson("/api/staff/reservations/{$reservation->id}/cancel", ['reason' => 'Livre retiré'])->assertOk();
    }
}
