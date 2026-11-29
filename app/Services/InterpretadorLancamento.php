<?php

namespace App\Services;

use App\Support\Fatura;
use Illuminate\Support\Str;

/**
 * Transforma uma frase curta em um lançamento: "mercado 45,90", "uber 23 no débito",
 * "notebook 3.899 em 10x nubank", "recebi salário 3500".
 *
 * Não grava nada e não consulta o banco: recebe os cadastros da conta (categorias,
 * pessoas e cartões) e devolve uma sugestão, que a tela de lançamento rápido mostra
 * para confirmação. A integração com o WhatsApp usa o mesmo serviço.
 */
class InterpretadorLancamento
{
    /** Palavras que indicam receita. */
    private const RECEITA = ['recebi', 'receita', 'entrada', 'ganhei', 'salario', 'pagamento recebido', 'pix recebido', 'reembolso', 'rendimento', 'freela', 'vendi'];

    /** Palavra-chave -> nome de categoria padrão (só vale se a conta tiver a categoria). */
    private const PALAVRAS = [
        'expense' => [
            'Supermercado' => ['supermercado', 'mercado', 'feira', 'atacadao', 'assai', 'hortifruti', 'sacolao'],
            'Alimentação' => ['ifood', 'restaurante', 'lanche', 'almoco', 'jantar', 'padaria', 'cafe', 'pizza', 'acai', 'comida', 'hamburguer', 'delivery'],
            'Transporte' => ['uber', '99', 'onibus', 'taxi', 'estacionamento', 'pedagio', 'metro', 'passagem de onibus'],
            'Combustível' => ['gasolina', 'combustivel', 'etanol', 'alcool', 'diesel', 'posto'],
            'Moradia' => ['aluguel', 'condominio', 'luz', 'energia', 'agua', 'internet', 'gas', 'iptu'],
            'Saúde' => ['farmacia', 'remedio', 'medico', 'consulta', 'exame', 'dentista', 'plano de saude', 'hospital'],
            'Educação' => ['curso', 'faculdade', 'escola', 'livro', 'mensalidade', 'pos'],
            'Compras' => ['roupa', 'shopping', 'loja', 'presente', 'sapato', 'shopee', 'shein', 'magalu'],
            'Lazer' => ['cinema', 'show', 'bar', 'festa', 'ingresso', 'praia'],
            'Assinaturas' => ['netflix', 'spotify', 'disney', 'prime video', 'youtube premium', 'icloud', 'chatgpt', 'assinatura', 'hbo', 'max'],
            'Viagens' => ['passagem', 'hotel', 'airbnb', 'viagem', 'pousada'],
        ],
        'income' => [
            'Salário' => ['salario'],
            'Pensão' => ['pensao'],
            'Renda extra' => ['extra', 'freela', 'vendi', 'venda', 'bico'],
            'PJ / Prestação de serviços' => ['pj', 'nota fiscal', 'prestacao de servico', 'cliente'],
            'Aluguel recebido' => ['aluguel recebido'],
            'Reembolso' => ['reembolso'],
            'Rendimentos' => ['rendimento', 'rendimentos', 'juros', 'dividendo', 'dividendos', 'cdb'],
        ],
    ];

    /** Formas de pagamento reconhecidas no texto. */
    private const FORMAS = [
        'credit_card' => ['credito', 'cartao de credito', 'cartao', 'parcelado'],
        'debit_card' => ['debito', 'cartao de debito'],
        'pix' => ['pix'],
        'cash' => ['dinheiro', 'especie'],
        'boleto' => ['boleto'],
        'transfer' => ['transferencia', 'ted', 'doc'],
    ];

