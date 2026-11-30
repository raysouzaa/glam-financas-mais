import React from 'react';
import axios from 'axios';
import {router} from '@inertiajs/react';
import {Bar} from 'react-chartjs-2';
import {AlertCircle, Loader2, X} from 'lucide-react';
import {money} from './Shell';
import {COR, BARRA, EIXOS} from './graficos';

type Item = {id: number; description: string; amount_cents: number; paid: boolean; paid_cents?: number; number: number; installments_count: number; recurring: boolean; categoria: string; pagamento: string; dono: string | null};
type Resumo = {nome: string; pessoa: string | null; month: string; total: number; paid: number; trend: {month: string; total: number}[]; items: Item[]};

const nomeDoMes = (m: string) => {
  const t = new Date(m + '-02T12:00:00').toLocaleDateString('pt-BR', {month: 'long', year: 'numeric'});
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const mesCurto = (m: string) => new Date(m + '-02T12:00:00').toLocaleDateString('pt-BR', {month: 'short', year: '2-digit'});

/**
 * Modal aberto ao clicar numa pessoa do quadro "Por pessoa" do painel: as despesas dela no mês
 * e a projeção dos próximos meses (clicar numa barra troca o mês do modal).
 */
export function ResumoPessoa({chave, month: mesInicial, onClose}: {chave: string; month: string; onClose: () => void}) {
  const [month, setMonth] = React.useState(mesInicial);
  const [dados, setDados] = React.useState<Resumo | null>(null);
  const [erro, setErro] = React.useState(false);

  React.useEffect(() => {
    let vivo = true;
    setErro(false);
    axios.get('/painel/pessoa', {params: {pessoa: chave, month}}).then(r => vivo && setDados(r.data)).catch(() => vivo && setErro(true));
    return () => { vivo = false; };
  }, [chave, month]);

  React.useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const carregando = !dados || dados.month !== month;
  const titulo = dados?.nome ?? '';

  return (
    <div className="modal-backdrop z-50" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal sm:max-w-3xl max-h-[92vh] flex flex-col" role="dialog" aria-modal="true" aria-label={`Despesas de ${titulo}`}>
        <div className="flex items-start justify-between gap-3 p-5 border-b">
          <div>
            <h2 className="font-bold text-lg">{titulo || 'Carregando…'}</h2>
            <p className="text-sm text-slate-500">Despesas de {nomeDoMes(month)}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-slate-100"><X/></button>
        </div>

        <div className="overflow-auto p-5">
          {erro && <p className="error-msg mt-0 text-sm"><AlertCircle size={14} className="shrink-0"/>Não consegui carregar as despesas desta pessoa. Tente de novo.</p>}
          {!dados && !erro && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin"/> Carregando…</p>}
          {dados && <>
            <section className="mb-6">
              <h3 className="text-sm font-semibold text-slate-700">Projeção das despesas</h3>
              <p className="text-xs text-slate-400 mb-3">Clique em um mês para ver as despesas dele.</p>
              <div className="h-48">
                <Bar
                  data={{labels: dados.trend.map(v => mesCurto(v.month)), datasets: [{label: 'Despesas', data: dados.trend.map(v => v.total / 100), backgroundColor: dados.trend.map(v => v.month === month ? COR.marca : COR.marcaClara), ...BARRA}]}}
                  options={{responsive: true, maintainAspectRatio: false, scales: {...EIXOS, y: {...EIXOS.y, ticks: {...EIXOS.y.ticks, callback: (v: any) => money(Number(v) * 100).replace(',00', '')}}}, plugins: {legend: {display: false}, tooltip: {callbacks: {label: (c: any) => `Despesas: ${money(Math.round(c.raw * 100))}`}}},
                    onClick: (_e: any, el: any[]) => { if (el.length) setMonth(dados.trend[el[0].index].month); },
                    onHover: (e: any, el: any[]) => { const t = e?.native?.target; if (t) t.style.cursor = el.length ? 'pointer' : 'default'; }}}/>
              </div>
            </section>

            <div className={carregando ? 'opacity-50 transition-opacity' : ''}>
              <div className="grid grid-cols-3 gap-3 mb-5">
                {[['Total do mês', dados.total, 'text-slate-900'], ['Já pago', dados.paid, 'text-emerald-700'], ['Em aberto', dados.total - dados.paid, 'text-rose-600']].map(([rotulo, v, cor]) => (
                  <div key={rotulo as string} className="rounded-xl border border-slate-200 px-3 py-3 sm:px-4">
                    <p className="text-xs text-slate-500">{rotulo}</p>
                    <p className={`mt-1 font-bold tabular-nums ${cor}`}>{money(v as number)}</p>
                  </div>
                ))}
              </div>

              {dados.items.length ? (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {dados.items.map(i => (
                    <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">{i.description}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {i.recurring ? 'Todo mês' : i.installments_count > 1 ? `Parcela ${i.number}/${i.installments_count}` : 'À vista'} · {i.categoria} · {i.pagamento}{i.dono ? ` · lançado por ${i.dono}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-semibold tabular-nums text-slate-900">{money(i.amount_cents)}</p>
                        <p className={`text-xs ${i.paid ? 'text-emerald-700' : 'text-slate-400'}`}>{i.paid ? 'Pago' : (i.paid_cents ?? 0) > 0 ? `Pago ${money(i.paid_cents ?? 0)}` : 'Em aberto'}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-400">Nenhuma despesa em {nomeDoMes(month)}.</p>}
            </div>
          </>}
        </div>

        <div className="flex justify-end gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4">
          <button className="btn-plain" onClick={onClose}>Fechar</button>
          {dados?.pessoa && <button className="btn-primary" onClick={() => { onClose(); router.get('/cadastros', {kind: 'transactions', periodo: 'todos', pessoa: dados.pessoa!}); }}>Ver todos os lançamentos</button>}
        </div>
      </div>
    </div>
  );
}
