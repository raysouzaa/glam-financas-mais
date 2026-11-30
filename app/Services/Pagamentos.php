<?php

namespace App\Services;

use App\Models\Installment;
use App\Models\InstallmentPayment;
use Illuminate\Support\Facades\DB;

/**
 * Único lugar que registra pagamentos de parcelas. Cada pagamento é uma linha em installment_payments
 * (valor e data); a parcela guarda a soma em paid_cents e fica paid=true quando a soma cobre o valor.
 * Todo método grava auditoria (Audit::write) e pode ser chamado dentro de outra DB::transaction.
 */
class Pagamentos
{
    /** Registra um pagamento (parcial ou total). O valor é limitado ao que falta pagar. */
    public function registrar(Installment $i, int $centavos, ?string $data = null, string $origem = 'app', ?int $userId = null, ?string $obs = null): ?InstallmentPayment
    {
        $centavos = min($centavos, $i->restanteCents());
        if ($centavos <= 0) {
            return null;
        }

        return DB::transaction(function () use ($i, $centavos, $data, $origem, $userId, $obs) {
            $antes = $i->toArray();
            $p = $i->payments()->create([
                'amount_cents' => $centavos, 'paid_on' => $data ?: now()->toDateString(),
                'origin' => $origem, 'user_id' => $userId ?? auth()->id(), 'notes' => $obs,
            ]);
            $this->recalcular($i);
            Audit::write($i->paid ? 'payment' : 'payment_partial', 'installments', (string) $i->id, $antes, $i->fresh()->toArray() + ['pagamento' => $p->toArray()], $origem === 'app' ? 'app' : 'system');

            return $p;
        });
    }

    /** Paga o que falta da parcela (marcar como paga). */
    public function quitar(Installment $i, string $origem = 'app', ?string $data = null): void
    {
        $this->registrar($i, $i->restanteCents(), $data, $origem);
    }

    /** Desfaz todos os pagamentos da parcela (desmarcar como paga). Os pagamentos ficam no histórico como estornados. */
    public function estornar(Installment $i): void
    {
        if ((int) $i->paid_cents === 0 && ! $i->paid) {
            return;
        }
        DB::transaction(function () use ($i) {
            $antes = $i->toArray();
            $i->payments()->get()->each->delete();
            $this->recalcular($i);
            Audit::write('payment_reversal', 'installments', (string) $i->id, $antes, $i->fresh()->toArray());
        });
    }

    /** Recalcula paid_cents/paid/paid_at a partir dos pagamentos ativos. */
    public function recalcular(Installment $i): void
    {
        $soma = (int) $i->payments()->sum('amount_cents');
        $quitada = $soma >= (int) $i->amount_cents && (int) $i->amount_cents > 0;
        $i->forceFill(['paid_cents' => $soma, 'paid' => $quitada, 'paid_at' => $quitada ? ($i->paid_at ?? now()) : null])->save();
    }
}
