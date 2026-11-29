import React from 'react';
import {SeletorMes} from './SeletorMes';
import {money} from './Shell';
import {mesDaCompra, nomeMes, somarMeses} from './fatura';

const expenseMethods: Record<string, string> = {credit_card: 'Cartão de crédito', debit_card: 'Cartão de débito', pix: 'Pix', cash: 'Dinheiro', transfer: 'Transferência', boleto: 'Boleto', other: 'Outro'};
// Receita não usa cartão: só formas de recebimento.
const incomeMethods: Record<string, string> = {pix: 'Pix', transfer: 'Transferência', cash: 'Dinheiro', boleto: 'Boleto', other: 'Outro'};

type Repeticao = 'unica' | 'parcelado' | 'mensal';

function Campo({label, error, children, className = ''}: {label: React.ReactNode; error?: string; children: React.ReactNode; className?: string}) {
  return <div className={`block text-sm ${className}`}><span className="block mb-1 font-semibold text-slate-600">{label}</span>{children}{error && <span className="block text-red-600 text-xs mt-1">{error}</span>}</div>;
}

function Segmentos<T extends string>({valor, opcoes, onChange, rotulo}: {valor: T; opcoes: [T, string][]; onChange: (v: T) => void; rotulo: string}) {
  return (
    <div className={`grid gap-1 p-1 bg-slate-100 rounded-xl`} style={{gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))`}} role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={valor === v} onClick={() => onChange(v)}
          className={`py-2 rounded-lg text-sm font-semibold ${valor === v ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}>{l}</button>
      ))}
    </div>
  );
}

/** Como o lançamento se repete, a partir dos dados salvos. */
export function repeticaoDe(d: any): Repeticao {
  return d.recurring ? 'mensal' : Number(d.installments_count) > 1 ? 'parcelado' : 'unica';
}

/**
 * Campos do lançamento (despesa ou receita). O formulário guarda, além dos campos do servidor:
 * repeticao (uma vez, parcelado, todo mês) e modo_valor ("total" ou "parcela"). Antes de enviar,
 * valorParaEnviar() transforma o valor da parcela no total, que é o que o servidor guarda.
 */
