<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * - purchase_date: dia da compra. No crédito, junto com o fechamento e o vencimento do cartão,
 *   define em qual fatura (start_month) a compra cai (App\Support\Fatura).
 * - recurring / recurring_until: lançamento que se repete todo mês (assinaturas, contas fixas, salário).
 *   amount_cents é o valor de cada mês; as parcelas são geradas até 12 meses à frente e estendidas
 *   todo dia pelo scheduler (finance:recorrentes). recurring_until nulo = sem data para acabar.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $t) {
            $t->date('purchase_date')->nullable();
            $t->boolean('recurring')->default(false);
            $t->date('recurring_until')->nullable();
            $t->index(['user_id', 'recurring']);
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $t) {
            $t->dropIndex(['user_id', 'recurring']);
            $t->dropColumn(['purchase_date', 'recurring', 'recurring_until']);
        });
    }
};
