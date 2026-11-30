import React from 'react';
import {SeletorMes} from './SeletorMes';
import {AlertCircle} from 'lucide-react';
import {CampoDinheiro} from './CampoDinheiro';
import {Select} from './Select';
import {DatePicker} from './DatePicker';
import {Stepper} from './Stepper';
import {money} from './Shell';
import {hoje, mesDaCompra, nomeMes, somarMeses} from './fatura';

const expenseMethods: Record<string, string> = {credit_card: 'Cartão de crédito', debit_card: 'Cartão de débito', pix: 'Pix', cash: 'Dinheiro', transfer: 'Transferência', boleto: 'Boleto', other: 'Outro'};
// Receita não usa cartão: só formas de recebimento.
const incomeMethods: Record<string, string> = {pix: 'Pix', transfer: 'Transferência', cash: 'Dinheiro', boleto: 'Boleto', other: 'Outro'};
// Formas em que o dinheiro sai (ou entra) de uma conta bancária: só nelas a conta faz sentido.
const PELA_CONTA = ['debit_card', 'pix', 'transfer', 'boleto'];

// Duração de um lançamento "Todo mês": número de meses, sem fim, ou até um mês escolhido.
const DURACOES: [string, string][] = [['sem_fim', 'Sem data para acabar'], ['3', '3 meses'], ['6', '6 meses'], ['12', '1 ano (12 meses)'], ['24', '2 anos (24 meses)'], ['36', '3 anos (36 meses)'], ['mes', 'Até um mês que eu escolher']];

type Repeticao = 'unica' | 'parcelado' | 'mensal';

/** Valores iniciais de um lançamento novo (também usados ao trocar entre despesa e receita). */
export function lancamentoNovo(type: 'expense' | 'income' = 'expense') {
  const data = hoje();
  return {
    type, person_id: '', description: '', amount: '', installments_count: 1, start_month: data.slice(0, 7) + '-01',
    payment_method: type === 'income' ? 'pix' : 'credit_card', credit_card_id: '', category_id: '', financial_account_id: '', notes: '',
    purchase_date: data, recurring: false, recurring_until: '', repeticao: 'unica', modo_valor: 'total', duracao: 'sem_fim',
    quitar_anteriores: true,
  };
}

/** Como o lançamento se repete, a partir dos dados salvos. */
export function repeticaoDe(d: any): Repeticao {
  return d.recurring ? 'mensal' : Number(d.installments_count) > 1 ? 'parcelado' : 'unica';
}

/** Duração de um recorrente salvo: o número de meses, se for uma das opções, senão "até um mês". */
export function duracaoDe(d: any): string {
  if (!d.recurring_until) return 'sem_fim';
  const [a1, m1] = String(d.start_month).slice(0, 7).split('-').map(Number);
  const [a2, m2] = String(d.recurring_until).slice(0, 7).split('-').map(Number);
  const meses = (a2 - a1) * 12 + (m2 - m1) + 1;
  return DURACOES.some(([v]) => v === String(meses)) ? String(meses) : 'mes';
}

/** Último mês do recorrente conforme a duração escolhida ("" = sem fim). */
function ultimoMes(d: any): string {
  if (d.duracao === 'mes') return d.recurring_until || '';
  if (!d.duracao || d.duracao === 'sem_fim') return '';
  return somarMeses(d.start_month, Number(d.duracao) - 1);
}

function Campo({label, error, children, className = '', nota, oculto = false}: {label: React.ReactNode; error?: string; children: React.ReactNode; className?: string; nota?: React.ReactNode; oculto?: boolean}) {
  return (
    <div className={`block text-sm ${oculto ? 'max-sm:hidden' : ''} ${className}`}>
      <span className="block mb-1 font-semibold text-slate-600">{label}</span>
      {children}
      {nota && <span className="block text-xs text-slate-400 mt-1">{nota}</span>}
      {error && <span className="error-msg"><AlertCircle size={14} className="shrink-0"/>{error}</span>}
    </div>
  );
}

