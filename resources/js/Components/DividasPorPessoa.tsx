import React from 'react';
import {router} from '@inertiajs/react';
import {ArrowDownLeft, ArrowUpRight, ChevronRight, Users} from 'lucide-react';
import {money} from './Shell';
import {nomeMes, hoje} from './fatura';
import {SeletorMes} from './SeletorMes';

type Item = {id: string; nome: string; aberto: number; mes: number; proximo: number; pago: number; lancamentos: number; ate: string | null};
export type Dividas = {quemMeDeve: Item[]; oQueDevo: Item[]; mes: string; proximo: string; filtro: string | null};

/** Abre a lista de lançamentos já filtrada por aquela pessoa (ou pela conta que lançou), em todos os períodos. */
// A lista filtra pelo mês de início do lançamento, então um parcelado antigo sumiria num mês filtrado: abre sempre todos.
function verLancamentos(filtro: {pessoa?: string; dono?: string}) {
  router.get(window.location.pathname, {kind: 'transactions', periodo: 'todos', ...filtro});
}

/** Troca o mês da aba (?mes=AAAA-MM, ou ?mes=todos; sem nada o servidor usa o mês atual), mantendo o resto da URL. */
function irMes(mes: string | null) {
  const q = new URLSearchParams(window.location.search);
  q.set('mes', mes || 'todos');
  router.get(window.location.pathname, Object.fromEntries(q), {preserveState: true, preserveScroll: true, replace: true});
}

function FiltroMes({filtro}: {filtro: string | null}) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <select className="field w-auto py-2" aria-label="Período" value={filtro ? 'mes' : 'todos'} onChange={e => irMes(e.target.value === 'mes' ? hoje().slice(0, 7) : null)}>
        <option value="todos">Todos os meses</option>
        <option value="mes">Um mês</option>
      </select>
      {filtro && <SeletorMes aria-label="Mês" className="w-60" value={filtro.slice(0, 7)} onChange={m => irMes(m)}/>}
    </div>
  );
}

function Cartao({item, lado, mes, proximo, filtro}: {item: Item; lado: 'recebo' | 'pago'; mes: string; proximo: string; filtro: string | null}) {
  const total = item.aberto + item.pago;
  const quitado = item.aberto === 0;
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${lado === 'recebo' ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'}`}>
            {item.nome.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{lado === 'recebo' ? item.nome : `Você deve a ${item.nome}`}</p>
            <p className="text-xs text-slate-500">{item.lancamentos} {item.lancamentos === 1 ? 'lançamento' : 'lançamentos'}</p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-lg font-bold tabular-nums ${quitado ? 'text-emerald-700' : lado === 'recebo' ? 'text-slate-900' : 'text-rose-600'}`}>{quitado ? 'Quitado' : money(item.aberto)}</p>
          {!quitado && <p className="text-xs text-slate-500">em aberto</p>}
        </div>
      </div>

      {!quitado && !filtro && (
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">{nomeMes(mes)}</dt><dd className="font-semibold tabular-nums text-slate-800">{money(item.mes)}</dd></div>
          <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">{nomeMes(proximo)}</dt><dd className="font-semibold tabular-nums text-slate-800">{money(item.proximo)}</dd></div>
        </dl>
      )}

      <div className="mt-4">
        <div className="flex justify-between text-xs text-slate-500">
          <span>Já pago: <b className="font-semibold text-slate-700">{money(item.pago)}</b> de {money(total)}</span>
          {item.ate && !quitado && !filtro && <span>até {nomeMes(item.ate)}</span>}
        </div>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-emerald-500" style={{width: `${total ? item.pago / total * 100 : 0}%`}}/></span>
      </div>

      <button type="button" onClick={() => verLancamentos(lado === 'recebo' ? {pessoa: item.id} : {dono: item.id})}
        className="mt-4 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-brand-50 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-100">
        Ver lançamentos<ChevronRight size={16}/>
      </button>
    </li>
  );
}

function Secao({titulo, descricao, icone, itens, lado, dividas}: {titulo: string; descricao: string; icone: React.ReactNode; itens: Item[]; lado: 'recebo' | 'pago'; dividas: Dividas}) {
  if (!itens.length) return null;
  const aberto = itens.reduce((t, i) => t + i.aberto, 0);
  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-center gap-2">
          {icone}
          <div><h2 className="font-bold text-slate-900">{titulo}</h2><p className="text-sm text-slate-500">{descricao}</p></div>
        </div>
        <p className="text-sm text-slate-500">Em aberto: <b className={`tabular-nums ${lado === 'recebo' ? 'text-slate-900' : 'text-rose-600'}`}>{money(aberto)}</b></p>
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {itens.map(i => <Cartao key={i.id} item={i} lado={lado} mes={dividas.mes} proximo={dividas.proximo} filtro={dividas.filtro}/>)}
      </ul>
    </section>
  );
}

/**
 * Aba "Por pessoa" dos lançamentos: quanto cada pessoa te deve (o que você lançou para ela)
 * e quanto você deve a quem lançou para você (vínculo por CPF). Só despesas, somando as parcelas.
 */
export function DividasPorPessoa({dividas}: {dividas: Dividas}) {
  if (!dividas.quemMeDeve.length && !dividas.oQueDevo.length) {
    if (dividas.filtro) return <><FiltroMes filtro={dividas.filtro}/><div className="panel px-6 py-10 text-center text-sm text-slate-500">Nenhuma dívida com outras pessoas em {nomeMes(dividas.filtro)}.</div></>;
    return (
      <div className="panel flex flex-col items-center px-6 py-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700"><Users size={22}/></span>
        <p className="mt-3 font-semibold text-slate-900">Nenhuma dívida com outras pessoas</p>
        <p className="mt-1 max-w-md text-sm text-slate-500">Ao lançar uma despesa, escolha em "De quem é a despesa" a pessoa que vai te pagar. Ela aparece aqui com o quanto falta e o quanto já foi pago.</p>
      </div>
    );
  }
  return <>
    <FiltroMes filtro={dividas.filtro}/>
    <Secao titulo="Quem te deve" descricao="Despesas que você lançou para outras pessoas" lado="recebo" itens={dividas.quemMeDeve} dividas={dividas}
      icone={<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><ArrowDownLeft size={18}/></span>}/>
    <Secao titulo="O que você deve" descricao="Despesas que outras pessoas lançaram para você" lado="pago" itens={dividas.oQueDevo} dividas={dividas}
      icone={<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ArrowUpRight size={18}/></span>}/>
  </>;
}
