import React from 'react';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/**
 * Escolha de mês e ano com duas listas, no lugar do <input type="month">: o Firefox e o Safari
 * no computador não têm esse campo e mostram uma caixa de texto, onde a data saía quebrada.
 * Recebe e devolve "AAAA-MM".
 */
export function SeletorMes({value, onChange, className = '', invalido = false, 'aria-label': rotulo = 'Mês'}: {
  value?: string; onChange: (mes: string) => void; className?: string; invalido?: boolean; 'aria-label'?: string;
}) {
  const hoje = new Date();
  const [ano, mes] = /^\d{4}-\d{2}/.test(value || '')
    ? [Number(value!.slice(0, 4)), Number(value!.slice(5, 7))]
    : [hoje.getFullYear(), hoje.getMonth() + 1];
  const inicio = Math.min(hoje.getFullYear() - 5, ano), fim = Math.max(hoje.getFullYear() + 10, ano);
  const anos = Array.from({length: fim - inicio + 1}, (_, i) => inicio + i);
  const mudar = (a: number, m: number) => onChange(`${a}-${String(m).padStart(2, '0')}`);
  const campo = 'field';

  return (
    <div className={`flex gap-2 ${className}`} role="group" aria-label={rotulo}>
      <select className={`${campo} flex-1 min-w-0`} aria-invalid={invalido || undefined} aria-label={`${rotulo}: mês`} value={mes} onChange={e => mudar(ano, Number(e.target.value))}>
        {MESES.map((nome, i) => <option key={nome} value={i + 1}>{nome}</option>)}
      </select>
      <select className={`${campo} w-24 shrink-0`} aria-invalid={invalido || undefined} aria-label={`${rotulo}: ano`} value={ano} onChange={e => mudar(Number(e.target.value), mes)}>
        {anos.map(a => <option key={a} value={a}>{a}</option>)}
      </select>
    </div>
  );
}