    /**
     * @param  array<int, array{id:mixed,name:string,type:string}>  $categorias
     * @param  array<int, array{id:mixed,name:string}>  $pessoas
     * @param  array<int, array{id:mixed,name:string,closing_day?:?int,due_day?:?int}>  $cartoes
     */
    public function interpretar(string $texto, array $categorias = [], array $pessoas = [], array $cartoes = []): array
    {
        $original = trim(preg_replace('/\s+/u', ' ', $texto));
        $norm = $this->normalizar($original);
        $usadas = [];   // palavras já entendidas, que não entram na descrição

        // Parcelas: "10x", "em 10 vezes", "10 parcelas"
        $parcelas = 1;
        if (preg_match('/\b(?:em\s+)?(\d{1,3})\s*(?:x\b|vezes\b|parcelas\b)/u', $norm, $m)) {
            $parcelas = max(1, min(120, (int) $m[1]));
            $norm = $this->tirar($norm, $m[0]);
        }

        // Recorrente: "netflix 55,90 todo mês", "academia 99 mensal"
        $recorrente = false;
        if (preg_match('/\b(?:todo\s+mes|todos\s+os\s+meses|mensalmente|mensal|por\s+mes|ao\s+mes|recorrente)\b/u', $norm, $m)) {
            $recorrente = true;
            $parcelas = 1;
            array_push($usadas, ...explode(' ', $m[0]));
            $norm = $this->tirar($norm, $m[0]);
        }

        // Valor: "R$ 1.234,56", "45,90", "45.90", "3500", "2 mil"
        [$centavos, $trechoValor] = $this->valor($norm);
        if ($trechoValor !== null) {
            $norm = $this->tirar($norm, $trechoValor);
        }

        // Tipo
        $receita = str_starts_with(trim($original), '+') || $this->contem($norm, self::RECEITA);
        $tipo = $receita ? 'income' : 'expense';

        // Cartão pelo nome ("nubank", "inter")
        $cartaoId = null;
        foreach ($this->ordenarPorTamanho($cartoes) as $c) {
            if ($this->temPalavra($norm, $this->normalizar($c['name']))) {
                $cartaoId = $c['id'];
                array_push($usadas, ...explode(' ', $this->normalizar($c['name'])));
                $norm = $this->tirar($norm, $this->normalizar($c['name']));
                break;
            }
        }

        // Forma de pagamento
        $forma = null;
        foreach (self::FORMAS as $chave => $palavras) {
            foreach ($palavras as $p) {
                if ($this->temPalavra($norm, $p)) {
                    $forma = $chave;
                    array_push($usadas, ...explode(' ', $p));
                    $norm = $this->tirar($norm, $p);
                    break 2;
                }
            }
        }
        if ($cartaoId !== null) {
            $forma = 'credit_card';
        }
        if ($forma === null) {
            $forma = $parcelas > 1 ? 'credit_card' : 'pix';
        }
        if ($tipo === 'income') {
            $parcelas = 1;
            $cartaoId = null;
            if (in_array($forma, ['credit_card', 'debit_card'], true)) {
                $forma = 'pix';
            }
        }
        if ($forma === 'credit_card' && $cartaoId === null && count($cartoes) === 1) {
            $cartaoId = $cartoes[0]['id'];
        }

        // Pessoa pelo nome ("mercado 50 ana")
        $pessoaId = null;
        foreach ($this->ordenarPorTamanho($pessoas) as $p) {
            $nome = $this->normalizar($p['name']);
            $primeiro = explode(' ', $nome)[0];
            foreach (array_unique([$nome, $primeiro]) as $alvo) {
                if (mb_strlen($alvo) >= 3 && $this->temPalavra($norm, $alvo)) {
                    $pessoaId = $p['id'];
                    array_push($usadas, ...explode(' ', $alvo));
                    $norm = $this->tirar($norm, $alvo);
                    break 2;
                }
            }
        }

        // Categoria: primeiro pelo nome das categorias da conta, depois pelas palavras-chave
        $categoriaId = null;
        $doTipo = array_values(array_filter($categorias, fn ($c) => ($c['type'] ?? null) === $tipo));
        foreach ($this->ordenarPorTamanho($doTipo) as $c) {
            if ($this->temPalavra($norm, $this->normalizar($c['name']))) {
                $categoriaId = $c['id'];
                break;
            }
        }
        if ($categoriaId === null) {
            $porNome = [];
            foreach ($doTipo as $c) {
                $porNome[$this->normalizar($c['name'])] = $c['id'];
            }
            foreach (self::PALAVRAS[$tipo] as $nomeCategoria => $palavras) {
                $id = $porNome[$this->normalizar($nomeCategoria)] ?? null;
                if ($id === null) {
                    continue;
                }
                foreach ($palavras as $p) {
                    if ($this->temPalavra($norm, $p)) {
                        $categoriaId = $id;
                        break 2;
                    }
                }
            }
        }

        $descricao = $this->descricao($original, $usadas, $categoriaId, $doTipo);

        $pendencias = [];
        if (! $centavos) {
            $pendencias[] = 'valor';
        }
        if ($tipo === 'income' && ! $categoriaId) {
            $pendencias[] = 'categoria';
        }
        if ($forma === 'credit_card' && ! $cartaoId) {
            $pendencias[] = 'cartao';
        }

        return [
            'tipo' => $tipo,
            'valor_centavos' => $centavos,
            'valor' => $centavos ? number_format($centavos / 100, 2, '.', '') : '',
            'descricao' => $descricao,
            'parcelas' => $parcelas,
            'categoria_id' => $categoriaId,
            'pessoa_id' => $pessoaId,
            'forma_pagamento' => $forma,
            'cartao_id' => $cartaoId,
            // No crédito, o mês é o da fatura em que a compra de hoje cai (fechamento e vencimento do cartão).
            'mes' => $this->mes($forma, $cartaoId, $cartoes),
            'data_compra' => now()->format('Y-m-d'),
            'recorrente' => $recorrente,
            'pendencias' => $pendencias,
        ];
    }

