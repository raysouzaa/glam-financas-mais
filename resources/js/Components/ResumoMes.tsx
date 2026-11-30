import React from 'react';
import axios from 'axios';
import {router} from '@inertiajs/react';
import {AlertCircle, Loader2, X} from 'lucide-react';
import {money} from './Shell';

type Grupo = {name: string; total: number; qtd: number};
type Item = {id: number; description: string; type: 'expense' | 'income'; amount_cents: number; paid: boolean; paid_cents?: number; number: number; installments_count: number; recurring: boolean; categoria: string; pessoa: string; pagamento: string; mine: boolean};
type Resumo = {month: string; expenses: number; incomes: number; paid: number; recurring: number; byCategory: Grupo[]; byPayment: Grupo[]; items: Item[]};

const nomeDoMes = (m: string) => {
  const t = new Date(m + '-02T12:00:00').toLocaleDateString('pt-BR', {month: 'long', year: 'numeric'});
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function Barras({titulo, grupos, total}: {titulo: string; grupos: Grupo[]; total: number}) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-700 mb-2">{titulo}</h3>
      {!grupos.length ? <p className="text-sm text-slate-400">Nada neste mês.</p> : (
        <ul className="space-y-2">
          {grupos.map(g => (
            <li key={g.name} className="text-sm">
              <div className="flex justify-between gap-3"><span className="truncate text-slate-600">{g.name}</span><b className="tabular-nums text-slate-800">{money(g.total)}</b></div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-brand-500" style={{width: `${total ? Math.max(2, g.total / total * 100) : 0}%`}}/></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Modal com o resumo de um mês, aberto ao clicar numa barra da projeção do painel. */
export function ResumoMes({month, onClose}: {month: string; onClose: () => void}) {
  const [dados, setDados] = React.useState<Resumo | null>(null);
  const [erro, setErro] = React.useState(false);

  React.useEffect(() => {
    let vivo = true;
    setDados(null); setErro(false);
    axios.get('/painel/mes', {params: {month}}).then(r => vivo && setDados(r.data)).catch(() => vivo && setErro(true));
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => { vivo = false; window.removeEventListener('keydown', esc); };
  }, [month]);

  const despesas = dados?.items.filter(i => i.type === 'expense') ?? [];
  const receitas = dados?.items.filter(i => i.type === 'income') ?? [];

  return (
    <div className="modal-backdrop z-50" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal sm:max-w-3xl max-h-[92vh] flex flex-col" role="dialog" aria-modal="true" aria-label={`Resumo de ${nomeDoMes(month)}`}>
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-bold text-lg">{nomeDoMes(month)}</h2>
          <button onClick={onClose} aria-label="Fechar" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"><X/></button>
        </div>

        <div className="overflow-auto p-5">
          {erro && <p className="error-msg mt-0 text-sm"><AlertCircle size={14} className="shrink-0"/>Não consegui carregar o resumo deste mês. Tente de novo.</p>}
          {!dados && !erro && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin"/> Carregando…</p>}
          {dados && <>
            <div className="grid grid-cols-3 gap-3 mb-5">
              {[['Despesas', dados.expenses, 'text-rose-600'], ['Receitas', dados.incomes, 'text-emerald-700'], ['Resultado', dados.incomes - dados.expenses, 'text-slate-900']].map(([rotulo, v, cor]) => (
                <div key={rotulo as string} className="rounded-xl border border-slate-200 px-4 py-3">
                  <p className="text-xs text-slate-500">{rotulo}</p>
                  <p className={`mt-1 font-bold tabular-nums ${cor}`}>{money(v as number)}</p>
                </div>
              ))}
            </div>

            {dados.expenses > 0 && <div className="mb-5">
              <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-600">
                <span>Já pago: <b className="text-slate-800">{money(dados.paid)}</b> de {money(dados.expenses)}</span>
                {dados.recurring > 0 && <span>Gastos fixos: <b className="text-slate-800">{money(dados.recurring)}</b></span>}
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-emerald-500" style={{width: `${dados.paid / dados.expenses * 100}%`}}/></div>
            </div>}

            <div className="grid sm:grid-cols-2 gap-6 mb-6">
              <Barras titulo="Despesas por categoria" grupos={dados.byCategory} total={dados.expenses}/>
              <Barras titulo="Por cartão e forma de pagamento" grupos={dados.byPayment} total={dados.expenses}/>
            </div>

            {[['Despesas do mês', despesas], ['Receitas do mês', receitas]].map(([titulo, lista]) => (lista as Item[]).length > 0 && (
              <section key={titulo as string} className="mb-5">
                <h3 className="text-sm font-semibold text-slate-700 mb-2">{titulo as string}</h3>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {(lista as Item[]).map(i => (
                    <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">{i.description}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {i.recurring ? 'Todo mês' : i.installments_count > 1 ? `Parcela ${i.number}/${i.installments_count}` : 'À vista'} · {i.categoria} · {i.pagamento}{i.pessoa !== 'Eu' ? ` · ${i.pessoa}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`font-semibold tabular-nums ${i.type === 'income' ? 'text-emerald-700' : 'text-slate-900'}`}>{i.type === 'income' ? '+ ' : ''}{money(i.amount_cents)}</p>
                        <p className={`text-xs ${i.paid ? 'text-emerald-700' : 'text-slate-400'}`}>{!i.paid && (i.paid_cents ?? 0) > 0 ? `${i.type === 'income' ? 'Recebido' : 'Pago'} ${money(i.paid_cents ?? 0)}` : i.type === 'income' ? (i.paid ? 'Recebido' : 'A receber') : (i.paid ? 'Pago' : 'Em aberto')}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {!dados.items.length && <p className="text-sm text-slate-400">Nenhum lançamento neste mês.</p>}
          </>}
        </div>

        <div className="flex justify-end gap-2 border-t p-4">
          <button className="btn-plain" onClick={onClose}>Fechar</button>
          <button className="btn-primary" onClick={() => { onClose(); router.get('/', {month}); window.scrollTo({top: 0}); }}>Abrir o painel deste mês</button>
        </div>
      </div>
    </div>
  );
}
