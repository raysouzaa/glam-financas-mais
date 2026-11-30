import React from 'react';
import {Minus, Plus} from 'lucide-react';

/**
 * Campo de número com passo (− 3x +), no lugar do `<input type="number">` (que não tem mais as
 * setinhas). Usado no número de parcelas. Aceita digitar; o valor é limitado a [min, max] ao sair
 * do campo. Teclado: ↑ ↓ somam e tiram 1, Home/End vão ao mínimo/máximo.
 */
export function Stepper({value, onChange, min = 1, max = 999, sufixo = '', vazio, invalido = false, disabled = false, className = '', id, name, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby}: {
  value: number | string | null | undefined;
  /** Com `vazio`, o campo pode ficar sem valor e devolve null. */
  onChange: (n: number | null) => void;
  min?: number;
  max?: number;
  /** Texto colado ao número, como o "x" de "3x". */
  sufixo?: string;
  /** Texto do campo sem valor (ex.: "Não informado"); sem ele, vazio vira o mínimo. */
  vazio?: string;
  invalido?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  const limitar = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  const semValor = value === '' || value === null || value === undefined || !Number.isFinite(Number(value));
  const numero = semValor ? min : limitar(Number(value));
  const vazioAgora = vazio !== undefined && semValor;
  // Texto enquanto a pessoa digita (pode ficar vazio por um instante).
  const [texto, setTexto] = React.useState<string | null>(null);

  const mudar = (n: number) => { setTexto(null); const v = limitar(n); if (semValor || v !== Number(value)) onChange(v); };
  const confirmar = () => {
    if (texto === null) return;
    if (texto === '' && vazio !== undefined) { setTexto(null); if (!semValor) onChange(null); return; }
    mudar(texto === '' ? numero : Number(texto));
  };

  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); mudar(vazioAgora ? min : numero + 1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); mudar(vazioAgora ? min : numero - 1); }
    else if (e.key === 'Home') { e.preventDefault(); mudar(min); }
    else if (e.key === 'End') { e.preventDefault(); mudar(max); }
    else if (e.key === 'Enter') confirmar();
  };

  const passo = 'field-step disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-slate-50 sm:w-11 w-12';

  return (
    <div className={`field-group ${invalido ? 'field-error' : ''} ${disabled ? 'bg-slate-100' : ''} ${className}`}>
      {name && <input type="hidden" name={name} value={numero}/>}
      <button type="button" className={passo} aria-label="Diminuir" tabIndex={-1} disabled={disabled || (numero <= min && !vazioAgora)} onClick={() => mudar(vazioAgora ? min : numero - 1)}><Minus size={18}/></button>
      <label className="flex min-w-0 flex-1 cursor-text items-center justify-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          role="spinbutton"
          autoComplete="off"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          aria-invalid={invalido || undefined}
          aria-valuenow={vazioAgora ? undefined : numero}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={vazioAgora ? vazio : `${numero}${sufixo}`}
          placeholder={vazio}
          value={texto ?? (vazioAgora ? '' : String(numero))}
          size={Math.max(1, (texto ?? (vazioAgora ? vazio! : String(numero))).length)}
          onChange={e => setTexto(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onBlur={confirmar}
          onKeyDown={tecla}
          className={`w-auto min-w-[1ch] bg-transparent placeholder:font-normal placeholder:text-slate-400 ${vazioAgora && texto === null ? 'text-center' : 'text-right'} text-base font-semibold tabular-nums text-slate-800 disabled:text-slate-400 sm:text-sm`}
        />
        {sufixo && !vazioAgora && <span className={`text-base font-semibold sm:text-sm ${disabled ? 'text-slate-400' : 'text-slate-800'}`}>{sufixo}</span>}
      </label>
      <button type="button" className={passo} aria-label="Aumentar" tabIndex={-1} disabled={disabled || numero >= max} onClick={() => mudar(vazioAgora ? min : numero + 1)}><Plus size={18}/></button>
    </div>
  );
}
