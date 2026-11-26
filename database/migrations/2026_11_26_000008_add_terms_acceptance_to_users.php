<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Aceite dos Termos de Uso e da Política de Privacidade: quando e qual versão (config/legal.php).
 * Contas antigas ficam nulas, ou seja, ainda não aceitaram a versão atual.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->timestamp('terms_accepted_at')->nullable();
            $t->string('terms_version', 20)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn(['terms_accepted_at', 'terms_version']);
        });
    }
};
