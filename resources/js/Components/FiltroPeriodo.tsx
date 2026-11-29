import React from 'react';
import {router} from '@inertiajs/react';
import {CalendarDays} from 'lucide-react';
import {SeletorMes} from './SeletorMes';
import {hoje} from './fatura';

type Periodo = {mes?: string; ano?: string; de?: string; ate?: string; periodo?: string; todos?: string};
type Modo = 'todos' | 'mes' | 'ano' | 'datas';

/**
 * Filtro de período da lista de lançamentos (?mes=, ?ano= ou ?de=&ate=; sem nada, o servidor usa o mês atual
 * e ?periodo=todos mostra tudo). O filtro roda no servidor
 * (FinanceController::filtroPeriodo); mês e ano seguem o mês do lançamento (no crédito, a fatura),
 * e "entre datas" segue a data da compra.
 */
export function FiltroPeriodo({periodo}: {periodo: Periodo}) {
  const modo: Modo = periodo.mes ? 'mes' : periodo.ano ? 'ano' : (periodo.de || periodo.ate) ? 'datas' : 'todos';
  const agora = hoje();
  const anoAtual = Number(agora.slice(0, 4));
  const anos = Array.from({length: 8}, (_, i) => String(anoAtual + 1 - i));

  const ir = (p: Periodo) => {
    const q = new URLSearchParams(window.location.search);
    ['mes', 'ano', 'de', 'ate', 'periodo', 'pagina'].forEach(k => q.delete(k));
    Object.entries(p).forEach(([k, v]) => v && q.set(k, v));
    router.get(window.location.pathname, Object.fromEntries(q), {preserveState: true, preserveScroll: true, replace: true});
  };

  const trocarModo = (m: Modo) => ir(
    m === 'mes' ? {mes: agora.slice(0, 7)}
      : m === 'ano' ? {ano: String(anoAtual)}
      : m === 'datas' ? {de: agora.slice(0, 8) + '01', ate: agora}
      : {periodo: 'todos'},
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm text-slate-500">
        <CalendarDays size={16}/>
        <select className="field w-auto py-2" aria-label="Período" value={modo} onChange={e => trocarModo(e.target.value as Modo)}>
          <option value="todos">Todos os períodos</option>
          <option value="mes">Um mês</option>
          <option value="ano">Um ano</option>
          <option value="datas">Entre datas</option>
        </select>
      </label>
      {modo === 'mes' && <SeletorMes aria-label="Mês" className="w-60" value={periodo.mes} onChange={m => ir({mes: m})}/>}
      {modo === 'ano' && (
        <select className="field w-28 py-2" aria-label="Ano" value={periodo.ano} onChange={e => ir({ano: e.target.value})}>
          {anos.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
      )}
      {modo === 'datas' && <>
        <input type="date" className="field w-auto py-2" aria-label="De" value={periodo.de || ''} onChange={e => ir({de: e.target.value, ate: periodo.ate})}/>
        <span className="text-sm text-slate-400">até</span>
        <input type="date" className="field w-auto py-2" aria-label="Até" value={periodo.ate || ''} onChange={e => ir({de: periodo.de, ate: e.target.value})}/>
      </>}
    </div>
  );
}
