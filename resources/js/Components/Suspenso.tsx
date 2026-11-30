import React from 'react';
import {createPortal} from 'react-dom';

/**
 * Peças comuns dos controles que abrem uma lista ou um calendário (Select e DatePicker):
 * no computador abrem um painel logo abaixo do campo; abaixo de `sm` (640px) abrem um
 * bottom sheet (`.sheet`) perto do polegar.
 */

const CELULAR = '(max-width: 639px)';

/** true abaixo de `sm`. Lido de novo quando a largura da tela muda. */
export function useTelaPequena() {
  const [pequena, setPequena] = React.useState(() => typeof window !== 'undefined' && window.matchMedia(CELULAR).matches);
  React.useEffect(() => {
    const mq = window.matchMedia(CELULAR);
    const mudou = () => setPequena(mq.matches);
    mudou();
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, []);
  return pequena;
}

/** Fecha ao clicar fora de `ref` e com Esc (mesma lógica do ContaMenu). */
export function useFecharFora(ref: React.RefObject<HTMLElement | null>, aberto: boolean, fechar: () => void) {
  React.useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fechar(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [aberto, fechar, ref]);
}

/**
 * Bottom sheet do celular. Vai para o <body> (portal) para não ser cortado por um modal com
 * rolagem; fecha com Esc, no fundo escuro e no botão do cabeçalho.
 */
export function Folha({titulo, onFechar, children, acao}: {
  titulo: React.ReactNode; onFechar: () => void; children: React.ReactNode; acao?: React.ReactNode;
}) {
  const fecharRef = React.useRef(onFechar);
  fecharRef.current = onFechar;
  React.useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fecharRef.current(); };
    document.addEventListener('keydown', esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = overflow; };
  }, []);

  return createPortal(<>
    <div className="sheet-backdrop" onClick={onFechar}/>
    <div className="sheet" role="dialog" aria-modal="true" aria-label={typeof titulo === 'string' ? titulo : undefined}>
      <span className="sheet-handle"/>
      <div className="mb-2 flex min-h-10 items-center justify-between gap-3">
        <span className="text-base font-bold text-slate-900">{titulo}</span>
        {acao ?? <button type="button" onClick={onFechar} className="h-10 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">Fechar</button>}
      </div>
      {children}
    </div>
  </>, document.body);
}
