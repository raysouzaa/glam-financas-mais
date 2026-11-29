import React from 'react';
import axios from 'axios';
import {Link, router} from '@inertiajs/react';
import {CheckCircle2, Loader2, Send, Sparkles, Smartphone} from 'lucide-react';
import {Shell, money} from '../Components/Shell';
import {mesDaCompra, nomeMes} from '../Components/fatura';

/**
 * Lançamento rápido: a pessoa escreve do jeito dela ("mercado 45,90 no débito"),
 * o servidor interpreta (POST /rapido/interpretar) e a sugestão aparece pronta para conferir.
 * "Lançar" envia para o POST /lancamentos de sempre.
 */

type Sugestao = {
  tipo: 'expense' | 'income'; valor: string; descricao: string; parcelas: number;
  categoria_id: string | null; pessoa_id: string | null; forma_pagamento: string; cartao_id: string | null;
  mes: string; data_compra: string; recorrente: boolean; pendencias: string[];
};
type Item = {id: string; name: string; type?: string; closing_day?: number | null; due_day?: number | null};

const FORMAS_DESPESA: Record<string, string> = {pix: 'Pix', credit_card: 'Crédito', debit_card: 'Débito', cash: 'Dinheiro', transfer: 'Transferência', boleto: 'Boleto', other: 'Outro'};
const FORMAS_RECEITA: Record<string, string> = {pix: 'Pix', transfer: 'Transferência', cash: 'Dinheiro', boleto: 'Boleto', other: 'Outro'};
const EXEMPLOS = ['mercado 45,90', 'uber 23 no débito', 'notebook 3.899 em 10x', 'netflix 55,90 todo mês', 'recebi salário 3500'];

