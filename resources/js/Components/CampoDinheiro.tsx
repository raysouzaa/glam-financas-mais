import React from 'react';

const formatar = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});

/**
 * Campo de dinheiro com máscara de real ("R$ 1.234,56"), usado em todos os valores do sistema.
 * A pessoa digita só os números e eles entram pela direita, como em app de banco: 4-5-9-0 vira R$ 45,90.
 * Recebe e devolve o valor em reais como texto com ponto ("45.90"), o formato que os formulários já usam;
 * vazio vira "".
 */
export function CampoDinheiro({value, onChange, className = '', invalido = false, ...props}: {
  value: string | number | null | undefined; onChange: (reais: string) => void; className?: string; invalido?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const centavos = value === '' || value === null || value === undefined || Number.isNaN(Number(value))
    ? null
    : Math.round(Number(value) * 100);

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-invalid={invalido || undefined}
      className={`field tabular-nums ${className}`}
      placeholder={props.placeholder ?? 'R$ 0,00'}
      value={centavos === null ? '' : formatar(centavos)}
      onChange={e => {
        const digitos = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
        onChange(digitos ? (Number(digitos) / 100).toFixed(2) : '');
      }}
      // O cursor fica sempre no fim: os números entram pela direita.
      onFocus={e => { const el = e.currentTarget; requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length)); props.onFocus?.(e); }}
      onClick={e => { const el = e.currentTarget; el.setSelectionRange(el.value.length, el.value.length); props.onClick?.(e); }}
    />
  );
}
