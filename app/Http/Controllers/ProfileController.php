<?php

namespace App\Http\Controllers;

use App\Services\Audit;
use App\Services\WhatsappBot;
use App\Support\Cpf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * Meu perfil: dados da conta e os vínculos com contas que cadastraram uma Pessoa com o CPF do usuário.
 * Aceitar um vínculo libera (somente leitura) tudo o que aquele dono lançar nessa pessoa, agora e depois;
 * remover só esconde os lançamentos para o usuário, sem mexer nos dados de quem cadastrou.
 */
class ProfileController
{
    public function page(Request $r)
    {
        $u = $r->user();

        return Inertia::render('Profile', [
            'conta' => ['name' => $u->name, 'email' => $u->email, 'cpf' => Cpf::formatar($u->cpf)],
            'vinculos' => $u->vinculos()->map(fn ($v) => [
                'owner_id' => $v->owner_id, 'owner_name' => $v->owner_name, 'person_name' => $v->person_name,
                'compras' => (int) $v->compras, 'status' => $v->status,
            ])->values(),
            'whatsapp' => $this->whatsapp($r),
        ]);
    }

    /** Gera o código de 6 dígitos que a pessoa manda para o bot. Vale 15 minutos e só aparece nesta sessão. */
    public function whatsappCodigo(Request $r)
    {
        abort_unless($this->whatsappAtivo(), 404);
        $codigo = WhatsappBot::gerarCodigo($r->user());
        $r->session()->put('whatsapp_codigo', ['codigo' => $codigo, 'expira' => now()->addMinutes(WhatsappBot::VALIDADE_CODIGO_MINUTOS)->timestamp]);

        return back();
    }

    public function whatsappDesconectar(Request $r)
    {
        $u = $r->user();
        if ($u->whatsapp) {
            DB::transaction(function () use ($u) {
                $antes = $u->whatsapp;
                $u->forceFill(['whatsapp' => null, 'whatsapp_vinculado_em' => null, 'whatsapp_codigo' => null, 'whatsapp_codigo_expira_em' => null])->save();
                Audit::write('whatsapp_unlinked', 'users', (string) $u->id, ['whatsapp' => $antes], ['whatsapp' => null]);
            });
        }
        $r->session()->forget('whatsapp_codigo');

        return back()->with('success', 'WhatsApp desconectado. As mensagens desse número não lançam mais nada na sua conta.');
    }

    private function whatsappAtivo(): bool
    {
        return (string) config('services.whatsapp.token') !== '' && (string) config('services.whatsapp.numero') !== '';
    }

    private function whatsapp(Request $r): array
    {
        $u = $r->user();
        $sessao = $r->session()->get('whatsapp_codigo');
        // O código só aparece enquanto vale e enquanto não foi usado (ao vincular, o hash é apagado).
        $codigo = ($sessao && $sessao['expira'] > now()->timestamp && $u->whatsapp_codigo) ? $sessao : null;

        return [
            'ativo' => $this->whatsappAtivo(),
            'numero_bot' => (string) config('services.whatsapp.numero'),
            'numero_bot_formatado' => WhatsappBot::formatarTelefone((string) config('services.whatsapp.numero')),
            'conectado' => WhatsappBot::formatarTelefone($u->whatsapp),
            'conectado_em' => $u->whatsapp_vinculado_em?->format('d/m/Y'),
            'codigo' => $codigo['codigo'] ?? null,
            'codigo_expira' => $codigo['expira'] ?? null,
        ];
    }

    public function aceitar(Request $r, int $dono)
    {
        $v = $this->decidir($r, $dono, 'accepted');

        return back()->with('success', "Vínculo aceito. Os lançamentos que {$v->owner_name} cadastrar no seu CPF aparecem junto dos seus.");
    }

    public function remover(Request $r, int $dono)
    {
        $v = $this->decidir($r, $dono, 'removed');

        return back()->with('success', "Vínculo removido. Os lançamentos de {$v->owner_name} deixam de aparecer para você; os dados dele(a) continuam como estão.");
    }

    private function decidir(Request $r, int $dono, string $status): object
    {
        $u = $r->user();
        // Só existe vínculo a decidir se aquela conta realmente cadastrou uma pessoa com o CPF do usuário.
        $v = $u->vinculos()->firstWhere('owner_id', $dono);
        abort_unless($v, 404);

        DB::transaction(function () use ($u, $v, $status) {
            DB::table('account_links')->updateOrInsert(
                ['owner_user_id' => $v->owner_id, 'user_id' => $u->id],
                ['status' => $status, 'updated_at' => now()] + ($v->status === 'pending' ? ['created_at' => now()] : []),
            );
            Audit::write($status === 'accepted' ? 'link_accepted' : 'link_removed', 'users', (string) $u->id, ['owner_user_id' => $v->owner_id, 'status' => $v->status], ['owner_user_id' => $v->owner_id, 'owner' => $v->owner_name, 'status' => $status]);
        });
        $u->esquecerVinculos();

        return $v;
    }
}
