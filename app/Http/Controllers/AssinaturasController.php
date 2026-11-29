<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Transaction;
use App\Services\Audit;
use App\Services\InstallmentService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * Assinaturas e gastos fixos (/assinaturas): os lançamentos recorrentes da conta ("Todo mês"),
 * com o total por mês e por ano, por cartão/forma de pagamento e por categoria.
 * Encerrar define o último mês (os meses seguintes em aberto somem); reativar tira o fim.
 */
class AssinaturasController
{
    private const FORMAS = ['credit_card' => 'Crédito', 'debit_card' => 'Débito', 'pix' => 'Pix', 'cash' => 'Dinheiro', 'transfer' => 'Transferência', 'boleto' => 'Boleto', 'other' => 'Outro'];

    public function page(Request $r)
    {
        $uid = (int) $r->user()->id;
        $mesAtual = now()->startOfMonth()->format('Y-m-d');

        $recorrentes = Transaction::with(['category:id,name', 'creditCard:id,name', 'person:id,name'])
            ->withCount(['installments as meses_pagos' => fn ($q) => $q->where('paid', true)])
            ->where('user_id', $uid)->where('recurring', true)
            ->orderByDesc('amount_cents')->get()
            ->map(fn (Transaction $t) => [
                'id' => $t->id, 'description' => $t->description, 'type' => $t->type,
                'amount_cents' => $t->amount_cents,
                'categoria' => $t->category?->name ?? 'Sem categoria',
                'pagamento' => $t->payment_method === 'credit_card' ? ($t->creditCard?->name ?? 'Crédito') : (self::FORMAS[$t->payment_method] ?? 'Outro'),
                'pessoa' => $t->person?->name,
                'start_month' => $t->start_month?->format('Y-m-d'),
                'recurring_until' => $t->recurring_until?->format('Y-m-d'),
                'ativa' => ! $t->recurring_until || $t->recurring_until->format('Y-m-d') >= $mesAtual,
                'meses_pagos' => (int) $t->meses_pagos,
            ]);

        // Lançamentos avulsos na categoria "Assinaturas" (ou com palavras de assinatura) dos últimos 3 meses:
        // candidatos a virar "Todo mês". Um por descrição, o mais recente.
        $categoriaAssinaturas = Category::where('user_id', $uid)->where('type', 'expense')->whereRaw('lower(name) = ?', ['assinaturas'])->value('id');
        $sugestoes = $categoriaAssinaturas ? Transaction::where('user_id', $uid)->where('recurring', false)
            ->where('category_id', $categoriaAssinaturas)->where('installments_count', 1)
            ->where('start_month', '>=', now()->startOfMonth()->subMonths(2)->format('Y-m-d'))
            ->orderByDesc('start_month')->get(['id', 'description', 'amount_cents', 'start_month'])
            ->unique(fn ($t) => mb_strtolower(trim($t->description)))
            ->reject(fn ($t) => $recorrentes->contains(fn ($x) => mb_strtolower(trim($x['description'])) === mb_strtolower(trim($t->description))))
            ->values()->map(fn ($t) => ['id' => $t->id, 'description' => $t->description, 'amount_cents' => $t->amount_cents, 'start_month' => $t->start_month?->format('Y-m-d')]) : collect();

        return Inertia::render('Assinaturas', ['recorrentes' => $recorrentes->values(), 'sugestoes' => $sugestoes, 'mesAtual' => $mesAtual]);
    }

    /** Define o último mês (padrão: o mês atual). Meses pagos ficam como estão. */
    public function encerrar(Request $r, Transaction $transaction, InstallmentService $service)
    {
        $t = $this->recorrenteDaConta($r, $transaction);
        $dados = $r->validate(['ultimo_mes' => 'nullable|date_format:Y-m']);
        $ultimo = ($dados['ultimo_mes'] ?? now()->format('Y-m')).'-01';
        if ($ultimo < $t->start_month->format('Y-m-d')) {
            $ultimo = $t->start_month->format('Y-m-d');
        }

        DB::transaction(function () use ($t, $ultimo, $service) {
            $antes = $t->toArray();
            $t->update(['recurring_until' => $ultimo]);
            $service->rebuild($t);
            Audit::write('recurring_end', 'transactions', $t->id, $antes, $t->fresh()->toArray());
        });

        return back()->with('success', "{$t->description} encerrada: o último mês é ".Carbon::parse($ultimo)->format('m/Y').'.');
    }

    public function reativar(Request $r, Transaction $transaction, InstallmentService $service)
    {
        $t = $this->recorrenteDaConta($r, $transaction);
        DB::transaction(function () use ($t, $service) {
            $antes = $t->toArray();
            $t->update(['recurring_until' => null]);
            $service->rebuild($t);
            Audit::write('recurring_restart', 'transactions', $t->id, $antes, $t->fresh()->toArray());
        });

        return back()->with('success', "{$t->description} voltou a repetir todo mês.");
    }

    /** Transforma um lançamento avulso de uma vez em "Todo mês", a partir do mês dele. */
    public function tornarRecorrente(Request $r, Transaction $transaction, InstallmentService $service)
    {
        abort_unless((int) $transaction->user_id === (int) $r->user()->id, 404);
        if ($transaction->recurring || $transaction->installments_count > 1) {
            return back()->withErrors(['assinatura' => 'Só lançamentos de uma vez podem virar recorrentes por aqui.']);
        }

        DB::transaction(function () use ($transaction, $service) {
            $antes = $transaction->toArray();
            $transaction->update(['recurring' => true, 'recurring_until' => null, 'installments_count' => 1]);
            $service->rebuild($transaction);
            Audit::write('update', 'transactions', $transaction->id, $antes, $transaction->fresh()->toArray());
        });

        return back()->with('success', "{$transaction->description} agora se repete todo mês.");
    }

    private function recorrenteDaConta(Request $r, Transaction $t): Transaction
    {
        abort_unless((int) $t->user_id === (int) $r->user()->id && $t->recurring, 404);

        return $t;
    }
}
