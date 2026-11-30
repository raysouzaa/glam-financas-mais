import React from 'react';
import {Select} from './Select';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/**
 * Escolha de mês e ano com duas listas (`<Select>`), no lugar do <input type="month">: o Firefox e o Safari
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

  return (
    <div className={`flex gap-2 ${className}`} role="group" aria-label={rotulo}>
      <Select className="min-w-0 flex-1" busca={false} invalido={invalido} aria-label={`${rotulo}: mês`} titulo={rotulo} value={String(mes)}
        onChange={v => mudar(ano, Number(v))} options={MESES.map((nome, i) => [String(i + 1), nome] as const)}/>
      <Select className="w-24 shrink-0" busca={false} invalido={invalido} aria-label={`${rotulo}: ano`} titulo={`${rotulo}: ano`} value={String(ano)}
        onChange={v => mudar(Number(v), mes)} options={anos.map(a => [String(a), String(a)] as const)}/>
    </div>
  );
}
