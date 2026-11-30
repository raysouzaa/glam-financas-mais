import React from 'react';
import {CalendarDays, ChevronLeft, ChevronRight} from 'lucide-react';
import {Folha, useFecharFora, useTelaPequena} from './Suspenso';
import {hoje} from './fatura';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEMANA_EXTENSO = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

const valida = (v?: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
/** "AAAA-MM-DD" → Date local (meio-dia, para não virar o dia com o fuso). */
const paraData = (v: string) => new Date(Number(v.slice(0, 4)), Number(v.slice(5, 7)) - 1, Number(v.slice(8, 10)), 12);
const paraTexto = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const somarDias = (v: string, n: number) => { const d = paraData(v); d.setDate(d.getDate() + n); return paraTexto(d); };
const somarMesesDia = (v: string, n: number) => {
  const d = paraData(v), dia = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return paraTexto(d);
};
/** "2026-11-30" → "30/11/2026" */
export const dataBR = (v?: string | null) => (valida(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : '');
const extenso = (v: string) => { const d = paraData(v); return `${SEMANA_EXTENSO[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };

/**
 * Campo de data igual em todos os navegadores (o `<input type="date">` muda de Chrome para
 * Firefox/Safari). Botão `.field` com o ícone de calendário; no computador abre um calendário
 * logo abaixo, no celular abre no bottom sheet. Atalhos Hoje e Ontem.
 * Teclado no calendário: setas mudam o dia, PageUp/PageDown o mês, Enter escolhe, Esc fecha.
 * Recebe e devolve "AAAA-MM-DD" ("" quando vazio).
 */
export function DatePicker({value, onChange, placeholder = 'dd/mm/aaaa', invalido = false, disabled = false, className = '', id, name, min, max, titulo = 'Escolha a data', 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby}: {
  value: string | null | undefined;
  onChange: (data: string) => void;
  placeholder?: string;
  invalido?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  min?: string;
  max?: string;
  /** Título do bottom sheet no celular. */
  titulo?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  const atual = valida(value) ? value : '';
  const [aberto, setAberto] = React.useState(false);
  const [foco, setFoco] = React.useState(atual || hoje());
  const pequena = useTelaPequena();
  const caixa = React.useRef<HTMLDivElement>(null);
  const botao = React.useRef<HTMLButtonElement>(null);
  const grade = React.useRef<HTMLDivElement>(null);

  const fechar = React.useCallback((voltarFoco = false) => {
    setAberto(false);
    if (voltarFoco) requestAnimationFrame(() => botao.current?.focus());
  }, []);
  const fecharFora = React.useCallback(() => fechar(), [fechar]);
  useFecharFora(caixa, aberto && !pequena, fecharFora);

  const fora = (v: string) => (!!min && v < min) || (!!max && v > max);
  const abrir = () => { if (disabled) return; setFoco(atual || hoje()); setAberto(true); };
  const escolher = (v: string) => { if (fora(v)) return; onChange(v); fechar(true); };

  // O dia em foco recebe o foco do teclado sempre que muda.
  React.useEffect(() => {
    if (aberto) requestAnimationFrame(() => grade.current?.querySelector<HTMLButtonElement>(`[data-dia="${foco}"]`)?.focus({preventScroll: true}));
  }, [aberto, foco]);

  const tecla = (e: React.KeyboardEvent) => {
    const mover: Record<string, () => string> = {
      ArrowLeft: () => somarDias(foco, -1), ArrowRight: () => somarDias(foco, 1),
      ArrowUp: () => somarDias(foco, -7), ArrowDown: () => somarDias(foco, 7),
      PageUp: () => somarMesesDia(foco, -1), PageDown: () => somarMesesDia(foco, 1),
    };
    if (mover[e.key]) { e.preventDefault(); setFoco(mover[e.key]()); }
    else if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).dataset.dia) { e.preventDefault(); escolher(foco); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); }
  };

  // Grade do mês do dia em foco: brancos até o dia da semana do dia 1, depois os dias.
  const ano = Number(foco.slice(0, 4)), mes = Number(foco.slice(5, 7)) - 1;
  const brancos = new Date(ano, mes, 1).getDay();
  const totalDias = new Date(ano, mes + 1, 0).getDate();
  const dias = Array.from({length: totalDias}, (_, i) => `${foco.slice(0, 8)}${String(i + 1).padStart(2, '0')}`);
  const diaHoje = hoje();
  const ontem = somarDias(diaHoje, -1);

  const calendario = (
    <div className="flex flex-col gap-2.5" onKeyDown={tecla}>
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" onClick={() => setFoco(somarMesesDia(foco, -1))} className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"><ChevronLeft size={16}/></button>
        <span className="text-sm font-bold text-slate-900" aria-live="polite">{MESES[mes]} {ano}</span>
        <button type="button" aria-label="Próximo mês" onClick={() => setFoco(somarMesesDia(foco, 1))} className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"><ChevronRight size={16}/></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-bold text-slate-400" aria-hidden="true">
        {SEMANA.map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div ref={grade} className="grid grid-cols-7 gap-0.5" role="group" aria-label={`${MESES[mes]} de ${ano}`}>
        {Array.from({length: brancos}, (_, i) => <span key={`b${i}`}/>)}
        {dias.map(d => {
          const marcado = d === atual, ehHoje = d === diaHoje, bloqueado = fora(d);
          return (
            <button
              key={d}
              type="button"
              data-dia={d}
              tabIndex={d === foco ? 0 : -1}
              disabled={bloqueado}
              aria-pressed={marcado}
              aria-current={ehHoje ? 'date' : undefined}
              aria-label={extenso(d)}
              onClick={() => escolher(d)}
              className={`${pequena ? 'h-11 text-sm' : 'h-[34px] text-[13px]'} rounded-[9px] border font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:text-slate-300 ${
                marcado ? 'border-brand-700 bg-brand-700 text-white' : ehHoje ? 'border-brand-500 text-brand-700 hover:bg-brand-50' : 'border-transparent text-slate-700 hover:bg-brand-50'
              }`}
            >
              {Number(d.slice(8, 10))}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2 border-t border-slate-100 pt-2.5">
        {[['Hoje', diaHoje], ['Ontem', ontem]].map(([rotulo, d]) => (
          <button key={rotulo} type="button" disabled={fora(d)} onClick={() => escolher(d)} className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:border-brand-500 hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-slate-300">{rotulo}</button>
        ))}
      </div>
    </div>
  );

  return (
    <div ref={caixa} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={atual}/>}
      <button
        ref={botao}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-invalid={invalido || undefined}
        aria-label={ariaLabel ? `${ariaLabel}${atual ? `: ${dataBR(atual)}` : ''}` : undefined}
        aria-labelledby={ariaLabelledby}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); abrir(); } }}
        className={`field flex items-center justify-between gap-2 text-left tabular-nums ${aberto && !pequena ? 'border-brand-700 ring-[3px] ring-brand-100' : ''}`}
      >
        <span className={atual ? '' : 'text-slate-400'}>{atual ? dataBR(atual) : placeholder}</span>
        <CalendarDays size={16} className={`shrink-0 ${disabled ? 'text-slate-300' : aberto ? 'text-brand-700' : 'text-slate-500'}`}/>
      </button>

      {aberto && !pequena && (
        <div role="dialog" aria-label={titulo} className="absolute left-0 top-full z-20 mt-1.5 w-[296px] rounded-[14px] border border-slate-200 bg-white p-3.5 shadow-xl">
          {calendario}
        </div>
      )}
      {aberto && pequena && <Folha titulo={titulo} onFechar={() => fechar(true)}>{calendario}</Folha>}
    </div>
  );
}
