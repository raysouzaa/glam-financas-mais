<?php

namespace App\Services;

use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Person;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Conversa do bot do WhatsApp. Recebe uma mensagem de texto já extraída do webhook da Meta
 * (quem fala com a Meta é a API de integração, fora deste app) e devolve o texto da resposta.
 *
 * - "vincular 123456" (ou só o código): conecta o número à conta que gerou o código no perfil.
 * - "ajuda", "oi", "menu": explica como usar.
 * - "desfazer": exclui o último lançamento feito pelo WhatsApp nas últimas 24 horas.
 * - qualquer outra coisa: vira lançamento pelo InterpretadorLancamento (o mesmo do /rapido).
 *
 * Cada mensagem fica em whatsapp_mensagens pelo ID da Meta: se a mesma mensagem chegar de novo,
 * devolve a mesma resposta sem lançar outra vez.
 */
class WhatsappBot
{
    public const VALIDADE_CODIGO_MINUTOS = 15;

    private const FORMAS = [
        'credit_card' => 'Crédito', 'debit_card' => 'Débito', 'pix' => 'Pix', 'cash' => 'Dinheiro',
        'transfer' => 'Transferência', 'boleto' => 'Boleto', 'other' => 'Outro',
    ];

    public function __construct(private InterpretadorLancamento $interpretador, private InstallmentService $parcelas) {}

