import React from 'react';
import {router, useForm} from '@inertiajs/react';
import {X} from 'lucide-react';
import {money} from './Shell';
import {CampoDinheiro} from './CampoDinheiro';
import {hoje} from './fatura';

type Pagamento = {id: string; amount_cents: number; paid_on: string; notes?: string | null};
export type ParcelaPagamento = {
  id: number; number: number; due_month: string; amount_cents: number; paid: boolean; paid_cents?: number; payments?: Pagamento[];
};

const mesAno = (v?: string) => {
  if (!v) return '';
  const [a, m] = v.slice(0, 7).split('-');
  return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(m) - 1] || m}/${a}`;
};
const dataBr = (d: string) => d.slice(0, 10).split('-').reverse().join('/');

/**
 * Pagamentos de uma parcela: quanto já foi pago, histórico e registro de um pagamento parcial
 * (POST /parcelas/{id}/pagamentos). "Desfazer pagamentos" estorna todos (PATCH paid=false).
 * Receita usa "recebido" no lugar de "pago".
 */
export function ModalPagamento({parcela, descricao, receita, recorrente, totalParcelas, onClose}: {
  parcela: ParcelaPagamento; descricao: string; receita: boolean; recorrente: boolean; totalParcelas: number; onClose: () => void;
}) {
  const pago = parcela.paid_cents ?? (parcela.paid ? parcela.amount_cents : 0);
  const falta = Math.max(0, parcela.amount_cents - pago);
  const f = useForm({valor: (falta / 100).toFixed(2), data: hoje(), obs: ''});
  const verbo = receita ? 'recebido' : 'pago';

  React.useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const registrar = (e: React.FormEvent) => {
    e.preventDefault();
    f.post(`/parcelas/${parcela.id}/pagamentos`, {preserveScroll: true, preserveState: true, onSuccess: onClose});
  };
  const desfazer = () => {
    if (!window.confirm(`Desfazer ${parcela.payments && parcela.payments.length > 1 ? `os ${parcela.payments.length} pagamentos` : 'o pagamento'} desta parcela? Ela volta a ficar em aberto.`)) return;
    router.patch(`/parcelas/${parcela.id}`, {paid: false}, {preserveScroll: true, preserveState: true, onSuccess: onClose});
  };

  const titulo = recorrente ? mesAno(parcela.due_month) : `Parcela ${parcela.number}/${totalParcelas} · ${mesAno(parcela.due_month)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="flex max-h-[92vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label={`${receita ? 'Recebimentos' : 'Pagamentos'} de ${descricao}`}>
        <div className="flex items-start justify-between gap-3 border-b p-5">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{descricao}</h2>
            <p className="text-sm text-slate-500">{titulo}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-slate-100"><X/></button>
        </div>

        <div className="overflow-auto p-5">
          <div className="grid grid-cols-3 gap-2">
            {[['Valor', parcela.amount_cents, 'text-slate-900'], [receita ? 'Recebido' : 'Pago', pago, 'text-emerald-700'], ['Falta', falta, falta ? 'text-rose-600' : 'text-slate-400']].map(([r, v, c]) => (
              <div key={r as string} className="rounded-xl border border-slate-200 px-3 py-2.5">
                <p className="text-xs text-slate-500">{r}</p>
                <p className={`font-bold tabular-nums ${c}`}>{money(v as number)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{width: `${parcela.amount_cents ? Math.min(100, pago / parcela.amount_cents * 100) : 0}%`}}/></div>

          {!!parcela.payments?.length && (
            <section className="mt-5">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">{receita ? 'Recebimentos' : 'Pagamentos'} registrados</h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                {parcela.payments.map(p => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="min-w-0"><span className="text-slate-700">{dataBr(p.paid_on)}</span>{p.notes && <span className="block truncate text-xs text-slate-400">{p.notes}</span>}</span>
                    <b className="tabular-nums text-slate-800">{money(p.amount_cents)}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {falta > 0 ? (
            <form onSubmit={registrar} className="mt-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-700">Registrar valor {verbo}</h3>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="mb-1 block font-semibold text-slate-600">Valor</span>
                  <CampoDinheiro required value={f.data.valor} onChange={v => f.setData('valor', v)} invalido={!!f.errors.valor}/>
                </label>
                <label className="block text-sm"><span className="mb-1 block font-semibold text-slate-600">Data</span>
                  <input type="date" className="field" max={hoje()} value={f.data.data} onChange={e => f.setData('data', e.target.value)}/>
                </label>
              </div>
              <label className="block text-sm"><span className="mb-1 block font-semibold text-slate-600">Observação <span className="font-normal text-slate-400">(opcional)</span></span>
                <input className="field" maxLength={255} placeholder="Ex.: Pix da Maria" value={f.data.obs} onChange={e => f.setData('obs', e.target.value)}/>
              </label>
              {Object.values(f.errors).map(m => <p key={m} className="text-xs text-red-600">{m}</p>)}
              <p className="text-xs text-slate-500">Se for menos que {money(falta)}, a parcela fica parcialmente {receita ? 'recebida' : 'paga'} e o restante continua em aberto.</p>
              <button type="submit" disabled={f.processing} className="btn-primary min-h-11 w-full">Registrar {Number(f.data.valor) * 100 >= falta ? '(quita a parcela)' : 'pagamento parcial'}</button>
            </form>
          ) : <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">Parcela {receita ? 'recebida' : 'paga'} por completo.</p>}
        </div>

        <div className="flex justify-between gap-2 border-t p-4">
          {pago > 0 ? <button type="button" className="min-h-11 rounded-xl px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50" onClick={desfazer}>Desfazer {receita ? 'recebimentos' : 'pagamentos'}</button> : <span/>}
          <button type="button" className="btn-plain" onClick={onClose}>Fechar</button>
        </div>
      </div>
    </div>
  );
}
