<?php

namespace App\Console\Commands;

use App\Models\Transaction;
use App\Services\Audit;
use App\Services\InstallmentService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Mantém os lançamentos recorrentes (assinaturas, contas fixas, salário) com as parcelas geradas até
 * InstallmentService::MESES_A_FRENTE meses à frente. Roda todo dia pelo scheduler e só acrescenta
 * meses que faltam: não mexe nos que já existem.
 */
class GerarRecorrentes extends Command
{
    protected $signature = 'finance:recorrentes';

    protected $description = 'Gera os próximos meses dos lançamentos recorrentes';

    public function handle(InstallmentService $service): int
    {
        $total = 0;
        Transaction::where('recurring', true)
            ->where(fn ($q) => $q->whereNull('recurring_until')->orWhere('recurring_until', '>=', now()->startOfMonth()->format('Y-m-d')))
            ->orderBy('id')
            ->chunkById(200, function ($lancamentos) use ($service, &$total) {
                foreach ($lancamentos as $t) {
                    DB::transaction(function () use ($t, $service, &$total) {
                        $novos = $service->estenderRecorrente($t);
                        if ($novos) {
                            Audit::write('recurring_extend', 'transactions', $t->id, null, ['meses' => $novos], 'system');
                            $total += count($novos);
                        }
                    });
                }
            });
        $this->info("Meses gerados: {$total}");

        return self::SUCCESS;
    }
}
