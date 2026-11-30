import React from 'react';
import {router} from '@inertiajs/react';
import {CalendarDays} from 'lucide-react';
import {SeletorMes} from './SeletorMes';
import {Select} from './Select';
import {DatePicker} from './DatePicker';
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
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <CalendarDays size={16}/>
        <Select className="w-48" aria-label="Período" titulo="Período" value={modo} onChange={v => trocarModo(v as Modo)}
          options={[['todos', 'Todos os períodos'], ['mes', 'Um mês'], ['ano', 'Um ano'], ['datas', 'Entre datas']]}/>
      </div>
      {modo === 'mes' && <SeletorMes aria-label="Mês" className="w-60" value={periodo.mes} onChange={m => ir({mes: m})}/>}
      {modo === 'ano' && (
        <Select className="w-28" busca={false} aria-label="Ano" titulo="Ano" value={periodo.ano} onChange={v => ir({ano: v})}
          options={anos.map(a => [String(a), String(a)] as const)}/>
      )}
      {modo === 'datas' && <>
        <DatePicker className="w-40" aria-label="De" titulo="De" value={periodo.de} max={periodo.ate || undefined} onChange={v => ir({de: v, ate: periodo.ate})}/>
        <span className="text-sm text-slate-400">até</span>
        <DatePicker className="w-40" aria-label="Até" titulo="Até" value={periodo.ate} min={periodo.de || undefined} onChange={v => ir({de: periodo.de, ate: v})}/>
      </>}
    </div>
  );
}
