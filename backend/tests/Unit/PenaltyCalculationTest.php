<?php

namespace Tests\Unit;

use App\Models\Loan;
use App\Models\Penalty;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

// Formule : jours de retard = max(0, date de retour - date prévue) ; pénalité = jours × taux.
class PenaltyCalculationTest extends TestCase
{
    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public static function cases(): array
    {
        return [
            'rendu en avance' => ['2026-11-10', '2026-11-08', 5, 0, '0.00'],
            'rendu le jour prévu' => ['2026-11-10', '2026-11-10', 5, 0, '0.00'],
            '1 jour de retard' => ['2026-11-10', '2026-11-11', 5, 1, '5.00'],
            '5 jours (exemple du cahier des charges)' => ['2026-11-16', '2026-11-21', 2, 5, '10.00'],
            'taux décimal' => ['2026-11-01', '2026-11-04', 2.5, 3, '7.50'],
        ];
    }

    #[DataProvider('cases')]
    public function test_returned_loan(string $due, string $returned, float $rate, int $days, string $amount): void
    {
        $loan = new Loan(['due_at' => $due, 'returned_at' => $returned, 'status' => 'retourne', 'daily_penalty_rate' => $rate]);
        $this->assertSame($days, $loan->days_late);
        $this->assertSame($amount, $loan->estimated_penalty);
    }

    public function test_open_loan_uses_today(): void
    {
        Carbon::setTestNow('2026-11-30 10:00:00');
        $loan = new Loan(['due_at' => '2026-11-27', 'status' => 'en_retard', 'daily_penalty_rate' => 5]);
        $this->assertSame(3, $loan->days_late);
        $this->assertSame('15.00', $loan->estimated_penalty);
    }

    public function test_lost_loan_has_no_late_days(): void
    {
        $loan = new Loan(['due_at' => '2026-11-01', 'returned_at' => '2026-11-20', 'status' => 'perdu', 'daily_penalty_rate' => 5]);
        $this->assertSame(0, $loan->days_late);
    }

    public function test_remaining_amount(): void
    {
        $this->assertSame('15.50', (new Penalty(['amount' => 20, 'paid_amount' => 4.5, 'status' => 'partielle']))->remaining_amount);
        $this->assertSame('0.00', (new Penalty(['amount' => 20, 'paid_amount' => 0, 'status' => 'annulee']))->remaining_amount);
    }
}
