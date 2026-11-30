import React from 'react';
import {Link, router} from '@inertiajs/react';
import {Plus, Repeat, RotateCcw, Sparkles, StopCircle} from 'lucide-react';
import {Shell, money, Empty} from '../Components/Shell';
import {nomeMes} from '../Components/fatura';
import {confirmar} from '../Components/Confirmar';

type Recorrente = {
  id: string; description: string; type: 'expense' | 'income'; amount_cents: number; categoria: string; pagamento: string;
  pessoa: string | null; start_month: string; recurring_until: string | null; ativa: boolean; meses_pagos: number;
};
type Sugestao = {id: string; description: string; amount_cents: number; start_month: string};

function agrupar(lista: Recorrente[], chave: (r: Recorrente) => string) {
  const m = new Map<string, number>();
  lista.forEach(r => m.set(chave(r), (m.get(chave(r)) || 0) + r.amount_cents));
  return [...m.entries()].map(([name, total]) => ({name, total})).sort((a, b) => b.total - a.total);
}

function Barras({titulo, grupos, total}: {titulo: string; grupos: {name: string; total: number}[]; total: number}) {
  return (
    <section className="panel p-5">
      <h2 className="font-semibold mb-4">{titulo}</h2>
      {!grupos.length ? <p className="text-sm text-slate-400">Nada por aqui ainda.</p> : (
        <ul className="space-y-3">
          {grupos.map(g => (
            <li key={g.name} className="text-sm">
              <div className="flex justify-between gap-3"><span className="truncate text-slate-600">{g.name}</span><b className="tabular-nums">{money(g.total)}<span className="font-normal text-slate-400">/mês</span></b></div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-brand-500" style={{width: `${total ? Math.max(2, g.total / total * 100) : 0}%`}}/></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Assinaturas({recorrentes, sugestoes, mesAtual}: {recorrentes: Recorrente[]; sugestoes: Sugestao[]; mesAtual: string}) {
  const [enviando, setEnviando] = React.useState<string | null>(null);
  const opcoes = (id: string) => ({preserveScroll: true, preserveState: true, onStart: () => setEnviando(id), onFinish: () => setEnviando(null)});

  const ativas = recorrentes.filter(r => r.ativa);
  const gastos = ativas.filter(r => r.type === 'expense');
  const receitas = ativas.filter(r => r.type === 'income');
  const encerradas = recorrentes.filter(r => !r.ativa);
  const porMes = gastos.reduce((t, r) => t + r.amount_cents, 0);
  const receitaMes = receitas.reduce((t, r) => t + r.amount_cents, 0);

  const encerrar = async (r: Recorrente) => {
    if (await confirmar(`Encerrar ${r.description}? ${nomeMes(mesAtual)} ainda conta; a partir do mês que vem, para de lançar.`, {titulo: 'Encerrar', confirmar: 'Encerrar', perigo: true})) {
      router.post(`/assinaturas/${r.id}/encerrar`, {ultimo_mes: mesAtual.slice(0, 7)}, opcoes(r.id));
    }
  };

  const linha = (r: Recorrente) => (
    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <p className="font-semibold text-slate-900 break-words">{r.description}</p>
        <p className="text-xs text-slate-500 mt-0.5">
          {r.categoria} · {r.pagamento}{r.pessoa ? ` · ${r.pessoa}` : ''} · desde {nomeMes(r.start_month)}
          {r.recurring_until && (r.ativa ? ` · até ${nomeMes(r.recurring_until)}` : ` · encerrada em ${nomeMes(r.recurring_until)}`)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <p className={`font-bold tabular-nums ${r.type === 'income' ? 'text-emerald-700' : 'text-slate-900'}`}>{r.type === 'income' ? '+ ' : ''}{money(r.amount_cents)}<span className="text-xs font-normal text-slate-400">/mês</span></p>
        {r.ativa
          ? <button className="btn-plain text-sm flex items-center gap-1.5" disabled={enviando === r.id} onClick={() => encerrar(r)}><StopCircle size={15}/> Encerrar</button>
          : <button className="btn-plain text-sm flex items-center gap-1.5" disabled={enviando === r.id} onClick={() => router.post(`/assinaturas/${r.id}/reativar`, {}, opcoes(r.id))}><RotateCcw size={15}/> Reativar</button>}
      </div>
    </li>
  );

  return (
    <Shell title="Assinaturas e gastos fixos" subtitle="O que se repete todo mês, lançado sozinho">
      <div className="flex justify-end mb-5">
        <Link href="/cadastros?kind=transactions&novo=1&repeticao=mensal" className="btn-primary text-sm flex items-center gap-2"><Plus size={18}/> Novo gasto fixo</Link>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        {[['Gastos fixos por mês', money(porMes), `${gastos.length} ${gastos.length === 1 ? 'ativo' : 'ativos'}`],
          ['Em um ano', money(porMes * 12), 'Se nada mudar'],
          ['Receitas fixas por mês', money(receitaMes), receitaMes ? `Sobra ${money(receitaMes - porMes)} depois dos fixos` : 'Salário, aluguel recebido...']].map(([rotulo, valor, nota]) => (
          <div key={rotulo} className="panel p-5"><p className="text-sm text-slate-500">{rotulo}</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{valor}</p><p className="text-xs text-slate-400 mt-1">{nota}</p></div>
        ))}
      </div>

      {sugestoes.length > 0 && (
        <section className="panel p-5 mb-6 border-brand-100 bg-brand-50/40">
          <h2 className="font-semibold flex items-center gap-2"><Sparkles size={17} className="text-brand-700"/> Parecem assinaturas</h2>
          <p className="text-sm text-slate-500 mt-1 mb-3">Lançamentos recentes na categoria Assinaturas que você lança à mão. Marque para o app lançar sozinho todo mês.</p>
          <ul className="divide-y divide-brand-100">
            {sugestoes.map(s => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="text-sm"><b className="text-slate-800">{s.description}</b> <span className="text-slate-500">· {money(s.amount_cents)} em {nomeMes(s.start_month)}</span></span>
                <button className="btn-primary text-sm flex items-center gap-1.5" disabled={enviando === s.id} onClick={() => router.post(`/assinaturas/${s.id}/tornar-recorrente`, {}, opcoes(s.id))}><Repeat size={15}/> Repetir todo mês</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-5">
          <section className="panel">
            <h2 className="font-semibold px-5 pt-5">Gastos fixos</h2>
            {gastos.length ? <ul className="divide-y divide-slate-100 mt-2">{gastos.map(linha)}</ul>
              : <Empty>Nenhum gasto fixo ainda. Ao lançar, escolha <b>Repetição: Todo mês</b>, ou mande "netflix 55,90 todo mês" no lançamento rápido.</Empty>}
          </section>
          {receitas.length > 0 && <section className="panel"><h2 className="font-semibold px-5 pt-5">Receitas fixas</h2><ul className="divide-y divide-slate-100 mt-2">{receitas.map(linha)}</ul></section>}
          {encerradas.length > 0 && (
            <details className="panel">
              <summary className="cursor-pointer px-5 py-4 font-semibold text-slate-600">Encerradas ({encerradas.length})</summary>
              <ul className="divide-y divide-slate-100 border-t border-slate-100">{encerradas.map(linha)}</ul>
            </details>
          )}
        </div>
        <div className="lg:col-span-2 space-y-5">
          <Barras titulo="Por cartão e forma de pagamento" grupos={agrupar(gastos, r => r.pagamento)} total={porMes}/>
          <Barras titulo="Por categoria" grupos={agrupar(gastos, r => r.categoria)} total={porMes}/>
        </div>
      </div>
    </Shell>
  );
}