export default function Rapido({categories, people, cards}: {categories: Item[]; people: Item[]; cards: Item[]}) {
  const [texto, setTexto] = React.useState('');
  const [s, setS] = React.useState<Sugestao | null>(null);
  const [lendo, setLendo] = React.useState(false);
  const [enviando, setEnviando] = React.useState(false);
  const [erros, setErros] = React.useState<Record<string, string>>({});
  const [feitos, setFeitos] = React.useState<{descricao: string; valor: number; tipo: string}[]>([]);
  const campo = React.useRef<HTMLInputElement>(null);
  const pedido = React.useRef(0);

  // Interpreta enquanto a pessoa digita (com uma pequena espera para não chamar a cada letra).
  React.useEffect(() => {
    const t = texto.trim();
    if (!t) { setS(null); return; }
    const id = ++pedido.current;
    setLendo(true);
    const espera = setTimeout(async () => {
      try {
        const {data} = await axios.post('/rapido/interpretar', {texto: t});
        if (id === pedido.current) { setS(data); setErros({}); }
      } catch {
        if (id === pedido.current) setErros({geral: 'Não consegui interpretar agora. Tente de novo em instantes.'});
      } finally {
        if (id === pedido.current) setLendo(false);
      }
    }, 350);
    return () => clearTimeout(espera);
  }, [texto]);

  // Trocar a forma de pagamento ou o cartão recalcula o mês: no crédito, é o da fatura em que a compra de hoje cai.
  const set = (campo: keyof Sugestao, valor: unknown) => setS(v => {
    if (!v) return v;
    const n = {...v, [campo]: valor} as Sugestao;
    if (campo === 'forma_pagamento' || campo === 'cartao_id') {
      const c = n.forma_pagamento === 'credit_card' ? cards.find(x => x.id === n.cartao_id) : undefined;
      n.mes = mesDaCompra(n.data_compra, c?.closing_day, c?.due_day);
    }
    return n;
  });
  const receita = s?.tipo === 'income';
  const formas = receita ? FORMAS_RECEITA : FORMAS_DESPESA;
  const faltaCartao = !!s && s.tipo === 'expense' && s.forma_pagamento === 'credit_card' && !s.cartao_id;
  const faltaCategoria = !!s && receita && !s.categoria_id;
  const podeLancar = !!s && Number(s.valor) > 0 && !faltaCartao && !faltaCategoria && !enviando;

  const lancar = () => {
    if (!s || !podeLancar) return;
    const dados = {
      type: s.tipo, description: s.descricao.trim() || 'Lançamento', amount: s.valor,
      installments_count: receita || s.recorrente ? 1 : Math.max(1, Number(s.parcelas) || 1), start_month: s.mes,
      purchase_date: s.data_compra, recurring: s.recorrente, recurring_until: null,
      payment_method: s.forma_pagamento, credit_card_id: s.forma_pagamento === 'credit_card' ? s.cartao_id : null,
      category_id: s.categoria_id, person_id: s.pessoa_id, financial_account_id: null, notes: '',
    };
    router.post('/lancamentos', dados, {
      preserveScroll: true, preserveState: true,
      onStart: () => setEnviando(true),
      onFinish: () => setEnviando(false),
      onError: e => setErros(e as Record<string, string>),
      onSuccess: () => {
        setFeitos(f => [{descricao: dados.description, valor: Math.round(Number(dados.amount) * 100), tipo: dados.type}, ...f].slice(0, 5));
        setTexto(''); setS(null); setErros({});
        campo.current?.focus();
      },
    });
  };

  const rotulo = 'block text-xs font-semibold text-slate-500 mb-1';
  const pendente = 'border-amber-400 ring-2 ring-amber-100';

  return (
    <Shell title="Lançamento rápido" subtitle="Escreva do seu jeito e confira antes de lançar">
      <div className="mx-auto max-w-xl">
        <form onSubmit={e => { e.preventDefault(); lancar(); }}>
          <label htmlFor="texto" className="sr-only">O que você quer lançar?</label>
          <div className="relative">
            <Sparkles size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-500"/>
            <input id="texto" ref={campo} autoFocus autoComplete="off" enterKeyHint="send" maxLength={300}
              className="field h-14 rounded-2xl pl-12 pr-12 text-lg shadow-sm" placeholder="Ex.: mercado 45,90 no débito"
              value={texto} onChange={e => setTexto(e.target.value)}/>
            {lendo && <Loader2 size={20} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-slate-400"/>}
          </div>

          {!texto && (
            <div className="mt-4">
              <p className="text-sm text-slate-500">Experimente:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXEMPLOS.map(ex => (
                  <button key={ex} type="button" onClick={() => { setTexto(ex); campo.current?.focus(); }}
                    className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-600 hover:border-brand-500 hover:text-brand-700">{ex}</button>
                ))}
              </div>
            </div>
          )}

          {s && (
            <div className="panel mt-4 p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Tipo">
                {([['expense', 'Despesa', 'text-rose-700'], ['income', 'Receita', 'text-emerald-700']] as const).map(([v, l, c]) => (
                  <button key={v} type="button" role="radio" aria-checked={s.tipo === v}
                    onClick={() => setS(x => x && ({...x, tipo: v, categoria_id: null, parcelas: 1, cartao_id: v === 'income' ? null : x.cartao_id,
                      forma_pagamento: v === 'income' && ['credit_card', 'debit_card'].includes(x.forma_pagamento) ? 'pix' : x.forma_pagamento}))}
                    className={`rounded-lg py-2 text-sm font-semibold ${s.tipo === v ? `bg-white shadow ${c}` : 'text-slate-500'}`}>{l}</button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="col-span-2 block">
                  <span className={rotulo}>Descrição</span>
                  <input className="field" value={s.descricao} onChange={e => set('descricao', e.target.value)}/>
                </label>
                <label className="block">
                  <span className={rotulo}>{s.recorrente ? 'Valor por mês (R$)' : 'Valor (R$)'}</span>
                  <input className={`field font-semibold ${Number(s.valor) > 0 ? '' : pendente}`} type="number" inputMode="decimal" min="0.01" step="0.01"
                    value={s.valor} onChange={e => set('valor', e.target.value)}/>
                </label>
                {!receita && !s.recorrente ? (
                  <label className="block">
                    <span className={rotulo}>Parcelas</span>
                    <input className="field" type="number" inputMode="numeric" min="1" max="120" value={s.parcelas}
                      onChange={e => set('parcelas', Number(e.target.value))}/>
                  </label>
                ) : <div/>}
                <label className="block">
                  <span className={rotulo}>{receita ? 'Tipo de receita' : 'Categoria'}</span>
                  <select className={`field ${faltaCategoria ? pendente : ''}`} value={s.categoria_id || ''} onChange={e => set('categoria_id', e.target.value || null)}>
                    <option value="">{receita ? 'Selecione' : 'Sem categoria'}</option>
                    {categories.filter(c => c.type === s.tipo).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className={rotulo}>{receita ? 'Quem recebe' : 'De quem é'}</span>
                  <select className="field" value={s.pessoa_id || ''} onChange={e => set('pessoa_id', e.target.value || null)}>
                    <option value="">Eu</option>
                    {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
                <label className={`block ${s.forma_pagamento === 'credit_card' && !receita ? '' : 'col-span-2'}`}>
                  <span className={rotulo}>{receita ? 'Recebido via' : 'Pago com'}</span>
                  <select className="field" value={s.forma_pagamento} onChange={e => set('forma_pagamento', e.target.value)}>
                    {Object.entries(formas).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                {s.forma_pagamento === 'credit_card' && !receita && (
                  <label className="block">
                    <span className={rotulo}>Cartão</span>
                    <select className={`field ${faltaCartao ? pendente : ''}`} value={s.cartao_id || ''} onChange={e => set('cartao_id', e.target.value || null)}>
                      <option value="">Selecione</option>
                      {cards.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                )}
                <label className="col-span-2 flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={s.recorrente} onChange={e => set('recorrente', e.target.checked)}/>
                  Repete todo mês (assinatura ou conta fixa)
                </label>
              </div>

              {(faltaCartao || faltaCategoria) && (
                <p className="mt-3 text-sm text-amber-700">
                  {faltaCartao ? (cards.length ? 'Escolha o cartão para lançar.' : <>Cadastre um cartão em <Link href="/cadastros?kind=cards" className="font-semibold underline">Cartões</Link> ou escolha outra forma de pagamento.</>) : 'Escolha o tipo de receita para lançar.'}
                </p>
              )}
              {Object.values(erros).map((m, i) => <p key={i} className="mt-2 text-sm text-red-600">{m}</p>)}

              <button type="submit" disabled={!podeLancar} className="btn-primary mt-4 flex w-full items-center justify-center gap-2 py-3 text-base disabled:opacity-50">
                {enviando ? <Loader2 size={18} className="animate-spin"/> : <Send size={18}/>}
                {enviando ? 'Lançando…' : `Lançar ${receita ? 'receita' : 'despesa'}${Number(s.valor) > 0 ? ` de ${money(Math.round(Number(s.valor) * 100))}` : ''}`}
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                {s.recorrente
                  ? <>Repete todo mês a partir de {nomeMes(s.mes)}, até você encerrar em Assinaturas.</>
                  : !receita && Number(s.parcelas) > 1 && Number(s.valor) > 0
                    ? <>{s.parcelas}x de cerca de {money(Math.round(Number(s.valor) * 100 / s.parcelas))}, a partir de {nomeMes(s.mes)}.</>
                    : <>Entra em {nomeMes(s.mes)}{s.forma_pagamento === 'credit_card' && s.cartao_id ? ', na fatura do cartão' : ''}.</>}
              </p>
            </div>
          )}
          {!s && erros.geral && <p className="mt-3 text-sm text-red-600">{erros.geral}</p>}
        </form>

        {feitos.length > 0 && (
          <div className="mt-6">
            <p className="text-sm font-semibold text-slate-500">Lançados agora</p>
            <ul className="panel mt-2 divide-y divide-slate-100">
              {feitos.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2"><CheckCircle2 size={17} className="shrink-0 text-emerald-600"/><span className="truncate">{f.descricao}</span></span>
                  <b className={`tabular-nums ${f.tipo === 'income' ? 'text-emerald-700' : ''}`}>{f.tipo === 'income' ? '+ ' : ''}{money(f.valor)}</b>
                </li>
              ))}
            </ul>
            <Link href="/cadastros?kind=transactions" className="mt-2 inline-block text-sm font-semibold text-brand-700">Ver todos os lançamentos</Link>
          </div>
        )}

        <div className="mt-8 flex gap-3 rounded-2xl bg-brand-50 p-4 text-sm text-slate-600">
          <Smartphone size={20} className="mt-0.5 shrink-0 text-brand-700"/>
          <p>
            <b className="text-brand-900">Deixe na tela inicial do celular.</b> No iPhone, toque em Compartilhar e depois em "Adicionar à Tela de Início".
            No Android, abra o menu do navegador e toque em "Adicionar à tela inicial". O atalho abre direto aqui.
          </p>
        </div>
      </div>
    </Shell>
  );
}
