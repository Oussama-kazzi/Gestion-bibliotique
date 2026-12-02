<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Payment;
use App\Models\Penalty;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

// Paiements (complets ou partiels) et annulation des pénalités. Toutes les opérations sont journalisées.
class PenaltyService
{
    public function pay(Penalty $penalty, float $amount, string $method, User $by): Payment
    {
        $payment = DB::transaction(function () use ($penalty, $amount, $method, $by) {
            $penalty = Penalty::whereKey($penalty->id)->lockForUpdate()->firstOrFail();
            if (in_array($penalty->status, ['payee', 'annulee'], true)) {
                throw ValidationException::withMessages(['amount' => 'Cette pénalité est déjà réglée ou annulée.']);
            }
            $remaining = round((float) $penalty->amount - (float) $penalty->paid_amount, 2);
            $amount = round($amount, 2);
            if ($amount <= 0 || $amount > $remaining) {
                throw ValidationException::withMessages(['amount' => 'Le montant doit être compris entre 0,01 et '.number_format($remaining, 2, ',', ' ').' MAD.']);
            }

            $payment = Payment::create([
                'penalty_id' => $penalty->id, 'amount' => $amount, 'method' => $method,
                'reference' => 'PAY-'.now()->format('Ymd').'-'.strtoupper(Str::random(6)),
                'received_by' => $by->id, 'paid_at' => now(),
            ]);
            $paid = round((float) $penalty->paid_amount + $amount, 2);
            $penalty->update(['paid_amount' => $paid, 'status' => $paid >= (float) $penalty->amount ? 'payee' : 'partielle']);

            return $payment;
        });

        ActivityLog::record('penalite.paiement', "Paiement de {$payment->amount} MAD (pénalité #{$penalty->id})", $payment, [
            'penalite_id' => $penalty->id, 'mode' => $method, 'reference' => $payment->reference,
        ]);

        return $payment;
    }

    public function cancel(Penalty $penalty, string $reason, User $by): Penalty
    {
        DB::transaction(function () use ($penalty, $reason, $by) {
            $penalty = Penalty::whereKey($penalty->id)->lockForUpdate()->firstOrFail();
            if (in_array($penalty->status, ['payee', 'annulee'], true)) {
                throw ValidationException::withMessages(['reason' => 'Une pénalité payée ou déjà annulée ne peut pas être annulée.']);
            }
            $penalty->update(['status' => 'annulee', 'cancel_reason' => $reason, 'cancelled_by' => $by->id]);
        });

        ActivityLog::record('penalite.annulation', "Annulation de la pénalité #{$penalty->id} ({$penalty->amount} MAD)", $penalty, ['motif' => $reason]);

        return $penalty->refresh();
    }
}
