<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Pagamentos de parcelas (inclusive parciais).
 * - installment_payments: cada pagamento registrado (valor e data), com soft delete para guardar estornos.
 * - installments.paid_cents: soma dos pagamentos ativos; installments.paid continua sendo "quitada"
 *   (paid_cents >= amount_cents). Parcela com qualquer pagamento (paid_cents > 0) trava edição como a quitada.
 * As parcelas já pagas ganham um pagamento com o valor cheio, para a soma bater desde o início.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('installments', function (Blueprint $t) {
            $t->bigInteger('paid_cents')->default(0);
        });
        DB::statement('UPDATE installments SET paid_cents = amount_cents WHERE paid');

        Schema::create('installment_payments', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignId('installment_id')->constrained('installments')->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $t->bigInteger('amount_cents');
            $t->date('paid_on');
            $t->string('origin', 20)->default('app');
            $t->string('notes', 255)->nullable();
            $t->timestamps();
            $t->softDeletes();
            $t->index(['installment_id', 'deleted_at']);
        });

        DB::statement("INSERT INTO installment_payments (id, installment_id, user_id, amount_cents, paid_on, origin, notes, created_at, updated_at)
            SELECT gen_random_uuid(), i.id, t.user_id, i.amount_cents, COALESCE(i.paid_at::date, i.updated_at::date, CURRENT_DATE), 'app', 'Migrado: parcela já marcada como paga', now(), now()
            FROM installments i JOIN transactions t ON t.id = i.transaction_id WHERE i.paid");

        DB::statement('CREATE TRIGGER installment_payments_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON installment_payments FOR EACH ROW EXECUTE FUNCTION financaplus_capture_changes()');
    }

    public function down(): void
    {
        DB::statement('DROP TRIGGER IF EXISTS installment_payments_audit_trigger ON installment_payments');
        Schema::dropIfExists('installment_payments');
        Schema::table('installments', fn (Blueprint $t) => $t->dropColumn('paid_cents'));
    }
};