function Segmentos<T extends string>({valor, opcoes, onChange, rotulo}: {valor: T; opcoes: [T, string][]; onChange: (v: T) => void; rotulo: string}) {
  return (
    <div className="seg" style={{gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))`}} role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={valor === v} onClick={() => onChange(v)}
          className="seg-item h-auto min-h-[38px] px-2 py-1.5 leading-tight">{l}</button>
      ))}
    </div>
  );
}

/**
 * Campos do lançamento (despesa ou receita). Além dos campos do servidor, o formulário guarda
 * repeticao (uma vez, parcelado, todo mês), modo_valor ("total" ou "parcela") e duracao (do recorrente).
 * Antes de enviar, valorParaEnviar() transforma tudo no que o servidor guarda.
 *
 * Mês do lançamento: no crédito, a fatura (calculada pela data da compra e pelo fechamento do cartão,
 * e editável); fora do crédito, o mês da data da compra. No "Todo mês" não há data: escolhe-se o primeiro mês.
 */
/** Etapa de cada campo no formulário em 3 etapas do celular (1 Quanto e o quê, 2 Detalhes, 3 Pagamento). */
export const ETAPA_DO_CAMPO: Record<string, 1 | 2 | 3> = {
  type: 1, description: 1, amount: 1,
  person_id: 2, category_id: 2, installments_count: 2, recurring_until: 2, purchase_date: 2,
  payment_method: 3, credit_card_id: 3, financial_account_id: 3, start_month: 3, notes: 3,
};

/**
 * `etapa`: no celular (abaixo de `sm`) mostra só os campos daquela etapa; no computador, sem efeito.
 */
export function FormLancamento({f, people, categories, cards, accounts, etapa}: {f: any; people: any[]; categories: any[]; cards: any[]; accounts: any[]; etapa?: 1 | 2 | 3}) {
  const fora = (n: 1 | 2 | 3) => etapa !== undefined && etapa !== n;
  const d = f.data;
  const income = d.type === 'income';
  const rep: Repeticao = d.repeticao || repeticaoDe(d);
  const parcelas = Math.max(1, Number(d.installments_count) || 1);
  const valor = Number(d.amount) || 0;
  const cartao = cards.find((c: any) => c.id === d.credit_card_id);
  const credito = !income && d.payment_method === 'credit_card';
  const pelaConta = PELA_CONTA.includes(d.payment_method);
  const temData = rep !== 'mensal';
  // O mês é escolhido à mão no crédito (fatura), no parcelado (a cobrança pode começar depois da compra),
  // no "Todo mês" e em lançamento antigo sem data; fora disso sai da data.
  const mostrarMes = credito || rep === 'parcelado' || rep === 'mensal' || !d.purchase_date;

  // Data, forma de pagamento ou cartão mudaram: recalcula o mês (no crédito, o da fatura).
  const recalcular = (n: any) => {
    const base = n.purchase_date || hoje();
    const c = n.type !== 'income' && n.payment_method === 'credit_card' ? cards.find((x: any) => x.id === n.credit_card_id) : undefined;
    return {...n, start_month: mesDaCompra(base, c?.closing_day, c?.due_day)};
  };
  const mudar = (campos: Record<string, any>, recalc = false) => f.setData((atual: any) => (recalc ? recalcular({...atual, ...campos}) : {...atual, ...campos}));

  const setRepeticao = (r: Repeticao) => mudar({
    repeticao: r, recurring: r === 'mensal',
    installments_count: r === 'parcelado' ? Math.max(2, parcelas) : 1,
    duracao: r === 'mensal' ? (d.duracao || 'sem_fim') : 'sem_fim',
  });
  const setForma = (forma: string) => mudar({payment_method: forma, ...(PELA_CONTA.includes(forma) ? {} : {financial_account_id: ''}), ...(forma === 'credit_card' ? {} : {credit_card_id: ''})}, true);

  const total = rep === 'parcelado' && d.modo_valor === 'parcela' ? valor * parcelas : valor;
  const porParcela = rep === 'parcelado' ? (d.modo_valor === 'parcela' ? valor : total / parcelas) : valor;
  const ate = rep === 'mensal' ? ultimoMes(d) : '';
  const centavos = (v: number) => Math.round(v * 100);

  // Lançamento novo que começa antes do mês atual: os meses que já passaram podem entrar como pagos/recebidos.
  const meses = (m?: string) => m ? Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 : 0;
  const totalMeses = rep === 'parcelado' ? parcelas : rep === 'mensal' ? (ate ? meses(ate) - meses(d.start_month) + 1 : Infinity) : 1;
  const passados = d.id || !d.start_month ? 0 : Math.max(0, Math.min(meses(hoje()) - meses(d.start_month), totalMeses));
  const oQue = rep === 'parcelado' ? (passados === 1 ? 'a parcela' : `as ${passados} parcelas`) : rep === 'mensal' ? (passados === 1 ? 'o mês' : `os ${passados} meses`) : 'este lançamento';
  const rotuloQuitar = rep === 'unica'
    ? (income ? 'Já recebi (o mês já passou)' : 'Já paguei (o mês já passou)')
    : `Marcar ${oQue} de meses anteriores como ${income ? (passados === 1 ? 'recebido' : 'recebidos') : rep === 'parcelado' ? (passados === 1 ? 'paga' : 'pagas') : (passados === 1 ? 'pago' : 'pagos')}`;

  const resumo = !valor ? null
    : rep === 'parcelado' ? <>{parcelas}x de {money(centavos(porParcela))} = <b>{money(centavos(total))}</b>, de {nomeMes(d.start_month)} a {nomeMes(somarMeses(d.start_month, parcelas - 1))}{credito && cartao ? ' (faturas do cartão)' : ''}</>
    : rep === 'mensal' ? <><b>{money(centavos(valor))} por mês</b> de {nomeMes(d.start_month)} {ate ? <>a {nomeMes(ate)}</> : <>em diante, sem data para acabar ({money(centavos(valor * 12))} por ano)</>}</>
    : <>Entra em <b>{nomeMes(d.start_month)}</b>{credito && cartao ? ', na fatura do cartão' : ''}</>;

  const rotuloValor = rep === 'mensal' ? 'Valor por mês'
    : rep === 'parcelado' ? (d.modo_valor === 'parcela' ? 'Valor de cada parcela' : 'Valor total da compra')
    : income ? 'Valor recebido' : 'Valor';

  const rotuloMes = rep === 'parcelado' ? (credito ? 'Fatura da 1ª parcela' : 'Início das parcelas (1ª parcela)') : credito ? (rep === 'mensal' ? 'Primeira fatura' : 'Fatura (mês em que você paga)') : rep === 'mensal' ? 'A partir de' : income ? 'Mês do recebimento' : 'Mês';

  // onChange continua recebendo um "evento" ({target:{value}}), como no <select> de antes.
  // Com `vazio`, a opção vazia continua na lista para poder limpar o campo, menos quando ele é obrigatório.
  const select = ({value, onChange, required, rotulo, erro, pendente}: {value: string; onChange: (e: {target: {value: string}}) => void; required?: boolean; rotulo: string; erro?: string; pendente?: boolean}, opcoes: [string, string][], vazio?: string) => (
    <Select aria-label={rotulo} titulo={rotulo} required={required} invalido={!!erro} pendente={pendente} value={value} onChange={v => onChange({target: {value: v}})}
      placeholder={vazio ?? 'Selecione'} options={vazio !== undefined && !required ? [['', vazio], ...opcoes] : opcoes}/>
  );

  return <>
    <Campo oculto={fora(1)} className="sm:col-span-2" label={income ? 'Descrição da receita' : 'Descrição da despesa'} error={f.errors.description}>
      <input className="field" placeholder={income ? 'Ex.: Salário' : 'Ex.: Mercado do mês'} required aria-invalid={!!f.errors.description || undefined} value={d.description} onChange={e => f.setData('description', e.target.value)}/>
    </Campo>
    <Campo oculto={fora(2)} label={income ? 'Quem recebe' : 'De quem é a despesa'} error={f.errors.person_id}>
      {select({rotulo: income ? 'Quem recebe' : 'De quem é a despesa', erro: f.errors.person_id, value: d.person_id || '', onChange: (e: any) => f.setData('person_id', e.target.value || null)}, people.map((p: any) => [p.id, p.name]), 'Eu (lançamento meu)')}
    </Campo>
    <Campo oculto={fora(2)} label={income ? 'Tipo de receita' : 'Categoria'} error={f.errors.category_id}>
      {select({rotulo: income ? 'Tipo de receita' : 'Categoria', erro: f.errors.category_id, value: d.category_id || '', required: income, pendente: income && !d.category_id, onChange: (e: any) => f.setData('category_id', e.target.value || null)}, categories.filter((c: any) => c.type === d.type).map((c: any) => [c.id, c.name]), 'Selecione')}
    </Campo>

    <Campo oculto={fora(2)} className="sm:col-span-2" label="Repetição">
      <Segmentos rotulo="Repetição" valor={rep} onChange={setRepeticao}
        opcoes={income ? [['unica', 'Uma vez'], ['mensal', 'Todo mês']] : [['unica', 'Uma vez'], ['parcelado', 'Parcelado'], ['mensal', 'Todo mês']]}/>
    </Campo>
    {rep === 'parcelado' && (
      <Campo oculto={fora(2)} className="sm:col-span-2" label="O valor que você vai digitar é">
        <Segmentos rotulo="Tipo de valor" valor={d.modo_valor === 'parcela' ? 'parcela' : 'total'} onChange={v => mudar({modo_valor: v})}
          opcoes={[['total', 'O total da compra'], ['parcela', 'O valor de cada parcela']]}/>
      </Campo>
    )}

    <Campo oculto={fora(1)} label={rotuloValor} error={f.errors.amount}>
      <CampoDinheiro required value={d.amount} onChange={v => f.setData('amount', v)} invalido={!!f.errors.amount}/>
    </Campo>
    {rep === 'parcelado' && (
      <Campo oculto={fora(2)} label="Número de parcelas" error={f.errors.installments_count}>
        <Stepper aria-label="Número de parcelas" min={2} max={120} sufixo="x" invalido={!!f.errors.installments_count} value={d.installments_count} onChange={n => f.setData('installments_count', n)}/>
      </Campo>
    )}
    {rep === 'mensal' && (
      <Campo oculto={fora(2)} label="Por quanto tempo" error={f.errors.recurring_until}>
        {select({rotulo: 'Por quanto tempo', erro: f.errors.recurring_until, value: d.duracao || 'sem_fim', onChange: (e: any) => mudar({duracao: e.target.value, recurring_until: e.target.value === 'mes' ? (d.recurring_until || somarMeses(d.start_month, 11)) : ''})}, DURACOES)}
      </Campo>
    )}
    {temData && (
      <Campo oculto={fora(2)} label={income ? 'Data do recebimento' : 'Data da compra'} error={f.errors.purchase_date}>
        <DatePicker aria-label={income ? 'Data do recebimento' : 'Data da compra'} titulo={income ? 'Data do recebimento' : 'Data da compra'} invalido={!!f.errors.purchase_date} value={d.purchase_date} onChange={v => mudar({purchase_date: v}, true)}/>
      </Campo>
    )}
    {rep === 'mensal' && d.duracao === 'mes' && (
      <Campo oculto={fora(2)} label="Último mês" error={f.errors.recurring_until}>
        <SeletorMes aria-label="Último mês" value={(d.recurring_until || somarMeses(d.start_month, 11)).slice(0, 7)} onChange={m => f.setData('recurring_until', m + '-01')}/>
      </Campo>
    )}

    <Campo oculto={fora(3)} label={income ? 'Forma de recebimento' : 'Forma de pagamento'} error={f.errors.payment_method}>
      {select({rotulo: income ? 'Forma de recebimento' : 'Forma de pagamento', erro: f.errors.payment_method, value: d.payment_method, onChange: (e: any) => setForma(e.target.value)}, Object.entries(income ? incomeMethods : expenseMethods))}
    </Campo>
    {credito && (
      <Campo oculto={fora(3)} label="Cartão de crédito" error={f.errors.credit_card_id}>
        {select({rotulo: 'Cartão de crédito', erro: f.errors.credit_card_id, required: true, pendente: !d.credit_card_id, value: d.credit_card_id || '', onChange: (e: any) => mudar({credit_card_id: e.target.value}, true)}, cards.map((c: any) => [c.id, c.name]), 'Selecione')}
      </Campo>
    )}
    {pelaConta && (
      <Campo oculto={fora(3)} label={income ? 'Conta onde recebeu (opcional)' : 'Conta de onde saiu (opcional)'}>
        {select({rotulo: income ? 'Conta onde recebeu (opcional)' : 'Conta de onde saiu (opcional)', value: d.financial_account_id || '', onChange: (e: any) => f.setData('financial_account_id', e.target.value || null)}, accounts.map((a: any) => [a.id, a.name]), 'Selecione')}
      </Campo>
    )}
    {mostrarMes && (
      <Campo oculto={fora(3)} label={rotuloMes} error={f.errors.start_month}
        nota={credito && cartao?.closing_day ? <>Pelo fechamento do {cartao.name} (dia {cartao.closing_day}{cartao.due_day ? `, vence dia ${cartao.due_day}` : ''}). Pode mudar se precisar.</>
          : credito && cartao ? 'Cadastre o dia de fechamento do cartão para a fatura ser calculada sozinha.'
          : rep === 'parcelado' ? 'Vem da data da compra. Mude se a cobrança começar em outro mês.' : undefined}>
        <SeletorMes aria-label={rotuloMes} value={d.start_month?.slice(0, 7)} onChange={m => f.setData('start_month', m + '-01')} invalido={!!f.errors.start_month}/>
      </Campo>
    )}

    {resumo && <p className={`${fora(3) ? 'max-sm:hidden' : ''} sm:col-span-2 rounded-xl bg-brand-50 border border-brand-100 px-4 py-3 text-sm text-slate-700`}>{resumo}</p>}

    {passados > 0 && (
      <label className={`sm:col-span-2 opcao ${fora(3) ? 'max-sm:hidden' : ''}`}>
        <input type="checkbox" checked={d.quitar_anteriores !== false} onChange={e => f.setData('quitar_anteriores', e.target.checked)}/>
        <span>{rotuloQuitar}
          {d.quitar_anteriores !== false && rep !== 'mensal' && <span className="mt-1 block text-xs text-slate-500">{rep === 'parcelado' ? 'Com parcela paga' : `Depois de ${income ? 'recebido' : 'pago'}`}, o lançamento não pode mais ser editado nem excluído. Desmarque se ainda for ajustar.</span>}
        </span>
      </label>
    )}

    <Campo oculto={fora(3)} className="sm:col-span-2" label="Observações (opcional)">
      <input className="field" value={d.notes || ''} onChange={e => f.setData('notes', e.target.value)}/>
    </Campo>
  </>;
}

/** Dados que vão para o servidor: no parcelado "por parcela", o valor vira o total; no recorrente, a duração vira o último mês. */
export function valorParaEnviar(d: any) {
  const rep = d.repeticao || repeticaoDe(d);
  const parcelas = Math.max(1, Number(d.installments_count) || 1);
  const amount = rep === 'parcelado' && d.modo_valor === 'parcela'
    ? (Math.round(Number(d.amount) * 100) * parcelas / 100).toFixed(2)
    : d.amount;
  const {repeticao, modo_valor, duracao, ...resto} = d;
  return {
    ...resto, amount,
    recurring: rep === 'mensal',
    installments_count: rep === 'parcelado' ? parcelas : 1,
    recurring_until: rep === 'mensal' ? (ultimoMes(d) || null) : null,
    purchase_date: d.purchase_date || null,
    financial_account_id: PELA_CONTA.includes(d.payment_method) ? (d.financial_account_id || null) : null,
    credit_card_id: d.payment_method === 'credit_card' ? (d.credit_card_id || null) : null,
  };
}
