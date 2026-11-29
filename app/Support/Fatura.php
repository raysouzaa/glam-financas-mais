<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Em qual mês uma compra no crédito é paga (o start_month do lançamento).
 *
 * Compra feita antes do dia de fechamento entra na fatura que fecha neste mês; no dia do fechamento
 * ou depois, entra na fatura do mês seguinte. A fatura é paga no vencimento: se o vencimento vem
 * depois do fechamento no calendário (fecha dia 5, vence dia 12), é no mesmo mês do fechamento;
 * se vem antes (fecha dia 25, vence dia 5), é no mês seguinte.
 *
 * A mesma regra está em resources/js/Components/fatura.ts (formulário): mudar nos dois lugares.
 */
class Fatura
{
    /** @return string mês no formato Y-m-01 */
    public static function mes(CarbonInterface $compra, ?int $fechamento, ?int $vencimento): string
    {
        $compra = CarbonImmutable::instance($compra);
        if (! $fechamento) {
            return $compra->startOfMonth()->format('Y-m-d');
        }

        $mesFechamento = $compra->startOfMonth()->addMonths($compra->day >= $fechamento ? 1 : 0);
        $mesVencimento = $vencimento && $vencimento <= $fechamento ? $mesFechamento->addMonth() : $mesFechamento;

        return $mesVencimento->format('Y-m-d');
    }
}
