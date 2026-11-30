import React from 'react';
import {router, useForm} from '@inertiajs/react';
import {AlertCircle, X} from 'lucide-react';
import {money} from './Shell';
import {CampoDinheiro} from './CampoDinheiro';
import {DatePicker} from './DatePicker';
import {confirmar} from './Confirmar';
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
  const desfazer = async () => {
    if (!(await confirmar(`Desfazer ${parcela.payments && parcela.payments.length > 1 ? `os ${parcela.payments.length} pagamentos` : 'o pagamento'} desta parcela? Ela volta a ficar em aberto.`, {titulo: receita ? 'Desfazer recebimentos' : 'Desfazer pagamentos', confirmar: 'Desfazer', perigo: true}))) return;
    router.patch(`/parcelas/${parcela.id}`, {paid: false}, {preserveScroll: true, preserveState: true, onSuccess: onClose});
  };

  const titulo = recorrente ? mesAno(parcela.due_month) : `Parcela ${parcela.number}/${totalParcelas} · ${mesAno(parcela.due_month)}`;

  return (
    <div className="modal-backdrop z-50" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal flex max-h-[92vh] flex-col" role="dialog" aria-modal="true" aria-label={`${receita ? 'Recebimentos' : 'Pagamentos'} de ${descricao}`}>
        <div className="flex items-start justify-between gap-3 border-b p-5">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{descricao}</h2>
            <p className="text-sm text-slate-500">{titulo}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"><X/></button>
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
                <label className="block"><span className="label">Valor</span>
                  <CampoDinheiro required value={f.data.valor} onChange={v => f.setData('valor', v)} invalido={!!f.errors.valor}/>
                  {f.errors.valor && <span className="error-msg"><AlertCircle size={14} className="shrink-0"/>{f.errors.valor}</span>}
                </label>
                <div className="block"><span className="label">Data</span>
                  <DatePicker aria-label="Data" titulo="Data" max={hoje()} invalido={!!f.errors.data} value={f.data.data} onChange={v => f.setData('data', v)}/>
                  {f.errors.data && <span className="error-msg"><AlertCircle size={14} className="shrink-0"/>{f.errors.data}</span>}
                </div>
              </div>
              <label className="block"><span className="label">Observação <span className="font-normal text-slate-400">(opcional)</span></span>
                <input className="field" maxLength={255} placeholder="Ex.: Pix da Maria" value={f.data.obs} onChange={e => f.setData('obs', e.target.value)}/>
              </label>
              <p className="hint">Se for menos que {money(falta)}, a parcela fica parcialmente {receita ? 'recebida' : 'paga'} e o restante continua em aberto.</p>
              <button type="submit" disabled={f.processing} className="btn-primary w-full">Registrar {Number(f.data.valor) * 100 >= falta ? '(quita a parcela)' : 'pagamento parcial'}</button>
            </form>
          ) : <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">Parcela {receita ? 'recebida' : 'paga'} por completo.</p>}
        </div>

        <div className="flex justify-between gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4">
          {pago > 0 ? <button type="button" className="btn-danger" onClick={desfazer}>Desfazer {receita ? 'recebimentos' : 'pagamentos'}</button> : <span/>}
          <button type="button" className="btn-plain" onClick={onClose}>Fechar</button>
        </div>
      </div>
    </div>
  );
}
