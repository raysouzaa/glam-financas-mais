import React from 'react';
import {Minus, Plus} from 'lucide-react';

/**
 * Campo de número com passo (− 3x +), no lugar do `<input type="number">` (que não tem mais as
 * setinhas). Usado no número de parcelas. Aceita digitar; o valor é limitado a [min, max] ao sair
 * do campo. Teclado: ↑ ↓ somam e tiram 1, Home/End vão ao mínimo/máximo.
 */
export function Stepper({value, onChange, min = 1, max = 999, sufixo = '', invalido = false, disabled = false, className = '', id, name, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby}: {
  value: number | string | null | undefined;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  /** Texto colado ao número, como o "x" de "3x". */
  sufixo?: string;
  invalido?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  const limitar = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  const numero = Number.isFinite(Number(value)) && value !== '' && value !== null && value !== undefined ? limitar(Number(value)) : min;
  // Texto enquanto a pessoa digita (pode ficar vazio por um instante).
  const [texto, setTexto] = React.useState<string | null>(null);

  const mudar = (n: number) => { setTexto(null); const v = limitar(n); if (v !== Number(value)) onChange(v); };
  const confirmar = () => { if (texto !== null) mudar(texto === '' ? numero : Number(texto)); };

  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); mudar(numero + 1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); mudar(numero - 1); }
    else if (e.key === 'Home') { e.preventDefault(); mudar(min); }
    else if (e.key === 'End') { e.preventDefault(); mudar(max); }
    else if (e.key === 'Enter') confirmar();
  };

  const passo = 'field-step disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-slate-50 sm:w-11 w-12';

  return (
    <div className={`field-group ${invalido ? 'field-error' : ''} ${disabled ? 'bg-slate-100' : ''} ${className}`}>
      {name && <input type="hidden" name={name} value={numero}/>}
      <button type="button" className={passo} aria-label="Diminuir" tabIndex={-1} disabled={disabled || numero <= min} onClick={() => mudar(numero - 1)}><Minus size={18}/></button>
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
          aria-valuenow={numero}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={`${numero}${sufixo}`}
          value={texto ?? String(numero)}
          size={Math.max(1, (texto ?? String(numero)).length)}
          onChange={e => setTexto(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onBlur={confirmar}
          onKeyDown={tecla}
          className="w-auto min-w-[1ch] bg-transparent text-right text-base font-semibold tabular-nums text-slate-800 disabled:text-slate-400 sm:text-sm"
        />
        {sufixo && <span className={`text-base font-semibold sm:text-sm ${disabled ? 'text-slate-400' : 'text-slate-800'}`}>{sufixo}</span>}
      </label>
      <button type="button" className={passo} aria-label="Aumentar" tabIndex={-1} disabled={disabled || numero >= max} onClick={() => mudar(numero + 1)}><Plus size={18}/></button>
    </div>
  );
}
