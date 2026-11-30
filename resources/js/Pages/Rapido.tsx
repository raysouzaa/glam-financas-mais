import React from 'react';
import axios from 'axios';
import {Link, router} from '@inertiajs/react';
import {AlertCircle, CheckCircle2, Loader2, Send, Sparkles, Smartphone, X} from 'lucide-react';
import {Shell, money} from '../Components/Shell';
import {mesDaCompra, nomeMes} from '../Components/fatura';
import {CampoDinheiro} from '../Components/CampoDinheiro';
import {Select} from '../Components/Select';
import {Stepper} from '../Components/Stepper';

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

  const pendente = 'border-amber-500 ring-[3px] ring-amber-100';
  const faltaValor = !!s && !(Number(s.valor) > 0);

  return (
    <Shell title="Lançamento rápido" subtitle="Escreva do seu jeito e confira antes de lançar">
      <div className="mx-auto max-w-xl">
        <form onSubmit={e => { e.preventDefault(); lancar(); }}>
          <label htmlFor="texto" className="sr-only">O que você quer lançar?</label>
          <div className="relative">
            <Sparkles size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-700"/>
            <input id="texto" ref={campo} autoFocus autoComplete="off" enterKeyHint="send" maxLength={300}
              className="field h-14 sm:h-14 rounded-2xl pl-12 pr-12 text-[17px] sm:text-lg shadow-sm" placeholder="Ex.: mercado 45,90 no débito"
              value={texto} onChange={e => setTexto(e.target.value)}/>
            {lendo
              ? <Loader2 size={20} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-slate-400"/>
              : texto && <button type="button" aria-label="Limpar" onClick={() => { setTexto(''); campo.current?.focus(); }}
                  className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[10px] text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X size={20}/></button>}
          </div>

          {!texto && (
            <div className="mt-4">
              <p className="text-sm text-slate-500">Experimente:</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {EXEMPLOS.map(ex => (
                  <button key={ex} type="button" onClick={() => { setTexto(ex); campo.current?.focus(); }}
                    className="h-10 rounded-full border border-slate-200 bg-white px-3.5 text-sm text-slate-600 hover:border-brand-700 hover:text-brand-700">{ex}</button>
                ))}
              </div>
            </div>
          )}

          {s && (
            <div className="panel mt-4 flex flex-col gap-4 p-4 sm:p-5">
              <div className="seg grid-cols-2" role="radiogroup" aria-label="Tipo">
                {([['expense', 'Despesa', 'aria-checked:text-rose-700'], ['income', 'Receita', 'aria-checked:text-emerald-700']] as const).map(([v, l, c]) => (
                  <button key={v} type="button" role="radio" aria-checked={s.tipo === v}
                    onClick={() => setS(x => x && ({...x, tipo: v, categoria_id: null, parcelas: 1, cartao_id: v === 'income' ? null : x.cartao_id,
                      forma_pagamento: v === 'income' && ['credit_card', 'debit_card'].includes(x.forma_pagamento) ? 'pix' : x.forma_pagamento}))}
                    className={`seg-item h-10 text-[15px] font-bold ${c}`}>{l}</button>
                ))}
              </div>

              <label className="block">
                <span className="label">Descrição</span>
                <input className="field" value={s.descricao} onChange={e => set('descricao', e.target.value)}/>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block min-w-0">
                  <span className="label">{s.recorrente ? 'Valor por mês' : 'Valor'}</span>
                  <CampoDinheiro className={`text-right font-bold ${faltaValor ? pendente : ''}`} value={s.valor} onChange={v => set('valor', v)}/>
                </label>
                {!receita && !s.recorrente && (
                  <div className="min-w-0">
                    <span className="label" id="rotulo-parcelas">Parcelas</span>
                    <Stepper aria-labelledby="rotulo-parcelas" value={s.parcelas} min={1} max={120} sufixo="x" onChange={n => set('parcelas', n)}/>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <span className="label" id="rotulo-categoria">{receita ? 'Tipo de receita' : 'Categoria'}</span>
                  <Select aria-labelledby="rotulo-categoria" titulo={receita ? 'Tipo de receita' : 'Categoria'} pendente={faltaCategoria}
                    placeholder={receita ? 'Selecione' : 'Sem categoria'} value={s.categoria_id || ''} onChange={v => set('categoria_id', v || null)}
                    options={[...(receita ? [] : [['', 'Sem categoria'] as const]), ...categories.filter(c => c.type === s.tipo).map(c => [c.id, c.name] as const)]}/>
                </div>
                <div className="min-w-0">
                  <span className="label" id="rotulo-pessoa">{receita ? 'Quem recebe' : 'De quem é'}</span>
                  <Select aria-labelledby="rotulo-pessoa" titulo={receita ? 'Quem recebe' : 'De quem é'}
                    value={s.pessoa_id || ''} onChange={v => set('pessoa_id', v || null)}
                    options={[['', 'Eu'] as const, ...people.map(p => [p.id, p.name] as const)]}/>
                </div>
              </div>

              <div>
                <span className="label" id="rotulo-forma">{receita ? 'Recebido via' : 'Pago com'}</span>
                <div role="radiogroup" aria-labelledby="rotulo-forma" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-5 sm:flex-wrap sm:px-5">
                  {Object.entries(formas).map(([v, l]) => (
                    <button key={v} type="button" role="radio" aria-checked={s.forma_pagamento === v} onClick={() => set('forma_pagamento', v)}
                      className="h-10 shrink-0 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-600 hover:border-brand-500 aria-checked:border-brand-900 aria-checked:bg-brand-900 aria-checked:text-white">{l}</button>
                  ))}
                </div>
              </div>

              {s.forma_pagamento === 'credit_card' && !receita && (
                <div>
                  <span className="label" id="rotulo-cartao">Cartão</span>
                  {cards.length > 0 && (
                    <div role="radiogroup" aria-labelledby="rotulo-cartao" className={`grid grid-cols-2 gap-2 rounded-[14px] ${faltaCartao ? 'ring-[3px] ring-amber-100' : ''}`}>
                      {cards.map(c => (
                        <button key={c.id} type="button" role="radio" aria-checked={s.cartao_id === c.id} onClick={() => set('cartao_id', c.id)}
                          className={`flex min-h-[52px] min-w-0 flex-col justify-center gap-px rounded-xl border px-3 text-left hover:border-brand-500 aria-checked:border-brand-700 aria-checked:bg-brand-50 ${faltaCartao ? 'border-amber-500' : 'border-slate-200 bg-white'}`}>
                          <span className="truncate text-[15px] font-bold text-slate-900">{c.name}</span>
                          {c.closing_day ? <span className="text-xs text-slate-500">Fecha dia {c.closing_day}</span> : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-3 py-1">
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold text-slate-800">Repete todo mês</span>
                  <span className="text-xs text-slate-500">Assinatura ou conta fixa</span>
                </span>
                <input type="checkbox" role="switch" className="switch" checked={s.recorrente} onChange={e => set('recorrente', e.target.checked)}/>
              </label>

              {(faltaValor || faltaCartao || faltaCategoria) && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800" role="status">
                  <AlertCircle size={16} className="mt-px shrink-0 text-amber-600"/>
                  <span>
                    {faltaValor ? 'Informe o valor para lançar.'
                      : faltaCartao ? (cards.length ? 'Escolha o cartão para lançar.' : <>Cadastre um cartão em <Link href="/cadastros?kind=cards" className="font-semibold underline">Cartões</Link> ou escolha outra forma de pagamento.</>)
                      : 'Escolha o tipo de receita para lançar.'}
                  </span>
                </div>
              )}
              {Object.values(erros).map((m, i) => <p key={i} className="error-msg mt-0 text-sm"><AlertCircle size={14} className="shrink-0"/>{m}</p>)}

              {/* Abaixo de lg o botão fica fixo no rodapé, acima da BottomNav; no desktop fica no fim do quadro. */}
              <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-20 flex flex-col gap-1.5 border-t border-slate-200 bg-white px-4 pb-3 pt-2.5 lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0">
                <button type="submit" disabled={!podeLancar}
                  className="btn-primary h-[52px] sm:h-[52px] w-full rounded-[14px] text-base font-bold disabled:bg-slate-200 disabled:text-slate-400">
                  {enviando ? <Loader2 size={18} className="animate-spin"/> : <Send size={18}/>}
                  {enviando ? 'Lançando…' : `Lançar ${receita ? 'receita' : 'despesa'}${Number(s.valor) > 0 ? ` de ${money(Math.round(Number(s.valor) * 100))}` : ''}`}
                </button>
                <p className="text-center text-xs text-slate-500">
                  {s.recorrente
                    ? <>Repete todo mês a partir de {nomeMes(s.mes)}, até você encerrar em Assinaturas.</>
                    : !receita && Number(s.parcelas) > 1 && Number(s.valor) > 0
                      ? <>{s.parcelas}x de cerca de {money(Math.round(Number(s.valor) * 100 / s.parcelas))}, a partir de {nomeMes(s.mes)}.</>
                      : <>Entra em {nomeMes(s.mes)}{s.forma_pagamento === 'credit_card' && s.cartao_id ? ', na fatura do cartão' : ''}.</>}
                </p>
              </div>
            </div>
          )}
          {!s && erros.geral && <p className="error-msg mt-3 text-sm"><AlertCircle size={14} className="shrink-0"/>{erros.geral}</p>}
        </form>

        {feitos.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Lançados agora</p>
            <ul className="panel mt-2 divide-y divide-slate-100">
              {feitos.map((f, i) => (
                <li key={i} className="flex min-h-[52px] items-center justify-between gap-3 px-4 text-[15px]">
                  <span className="flex min-w-0 items-center gap-2.5"><CheckCircle2 size={18} className="shrink-0 text-emerald-700"/><span className="truncate text-slate-900">{f.descricao}</span></span>
                  <b className={`text-sm tabular-nums ${f.tipo === 'income' ? 'text-emerald-700' : 'text-slate-900'}`}>{f.tipo === 'income' ? '+ ' : ''}{money(f.valor)}</b>
                </li>
              ))}
            </ul>
            <Link href="/cadastros?kind=transactions" className="mt-2 inline-block text-sm font-semibold text-brand-700">Ver todos os lançamentos</Link>
          </div>
        )}

        {!texto && (
        <div className="mt-8 flex gap-3 rounded-2xl bg-brand-50 p-4 text-sm text-slate-600">
          <Smartphone size={20} className="mt-0.5 shrink-0 text-brand-700"/>
          <p>
            <b className="text-brand-900">Deixe na tela inicial do celular.</b> No iPhone, toque em Compartilhar e depois em "Adicionar à Tela de Início".
            No Android, abra o menu do navegador e toque em "Adicionar à tela inicial". O atalho abre direto aqui.
          </p>
        </div>
        )}
        {/* Espaço para o botão Lançar fixo não cobrir o fim da página no celular. */}
        {s && <div className="h-28 lg:hidden" aria-hidden="true"/>}
      </div>
    </Shell>
  );
}
