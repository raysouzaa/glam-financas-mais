<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Person;
use App\Services\InterpretadorLancamento;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Lançamento rápido (/rapido): a pessoa escreve "mercado 45,90" e confirma.
 * A interpretação fica em InterpretadorLancamento (a mesma que a integração com o WhatsApp vai usar);
 * a gravação passa pelo POST /lancamentos de sempre, com as mesmas validações e auditoria.
 */
class LancamentoRapidoController
{
    public function page(Request $request)
    {
        return Inertia::render('Rapido', $this->cadastros((int) $request->user()->id));
    }

    public function interpretar(Request $request, InterpretadorLancamento $interpretador)
    {
        $dados = $request->validate(['texto' => 'required|string|max:300']);
        $c = $this->cadastros((int) $request->user()->id);

        return response()->json($interpretador->interpretar(
            $dados['texto'],
            $c['categories']->toArray(),
            $c['people']->toArray(),
            $c['cards']->toArray(),
        ));
    }

    private function cadastros(int $uid): array
    {
        return [
            'categories' => Category::where('user_id', $uid)->orderBy('name')->get(['id', 'name', 'type']),
            'people' => Person::where('user_id', $uid)->where('active', true)->orderBy('name')->get(['id', 'name']),
            'cards' => CreditCard::where('user_id', $uid)->orderBy('name')->get(['id', 'name', 'closing_day', 'due_day']),
        ];
    }
}