    private function mes(string $forma, mixed $cartaoId, array $cartoes): string
    {
        $cartao = $forma === 'credit_card' && $cartaoId !== null
            ? collect($cartoes)->firstWhere('id', $cartaoId)
            : null;

        return Fatura::mes(now(), $cartao['closing_day'] ?? null, $cartao['due_day'] ?? null);
    }

    /** Sem acento, minúsculo, sem pontuação solta (vírgula e ponto ficam por causa dos valores). */
    private function normalizar(string $s): string
    {
        $s = Str::lower(Str::ascii($s));
        $s = preg_replace('/[^a-z0-9$,.+\s]/', ' ', $s);

        return trim(preg_replace('/\s+/', ' ', $s));
    }

    private function temPalavra(string $texto, string $palavra): bool
    {
        return $palavra !== '' && preg_match('/(?<![a-z0-9])'.preg_quote($palavra, '/').'(?![a-z0-9])/', $texto) === 1;
    }

    private function contem(string $texto, array $palavras): bool
    {
        foreach ($palavras as $p) {
            if ($this->temPalavra($texto, $p)) {
                return true;
            }
        }

        return false;
    }

    private function tirar(string $texto, string $trecho): string
    {
        return trim(preg_replace('/\s+/', ' ', preg_replace('/(?<![a-z0-9])'.preg_quote($trecho, '/').'(?![a-z0-9])/', ' ', $texto, 1)));
    }

    private function ordenarPorTamanho(array $itens): array
    {
        usort($itens, fn ($a, $b) => mb_strlen($b['name']) <=> mb_strlen($a['name']));

        return $itens;
    }

    /** @return array{0:int,1:?string} centavos e o trecho do texto que tinha o valor */
    private function valor(string $texto): array
    {
        // "2 mil", "1,5 mil"
        if (preg_match('/(?:r\$\s*)?(\d+(?:[.,]\d+)?)\s*mil\b/', $texto, $m)) {
            return [(int) round((float) str_replace(',', '.', $m[1]) * 100000), $m[0]];
        }
        preg_match_all('/(?:r\$\s*)?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|(?:r\$\s*)?\d+(?:[.,]\d{1,2})?/', $texto, $ms);
        $candidatos = $ms[0];
        if (! $candidatos) {
            return [0, null];
        }
        // Prefere o que tem "R$" ou casas decimais; senão, o último número da frase.
        $escolhido = null;
        foreach ($candidatos as $c) {
            if (str_contains($c, '$') || preg_match('/[.,]\d{1,2}$/', $c)) {
                $escolhido = $c;
                break;
            }
        }
        $escolhido ??= end($candidatos);
        $n = trim(str_replace('r$', '', $escolhido));
        if (preg_match('/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/', $n)) {
            $n = str_replace(['.', ','], ['', '.'], $n);       // 1.234,56
        } else {
            $n = str_replace(',', '.', $n);                     // 45,90 ou 45.90
        }
        $centavos = (int) round((float) $n * 100);

        return [$centavos > 0 ? $centavos : 0, $escolhido];
    }

    /**
     * O que sobra da frase vira a descrição, com os acentos de quem escreveu:
     * saem o valor, as parcelas, a forma de pagamento, o cartão, a pessoa e palavras de ligação.
     * Sem nada, usa o nome da categoria.
     */
    private function descricao(string $original, array $usadas, $categoriaId, array $categorias): string
    {
        $ignorar = array_flip(array_merge($usadas, ['recebi', 'ganhei', 'paguei', 'gastei', 'comprei', 'reais', 'real', 'r', 'x', 'vezes', 'parcelas', 'parcela', 'mil']));
        $ligacao = ['no', 'na', 'nos', 'nas', 'com', 'de', 'do', 'da', 'em', 'pelo', 'pela', 'e', 'o', 'a', 'pra', 'para'];
        $palavras = [];
        foreach (preg_split('/\s+/u', $original) as $w) {
            $n = $this->normalizar($w);
            $limpo = trim($n, ',.+$');
            if ($limpo === '' || isset($ignorar[$limpo])) {
                continue;
            }
            if (preg_match('/^(r\$)?[\d.,]+(x)?$/', $n)) {
                continue;
            }      // valores e "10x"
            $palavras[] = trim($w, ',.');
        }
        while ($palavras && in_array($this->normalizar(end($palavras)), $ligacao, true)) {
            array_pop($palavras);
        }
        while ($palavras && in_array($this->normalizar($palavras[0]), $ligacao, true)) {
            array_shift($palavras);
        }
        $d = trim(implode(' ', $palavras));
        if ($d === '') {
            $nome = collect($categorias)->firstWhere('id', $categoriaId)['name'] ?? null;
            $d = $nome ?: 'Lançamento';
        }

        return Str::ucfirst(Str::limit($d, 255, ''));
    }
}
