import React from 'react';
import {CheckCircle2, AlertCircle, X} from 'lucide-react';

type Aviso = {id: number; tipo: 'sucesso' | 'erro'; texto: string};

/**
 * Avisos que aparecem no canto da tela e somem sozinhos (sucesso em 4 s, erro em 7 s).
 * Recebe o flash da página: cada visita do Inertia traz um objeto de props novo, então
 * a mesma mensagem repetida (ex.: marcar duas parcelas) aparece de novo.
 */
export function Toasts({flash, chave}: {flash: {success?: string | null; error?: string | null}; chave: unknown}) {
  const [avisos, setAvisos] = React.useState<Aviso[]>([]);
  const proximo = React.useRef(0);

  const fechar = (id: number) => setAvisos(a => a.filter(x => x.id !== id));

  React.useEffect(() => {
    const novos: Aviso[] = [];
    if (flash?.success) novos.push({id: ++proximo.current, tipo: 'sucesso', texto: flash.success});
    if (flash?.error) novos.push({id: ++proximo.current, tipo: 'erro', texto: flash.error});
    if (!novos.length) return;
    setAvisos(a => [...a, ...novos].slice(-3));
    const timers = novos.map(n => setTimeout(() => fechar(n.id), n.tipo === 'erro' ? 7000 : 4000));
    return () => timers.forEach(clearTimeout);
  }, [chave]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end lg:bottom-6" aria-live="polite">
      {avisos.map(a => (
        <div key={a.id} role={a.tipo === 'erro' ? 'alert' : 'status'}
          className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg animate-[aparecer_.2s_ease-out] ${a.tipo === 'erro' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-white text-slate-800'}`}>
          {a.tipo === 'erro' ? <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-600"/> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600"/>}
          <p className="flex-1">{a.texto}</p>
          <button type="button" onClick={() => fechar(a.id)} className="shrink-0 text-slate-400 hover:text-slate-600" aria-label="Fechar aviso"><X size={16}/></button>
        </div>
      ))}
    </div>
  );
}
