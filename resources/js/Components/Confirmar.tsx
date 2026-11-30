import React from 'react';
import {AlertTriangle} from 'lucide-react';

/**
 * Confirmação no padrão do design system, no lugar do `confirm()` do navegador.
 * Uso: `if (!(await confirmar('Excluir X?', {confirmar: 'Excluir', perigo: true}))) return;`
 * O `<ConfirmarHost/>` fica montado uma vez em `app.tsx`.
 */
type Opcoes = {titulo?: string; confirmar?: string; cancelar?: string; perigo?: boolean};
type Pedido = Opcoes & {mensagem: string; responder: (ok: boolean) => void};

let abrir: ((p: Pedido) => void) | null = null;

export function confirmar(mensagem: string, opcoes: Opcoes = {}): Promise<boolean> {
  return new Promise(resolve => {
    // Sem o host montado (não deveria acontecer), cai no confirm do navegador para não perder a ação.
    if (!abrir) { resolve(window.confirm(mensagem)); return; }
    abrir({...opcoes, mensagem, responder: resolve});
  });
}

export function ConfirmarHost() {
  const [pedido, setPedido] = React.useState<Pedido | null>(null);
  const botaoCancelar = React.useRef<HTMLButtonElement>(null);
  const botaoConfirmar = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    abrir = p => setPedido(atual => { atual?.responder(false); return p; });
    return () => { abrir = null; };
  }, []);

  const responder = React.useCallback((ok: boolean) => {
    setPedido(p => { p?.responder(ok); return null; });
  }, []);

  React.useEffect(() => {
    if (!pedido) return;
    // Em ação destrutiva o foco começa em Cancelar, para Enter não apagar sem querer.
    requestAnimationFrame(() => (pedido.perigo ? botaoCancelar : botaoConfirmar).current?.focus());
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); responder(false); } };
    document.addEventListener('keydown', esc, true);
    return () => document.removeEventListener('keydown', esc, true);
  }, [pedido, responder]);

  if (!pedido) return null;
  return (
    <div className="modal-backdrop z-[70]" onMouseDown={e => e.target === e.currentTarget && responder(false)}>
      <div className="modal p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:pb-5" role="alertdialog" aria-modal="true" aria-labelledby="confirmar-titulo" aria-describedby="confirmar-texto">
        <div className="flex gap-3">
          {pedido.perigo && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600"><AlertTriangle size={20}/></span>}
          <div className="min-w-0">
            <h2 id="confirmar-titulo" className="text-base font-bold text-slate-900">{pedido.titulo ?? 'Confirmar'}</h2>
            <p id="confirmar-texto" className="mt-1 text-sm leading-relaxed text-slate-600">{pedido.mensagem}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={botaoCancelar} type="button" className="btn-plain" onClick={() => responder(false)}>{pedido.cancelar ?? 'Cancelar'}</button>
          <button ref={botaoConfirmar} type="button" className={pedido.perigo ? 'btn bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-300' : 'btn-primary'} onClick={() => responder(true)}>{pedido.confirmar ?? 'Confirmar'}</button>
        </div>
      </div>
    </div>
  );
}
