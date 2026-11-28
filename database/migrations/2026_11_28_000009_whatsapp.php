<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Integração com o WhatsApp.
 * - users.whatsapp: número vinculado (só dígitos, com DDI: 5591999999999), único entre as contas.
 *   O vínculo só acontece quando a pessoa manda pelo WhatsApp o código gerado no perfil
 *   (whatsapp_codigo guarda o hash SHA-256 do código, com validade em whatsapp_codigo_expira_em).
 * - whatsapp_mensagens: cada mensagem recebida, pelo ID da Meta, para não lançar duas vezes
 *   quando a mesma mensagem chega de novo (a Meta reenvia webhooks).
 * - origin 'whatsapp' em transactions e audit_logs.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('whatsapp', 20)->nullable()->unique();
            $t->timestamp('whatsapp_vinculado_em')->nullable();
            $t->string('whatsapp_codigo', 64)->nullable()->index();
            $t->timestamp('whatsapp_codigo_expira_em')->nullable();
        });

        Schema::create('whatsapp_mensagens', function (Blueprint $t) {
            $t->bigIncrements('id');
            $t->string('mensagem_id', 191)->unique();
            $t->string('telefone', 20);
            $t->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $t->uuid('transaction_id')->nullable();
            $t->string('acao', 30);
            $t->text('resposta');
            $t->timestampTz('created_at')->useCurrent();
            $t->index(['user_id', 'acao', 'created_at']);
        });

        DB::statement('ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_origin_check');
        DB::statement("ALTER TABLE transactions ADD CONSTRAINT transactions_origin_check CHECK (origin IN ('app','sheets','legacy','whatsapp'))");
        DB::statement('ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS audit_logs_origin_check');
        DB::statement("ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_origin_check CHECK (origin IN ('app','sheets','system','import','whatsapp'))");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS audit_logs_origin_check');
        DB::statement("ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_origin_check CHECK (origin IN ('app','sheets','system','import'))");
        DB::statement('ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_origin_check');
        DB::statement("ALTER TABLE transactions ADD CONSTRAINT transactions_origin_check CHECK (origin IN ('app','sheets','legacy'))");
        Schema::dropIfExists('whatsapp_mensagens');
        Schema::table('users', function (Blueprint $t) {
            $t->dropUnique(['whatsapp']);
            $t->dropIndex(['whatsapp_codigo']);
            $t->dropColumn(['whatsapp', 'whatsapp_vinculado_em', 'whatsapp_codigo', 'whatsapp_codigo_expira_em']);
        });
    }
};