export function FormLancamento({f, people, categories, cards, accounts}: {f: any; people: any[]; categories: any[]; cards: any[]; accounts: any[]}) {
  const d = f.data;
  const income = d.type === 'income';
  const rep: Repeticao = d.repeticao || repeticaoDe(d);
  const parcelas = Math.max(1, Number(d.installments_count) || 1);
  const valor = Number(d.amount) || 0;
  const cartao = cards.find((c: any) => c.id === d.credit_card_id);
  const credito = !income && d.payment_method === 'credit_card';

  // Data da compra, forma de pagamento ou cartão mudaram: recalcula o mês (no crédito, o da fatura).
  const recalcular = (n: any) => {
    if (!n.purchase_date) return n;
    const c = n.type !== 'income' && n.payment_method === 'credit_card' ? cards.find((x: any) => x.id === n.credit_card_id) : undefined;
    return {...n, start_month: mesDaCompra(n.purchase_date, c?.closing_day, c?.due_day)};
  };
  const mudar = (campos: Record<string, any>, recalc = false) => f.setData((atual: any) => (recalc ? recalcular({...atual, ...campos}) : {...atual, ...campos}));

  const setRepeticao = (r: Repeticao) => mudar({
    repeticao: r, recurring: r === 'mensal',
    installments_count: r === 'parcelado' ? Math.max(2, parcelas) : 1,
    recurring_until: r === 'mensal' ? d.recurring_until : '',
  });

  const total = rep === 'parcelado' && d.modo_valor === 'parcela' ? valor * parcelas : valor;
  const porParcela = rep === 'parcelado' ? (d.modo_valor === 'parcela' ? valor : total / parcelas) : valor;
  const fim = rep === 'parcelado' ? somarMeses(d.start_month, parcelas - 1) : null;
  const centavos = (v: number) => Math.round(v * 100);

  const resumo = !valor ? null
    : rep === 'parcelado' ? <>{parcelas}x de {money(centavos(porParcela))} = <b>{money(centavos(total))}</b>, de {nomeMes(d.start_month)} a {nomeMes(fim)}</>
    : rep === 'mensal' ? <><b>{money(centavos(valor))} por mês</b> a partir de {nomeMes(d.start_month)}{d.recurring_until ? <>, até {nomeMes(d.recurring_until)}</> : <> ({money(centavos(valor * 12))} por ano), sem data para acabar</>}</>
    : <>Entra em <b>{nomeMes(d.start_month)}</b>{credito && cartao ? ', na fatura do cartão' : ''}</>;

  const rotuloValor = income
    ? (rep === 'mensal' ? 'Valor por mês (R$)' : 'Valor recebido (R$)')
    : rep === 'mensal' ? 'Valor por mês (R$)' : rep === 'parcelado' ? (d.modo_valor === 'parcela' ? 'Valor de cada parcela (R$)' : 'Valor total (R$)') : 'Valor (R$)';

  const select = (props: any, opcoes: [string, string][], vazio?: string) => (
    <select className="field" {...props}>{vazio !== undefined && <option value="">{vazio}</option>}{opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  );

  return <>
    <Campo className="sm:col-span-2" label={income ? 'Descrição da receita' : 'Descrição da despesa'} error={f.errors.description}>
      <input className="field" placeholder={income ? 'Ex.: Salário' : 'Ex.: Mercado do mês'} required value={d.description} onChange={e => f.setData('description', e.target.value)}/>
    </Campo>
    <Campo label={income ? 'Quem recebe' : 'De quem é a despesa'} error={f.errors.person_id}>
      {select({value: d.person_id || '', onChange: (e: any) => f.setData('person_id', e.target.value || null)}, people.map((p: any) => [p.id, p.name]), 'Eu (lançamento meu)')}
    </Campo>
    <Campo label={income ? 'Tipo de receita' : 'Categoria'} error={f.errors.category_id}>
      {select({value: d.category_id || '', required: income, onChange: (e: any) => f.setData('category_id', e.target.value || null)}, categories.filter((c: any) => c.type === d.type).map((c: any) => [c.id, c.name]), 'Selecione')}
    </Campo>

    <Campo className="sm:col-span-2" label="Repetição">
      <Segmentos rotulo="Repetição" valor={rep} onChange={setRepeticao}
        opcoes={income ? [['unica', 'Uma vez'], ['mensal', 'Todo mês']] : [['unica', 'Uma vez'], ['parcelado', 'Parcelado'], ['mensal', 'Todo mês']]}/>
    </Campo>

    {rep === 'parcelado' && <>
      <Campo className="sm:col-span-2" label="O valor que você vai digitar é">
        <Segmentos rotulo="Tipo de valor" valor={d.modo_valor === 'parcela' ? 'parcela' : 'total'} onChange={v => mudar({modo_valor: v})}
          opcoes={[['total', 'O total da compra'], ['parcela', 'O valor de cada parcela']]}/>
      </Campo>
    </>}

    <Campo label={rotuloValor} error={f.errors.amount}>
      <input className="field" type="number" min="0.01" step="0.01" inputMode="decimal" required value={d.amount} onChange={e => f.setData('amount', e.target.value)}/>
    </Campo>
    {rep === 'parcelado'
      ? <Campo label="Parcelas" error={f.errors.installments_count}><input className="field" type="number" min="2" max="120" required value={d.installments_count} onChange={e => f.setData('installments_count', Number(e.target.value))}/></Campo>
      : <Campo label={rep === 'mensal' ? 'Data da primeira cobrança' : income ? 'Data do recebimento' : 'Data da compra'} error={f.errors.purchase_date}>
          <input className="field" type="date" value={d.purchase_date || ''} onChange={e => mudar({purchase_date: e.target.value}, true)}/>
        </Campo>}
    {rep === 'parcelado' && <Campo label="Data da compra" error={f.errors.purchase_date}>
      <input className="field" type="date" value={d.purchase_date || ''} onChange={e => mudar({purchase_date: e.target.value}, true)}/>
    </Campo>}

    <Campo label={income ? 'Forma de recebimento' : 'Forma de pagamento'} error={f.errors.payment_method}>
      {select({value: d.payment_method, onChange: (e: any) => mudar({payment_method: e.target.value}, true)}, Object.entries(income ? incomeMethods : expenseMethods))}
    </Campo>
    {credito
      ? <Campo label="Cartão de crédito" error={f.errors.credit_card_id}>
          {select({value: d.credit_card_id || '', onChange: (e: any) => mudar({credit_card_id: e.target.value}, true)}, cards.map((c: any) => [c.id, c.name]), 'Selecione')}
        </Campo>
      : <div className="hidden sm:block"/>}

    <Campo label={credito ? 'Fatura (mês em que você paga)' : income ? 'Mês de recebimento' : rep === 'mensal' ? 'Primeiro mês' : 'Mês de início'} error={f.errors.start_month}>
      <SeletorMes aria-label="Mês de início" value={d.start_month?.slice(0, 7)} onChange={m => f.setData('start_month', m + '-01')} invalido={!!f.errors.start_month}/>
      {credito && cartao?.closing_day && <span className="block text-xs text-slate-400 mt-1">Pelo fechamento do {cartao.name} (dia {cartao.closing_day}{cartao.due_day ? `, vence dia ${cartao.due_day}` : ''}). Pode mudar se precisar.</span>}
      {credito && cartao && !cartao.closing_day && <span className="block text-xs text-slate-400 mt-1">Cadastre o dia de fechamento do cartão para o mês da fatura ser calculado sozinho.</span>}
    </Campo>
    {rep === 'mensal'
      ? <Campo label="Até quando" error={f.errors.recurring_until}>
          <label className="flex items-center gap-2 text-sm text-slate-600 mb-2">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={!d.recurring_until}
              onChange={e => mudar({recurring_until: e.target.checked ? '' : somarMeses(d.start_month, 11)})}/>
            Sem data para acabar
          </label>
          {d.recurring_until && <SeletorMes aria-label="Último mês" value={d.recurring_until.slice(0, 7)} onChange={m => f.setData('recurring_until', m + '-01')} invalido={!!f.errors.recurring_until}/>}
        </Campo>
      : <div className="hidden sm:block"/>}

    {resumo && <p className="sm:col-span-2 rounded-xl bg-brand-50 border border-brand-100 px-4 py-3 text-sm text-slate-700">{resumo}</p>}

    <Campo label={income ? 'Conta onde recebeu (opcional)' : 'Conta bancária (opcional)'}>
      {select({value: d.financial_account_id || '', onChange: (e: any) => f.setData('financial_account_id', e.target.value || null)}, accounts.map((a: any) => [a.id, a.name]), 'Selecione')}
    </Campo>
    <Campo label="Observações (opcional)">
      <input className="field" value={d.notes || ''} onChange={e => f.setData('notes', e.target.value)}/>
    </Campo>
  </>;
}

/** Dados que vão para o servidor: no parcelado "por parcela", o valor vira o total. */
export function valorParaEnviar(d: any) {
  const rep = d.repeticao || repeticaoDe(d);
  const parcelas = Math.max(1, Number(d.installments_count) || 1);
  const amount = rep === 'parcelado' && d.modo_valor === 'parcela'
    ? (Math.round(Number(d.amount) * 100) * parcelas / 100).toFixed(2)
    : d.amount;
  const {repeticao, modo_valor, ...resto} = d;
  return {...resto, amount, recurring: rep === 'mensal', installments_count: rep === 'parcelado' ? parcelas : 1, recurring_until: rep === 'mensal' ? (d.recurring_until || null) : null, purchase_date: d.purchase_date || null};
}
