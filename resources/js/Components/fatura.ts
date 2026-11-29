/**
 * Em qual mês uma compra é paga (o "mês de início" do lançamento). Mesma regra de app/Support/Fatura.php:
 * no crédito, compra antes do dia de fechamento entra na fatura que fecha neste mês; no dia do
 * fechamento ou depois, na do mês seguinte. A fatura é paga no vencimento: se ele vem antes do
 * fechamento no calendário (fecha 25, vence 5), fica para o mês seguinte ao fechamento.
 * Fora do crédito, ou com cartão sem fechamento cadastrado, é o próprio mês da compra.
 * Recebe "AAAA-MM-DD" e devolve "AAAA-MM-01".
 */
export function mesDaCompra(data: string, fechamento?: number | null, vencimento?: number | null): string {
  const [a, m, d] = data.split('-').map(Number);
  if (!a || !m) return new Date().toISOString().slice(0, 7) + '-01';
  let mes = m - 1; // 0-11
  if (fechamento) {
    if ((d || 1) >= fechamento) mes += 1;
    if (vencimento && vencimento <= fechamento) mes += 1;
  }
  const alvo = new Date(a, mes, 1);
  return `${alvo.getFullYear()}-${String(alvo.getMonth() + 1).padStart(2, '0')}-01`;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "2026-12-01" -> "dez/2026" */
export function nomeMes(v?: string | null): string {
  if (!v) return '';
  const [a, m] = v.slice(0, 7).split('-');
  return `${MESES[Number(m) - 1] || m}/${a}`;
}

/** Soma meses a "AAAA-MM-01". */
export function somarMeses(v: string, n: number): string {
  const [a, m] = v.slice(0, 7).split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

/** Hoje em "AAAA-MM-DD" no fuso do navegador. */
export function hoje(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
