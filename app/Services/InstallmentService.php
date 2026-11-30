<?php

namespace App\Services;

use App\Models\Transaction;
use Carbon\CarbonImmutable;

class InstallmentService
{
    /** Quantos meses à frente as parcelas de um lançamento recorrente ficam geradas. */
    public const MESES_A_FRENTE = 12;

    public function rebuild(Transaction $transaction): void
    {
        if ($transaction->recurring) {
            $this->rebuildRecorrente($transaction);

            return;
        }

        $previousPaid = $transaction->installments()->where('paid_cents', '>', 0)->get()->keyBy('number');
        // Não reescrever parcelas pagas; alteração financeira deve ser conciliada antes.
        if ($previousPaid->isNotEmpty()) {
            throw new \DomainException('Existem parcelas pagas. Desmarque-as antes de alterar este lançamento.');
        }
        $transaction->installments()->delete();
        $count = (int) $transaction->installments_count;
        $base = intdiv((int) $transaction->amount_cents, $count);
        $remainder = (int) $transaction->amount_cents % $count;
        $month = CarbonImmutable::parse($transaction->start_month)->startOfMonth();
        for ($n = 1; $n <= $count; $n++) {
            $transaction->installments()->create(['number' => $n, 'due_month' => $month->addMonths($n - 1)->format('Y-m-d'), 'amount_cents' => $base + ($n <= $remainder ? 1 : 0)]);
        }
    }

    /**
     * Recorrente: uma parcela por mês com o valor cheio (amount_cents), do mês de início até o fim
     * (ou até MESES_A_FRENTE meses à frente, se não tiver fim). Meses já pagos ficam como estão,
     * com o valor da época: mudar o valor de uma assinatura só muda os meses em aberto.
     */
    private function rebuildRecorrente(Transaction $t): void
    {
        // Meses com algum pagamento (inteiro ou parcial) ficam; os sem pagamento são recriados.
        $t->installments()->where('paid_cents', 0)->delete();
        $pagos = $t->installments()->get();
        $mesesPagos = $pagos->map(fn ($i) => substr((string) $i->due_month, 0, 10))->all();

        $novos = array_values(array_diff($this->mesesRecorrentes($t), $mesesPagos));
        $this->numerar($t, $pagos, $novos);
    }

    /**
     * Usado pelo scheduler: só acrescenta os meses que faltam até o horizonte, sem apagar nada.
     *
     * @return array<int,string> meses criados
     */
    public function estenderRecorrente(Transaction $t): array
    {
        if (! $t->recurring) {
            return [];
        }
        $existentes = $t->installments()->get();
        $ja = $existentes->map(fn ($i) => substr((string) $i->due_month, 0, 10))->all();
        $novos = array_values(array_diff($this->mesesRecorrentes($t), $ja));
        if ($novos) {
            $this->numerar($t, $existentes, $novos);
        }

        return $novos;
    }

    /** @return array<int,string> meses (Y-m-01) que o recorrente deve ter, do início até o fim ou o horizonte */
    public function mesesRecorrentes(Transaction $t): array
    {
        $inicio = CarbonImmutable::parse($t->start_month)->startOfMonth();
        $horizonte = CarbonImmutable::now()->startOfMonth()->addMonths(self::MESES_A_FRENTE - 1);
        if ($horizonte->lt($inicio)) {
            $horizonte = $inicio;
        }
        $fim = $t->recurring_until ? CarbonImmutable::parse($t->recurring_until)->startOfMonth() : $horizonte;
        if ($fim->gt($horizonte)) {
            $fim = $horizonte;
        }

        $meses = [];
        for ($m = $inicio; $m->lte($fim); $m = $m->addMonth()) {
            $meses[] = $m->format('Y-m-d');
        }

        return $meses;
    }

    /** Cria os meses novos e renumera tudo pela ordem dos meses (o número é único por lançamento). */
    private function numerar(Transaction $t, $existentes, array $novos): void
    {
        // Afasta os números atuais para não colidir com a unique (transaction_id, number) durante a troca.
        foreach ($existentes as $i) {
            $i->update(['number' => $i->number + 30000]);
        }
        foreach ($novos as $k => $mes) {
            // Número provisório único até a renumeração abaixo.
            $existentes->push($t->installments()->create(['number' => 20000 + $k, 'due_month' => $mes, 'amount_cents' => (int) $t->amount_cents]));
        }
        $n = 0;
        foreach ($existentes->sortBy(fn ($i) => substr((string) $i->due_month, 0, 10))->values() as $i) {
            $i->update(['number' => ++$n]);
        }
    }
}