    /** @return array{resposta:string, acao:string, lancamento_id:?string} */
    public function processar(string $telefone, string $texto, string $mensagemId): array
    {
        $telefone = self::normalizarTelefone($telefone);

        // Reserva o ID da mensagem antes de processar: uma repetição (ou duas chegando juntas) não lança duas vezes.
        try {
            $registroId = DB::table('whatsapp_mensagens')->insertGetId([
                'mensagem_id' => $mensagemId, 'telefone' => $telefone, 'acao' => 'processando', 'resposta' => '', 'created_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException) {
            $anterior = DB::table('whatsapp_mensagens')->where('mensagem_id', $mensagemId)->first();

            return [
                'resposta' => $anterior->acao === 'processando' ? 'Já recebi esta mensagem, estou processando.' : $anterior->resposta,
                'acao' => 'repetida',
                'lancamento_id' => $anterior->transaction_id,
            ];
        }

        try {
            $resultado = $this->responder($telefone, trim($texto));
        } catch (\Throwable $e) {
            // Libera o ID para a mensagem poder ser reenviada depois de um erro inesperado.
            DB::table('whatsapp_mensagens')->where('id', $registroId)->delete();
            throw $e;
        }

        DB::table('whatsapp_mensagens')->where('id', $registroId)->update([
            'user_id' => $resultado['user_id'], 'transaction_id' => $resultado['lancamento_id'],
            'acao' => $resultado['acao'], 'resposta' => $resultado['resposta'],
        ]);
        unset($resultado['user_id']);

        return $resultado;
    }

    /**
     * Só dígitos, com DDI. Celular brasileiro sem o nono dígito (a Meta às vezes manda assim:
     * 559185166633) ganha o 9, para o mesmo número sempre bater com o que está salvo.
     */
    public static function normalizarTelefone(string $telefone): string
    {
        $d = preg_replace('/\D/', '', $telefone);
        if (strlen($d) === 12 && str_starts_with($d, '55') && in_array($d[4], ['6', '7', '8', '9'], true)) {
            $d = substr($d, 0, 4).'9'.substr($d, 4);
        }

        return $d;
    }

    public static function formatarTelefone(?string $d): ?string
    {
        if (! $d) {
            return null;
        }
        if (strlen($d) === 13 && str_starts_with($d, '55')) {
            return sprintf('+55 (%s) %s-%s', substr($d, 2, 2), substr($d, 4, 5), substr($d, 9));
        }

        return '+'.$d;
    }

    /** Gera o código que a pessoa manda pelo WhatsApp para conectar o número. Guarda só o hash. */
    public static function gerarCodigo(User $user): string
    {
        $codigo = (string) random_int(100000, 999999);
        $user->forceFill([
            'whatsapp_codigo' => hash('sha256', $codigo),
            'whatsapp_codigo_expira_em' => now()->addMinutes(self::VALIDADE_CODIGO_MINUTOS),
        ])->save();

        return $codigo;
    }

    private function responder(string $telefone, string $texto): array
    {
        $norm = Str::of($texto)->ascii()->lower()->squish()->toString();

        if ($texto === '') {
            return $this->r('Por enquanto eu só entendo mensagens de texto. Mande, por exemplo: *mercado 45,90*', 'sem_texto');
        }

        if (preg_match('/^(?:vincular|conectar|codigo)?\s*(\d{6})$/', $norm, $m)) {
            return $this->vincular($telefone, $m[1]);
        }

        $user = User::where('whatsapp', $telefone)->first();
        if (! $user) {
            return $this->r(
                "Olá! Este número ainda não está conectado a uma conta do GlamFinanças.\n\n"
                .'Para conectar, entre em glamfinancas.com.br, abra *Meu perfil → WhatsApp* e mande aqui o código que aparecer.',
                'nao_vinculado'
            );
        }
        Auth::setUser($user); // a auditoria registra a conta dona do número

        if (in_array($norm, ['ajuda', 'oi', 'ola', 'menu', 'help', '?', 'bom dia', 'boa tarde', 'boa noite', 'comandos'], true)) {
            return $this->r($this->ajuda($user), 'ajuda', $user);
        }
        if (in_array($norm, ['desfazer', 'cancelar', 'apagar', 'excluir', 'desfaz'], true)) {
            return $this->desfazer($user);
        }

        return $this->lancar($user, $texto);
    }

    private function vincular(string $telefone, string $codigo): array
    {
        $chave = 'whatsapp-vincular:'.$telefone;
        if (RateLimiter::tooManyAttempts($chave, 5)) {
            return $this->r('Muitas tentativas com código errado. Espere alguns minutos e gere um código novo no app.', 'vincular_bloqueado');
        }

        $user = User::where('whatsapp_codigo', hash('sha256', $codigo))
            ->where('whatsapp_codigo_expira_em', '>', now())->first();
        if (! $user) {
            RateLimiter::hit($chave, 600);

            return $this->r('Código inválido ou vencido. Gere um código novo em *Meu perfil → WhatsApp* e mande de novo.', 'vincular_invalido');
        }
        RateLimiter::clear($chave);

        DB::transaction(function () use ($user, $telefone) {
            // O número é de quem provou ter acesso a ele agora: sai de qualquer outra conta.
            User::where('whatsapp', $telefone)->where('id', '!=', $user->id)
                ->update(['whatsapp' => null, 'whatsapp_vinculado_em' => null]);
            $antes = $user->whatsapp;
            $user->forceFill([
                'whatsapp' => $telefone, 'whatsapp_vinculado_em' => now(),
                'whatsapp_codigo' => null, 'whatsapp_codigo_expira_em' => null,
            ])->save();
            Auth::setUser($user);
            Audit::write('whatsapp_linked', 'users', (string) $user->id, ['whatsapp' => $antes], ['whatsapp' => $telefone], 'whatsapp');
        });

        $nome = Str::of($user->name)->before(' ')->toString();

        return $this->r("Pronto, {$nome}! Seu WhatsApp está conectado ao GlamFinanças. ✅\n\n".$this->ajuda($user, false), 'vinculado', $user);
    }

    private function ajuda(User $user, bool $saudacao = true): string
    {
        $nome = Str::of($user->name)->before(' ')->toString();

        return ($saudacao ? "Oi, {$nome}! " : '')
            ."Para lançar, mande o gasto em uma mensagem:\n\n"
            ."• *mercado 45,90*\n"
            ."• *uber 23 no débito*\n"
            ."• *notebook 3.899 em 10x nubank*\n"
            ."• *recebi salário 3500*\n"
            ."• *netflix 55,90 todo mês*\n\n"
            .'Lançou errado? Mande *desfazer*.';
    }

    private function desfazer(User $user): array
    {
        $ultima = DB::table('whatsapp_mensagens')
            ->where('user_id', $user->id)->where('acao', 'lancado')->whereNotNull('transaction_id')
            ->where('created_at', '>=', now()->subDay())->orderByDesc('id')->first();
        $t = $ultima ? Transaction::where('user_id', $user->id)->find($ultima->transaction_id) : null;

        if (! $t) {
            return $this->r('Não encontrei lançamento feito pelo WhatsApp nas últimas 24 horas para desfazer.', 'desfazer_vazio', $user);
        }
        if ($t->installments()->where('paid_cents', '>', 0)->exists()) {
            return $this->r('Esse lançamento já tem parcela paga. Para excluir, desmarque o pagamento no app.', 'desfazer_bloqueado', $user);
        }

        DB::transaction(function () use ($t) {
            $antes = $t->toArray();
            $t->delete();
            Audit::write('delete', 'transactions', $t->id, $antes, null, 'whatsapp');
        });
        DB::table('whatsapp_mensagens')->where('id', $ultima->id)->update(['acao' => 'lancado_desfeito']);

        return $this->r('🗑️ Desfeito: '.$t->description.' de '.$this->dinheiro($t->amount_cents).' foi excluído.', 'desfeito', $user, $t->id);
    }

    private function lancar(User $user, string $texto): array
    {
        $uid = $user->id;
        $categorias = Category::where('user_id', $uid)->orderBy('name')->get(['id', 'name', 'type'])->toArray();
        $cartoes = CreditCard::where('user_id', $uid)->orderBy('name')->get(['id', 'name', 'closing_day', 'due_day'])->toArray();
        $pessoas = Person::where('user_id', $uid)->where('active', true)->orderBy('name')->get(['id', 'name'])->toArray();

        $s = $this->interpretador->interpretar(Str::limit($texto, 300, ''), $categorias, $pessoas, $cartoes);

        if (in_array('valor', $s['pendencias'], true)) {
            return $this->r("Não encontrei o valor. Mande o gasto com o valor, por exemplo: *mercado 45,90*\n\nPara ver os exemplos, mande *ajuda*.", 'pendente', $user);
        }
        if ($s['valor_centavos'] > 99_999_999_900) {
            return $this->r('Esse valor é alto demais para um lançamento. Confira e mande de novo.', 'pendente', $user);
        }
        if (in_array('categoria', $s['pendencias'], true)) {
            $tipos = collect($categorias)->where('type', 'income')->pluck('name')->take(8)->implode(', ');

            return $this->r("Qual é o tipo dessa receita? Mande de novo com o tipo, por exemplo: *recebi salário 3500*\n\nSeus tipos: {$tipos}.", 'pendente', $user);
        }
        if (in_array('cartao', $s['pendencias'], true)) {
            return $this->r(
                $cartoes
                    ? 'Em qual cartão? Mande de novo com o nome do cartão no final, por exemplo: *'.Str::lower($s['descricao']).' '.$this->dinheiroCurto($s['valor_centavos']).' '.Str::lower($cartoes[0]['name'])."*\n\nSeus cartões: ".collect($cartoes)->pluck('name')->implode(', ').'.'
                    : 'Para lançar no crédito, cadastre um cartão no app (*Cadastros → Cartões*) ou mande com outra forma de pagamento, por exemplo: *'.Str::lower($s['descricao']).' '.$this->dinheiroCurto($s['valor_centavos']).' pix*',
                'pendente', $user
            );
        }

        $parcelas = $s['tipo'] === 'income' ? 1 : max(1, min(120, (int) $s['parcelas']));
        $dados = [
            'user_id' => $uid,
            'type' => $s['tipo'],
            'payment_method' => $s['forma_pagamento'],
            'credit_card_id' => $s['forma_pagamento'] === 'credit_card' ? $s['cartao_id'] : null,
            'category_id' => $s['categoria_id'],
            'person_id' => $s['pessoa_id'],
            'financial_account_id' => null,
            'description' => Str::limit(trim($s['descricao']) ?: 'Lançamento', 255, ''),
            'amount_cents' => (int) $s['valor_centavos'],
            'installments_count' => $parcelas,
            'start_month' => $s['mes'],
            'purchase_date' => $s['data_compra'],
            'recurring' => (bool) $s['recorrente'],
            'recurring_until' => null,
            'notes' => null,
            'origin' => 'whatsapp',
        ];

        $t = DB::transaction(function () use ($dados) {
            $t = Transaction::create($dados);
            $this->parcelas->rebuild($t);
            Audit::write('create', 'transactions', $t->id, null, $t->toArray(), 'whatsapp');

            return $t;
        });

        return $this->r($this->confirmacao($t, $categorias, $cartoes, $pessoas), 'lancado', $user, $t->id);
    }

    private function confirmacao(Transaction $t, array $categorias, array $cartoes, array $pessoas): string
    {
        $categoria = collect($categorias)->firstWhere('id', $t->category_id)['name'] ?? 'Sem categoria';
        $receita = $t->type === 'income';

        $valor = $t->recurring
            ? $this->dinheiro($t->amount_cents).' por mês'
            : ($t->installments_count > 1
            ? $this->dinheiro($t->amount_cents).' em '.$t->installments_count.'x de '.$this->dinheiro(intdiv($t->amount_cents, $t->installments_count))
            : $this->dinheiro($t->amount_cents));

        $forma = self::FORMAS[$t->payment_method] ?? $t->payment_method;
        if ($t->payment_method === 'credit_card' && $t->credit_card_id) {
            $forma .= ' · '.(collect($cartoes)->firstWhere('id', $t->credit_card_id)['name'] ?? 'cartão');
        }
        $pessoa = $t->person_id ? collect($pessoas)->firstWhere('id', $t->person_id)['name'] ?? null : null;

        $titulo = $t->recurring
            ? ($receita ? '🔁 Receita fixa lançada: ' : '🔁 Gasto fixo lançado: ')
            : ($receita ? '💰 Receita lançada: ' : '✅ Despesa lançada: ');

        return $titulo."*{$valor}*\n"
            .(Str::lower($t->description) === Str::lower($categoria) ? $categoria : $t->description.' · '.$categoria)."\n"
            .$forma.' · '.($t->recurring ? 'a partir de ' : '').$t->start_month->format('m/Y').($pessoa ? ' · '.$pessoa : '')."\n\n"
            .'Errou? Mande *desfazer*.';
    }

    private function dinheiro(int $centavos): string
    {
        return 'R$ '.number_format($centavos / 100, 2, ',', '.');
    }

    private function dinheiroCurto(int $centavos): string
    {
        return $centavos % 100 === 0 ? (string) intdiv($centavos, 100) : number_format($centavos / 100, 2, ',', '');
    }

    private function r(string $resposta, string $acao, ?User $user = null, ?string $lancamentoId = null): array
    {
        return ['resposta' => $resposta, 'acao' => $acao, 'lancamento_id' => $lancamentoId, 'user_id' => $user?->id];
    }
}
