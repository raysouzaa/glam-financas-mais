import React from 'react';
import {Check, ChevronDown, Search} from 'lucide-react';
import {Folha, useFecharFora, useTelaPequena} from './Suspenso';

export type OpcaoSelect = readonly [valor: string, rotulo: string];

/** Tira acento e maiúsculas para a busca: "Saúde" casa com "saude". */
const simples = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Substitui o `<select className="field">`. No computador abre uma lista (`.listbox`) abaixo do
 * campo; no celular, um bottom sheet com opções de 52px. A partir de 8 opções aparece a busca.
 * Teclado: ↑ ↓ Home End movem, Enter escolhe, Esc fecha.
 * Com `name`, envia o valor num campo escondido (para formulários HTML comuns).
 */
export function Select({value, onChange, options, placeholder = 'Selecione', invalido = false, pendente = false, busca: comBuscaProp, disabled = false, className = '', id, name, required, titulo, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby}: {
  value: string | number | null | undefined;
  onChange: (valor: string) => void;
  options: readonly OpcaoSelect[];
  placeholder?: string;
  invalido?: boolean;
  /** Falta escolher (âmbar): não é erro, só pendência. */
  pendente?: boolean;
  /** Força mostrar (true) ou esconder (false) a busca; padrão: a partir de 8 opções. */
  busca?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  required?: boolean;
  /** Título do bottom sheet no celular (padrão: aria-label ou placeholder). */
  titulo?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  const atual = value === null || value === undefined ? '' : String(value);
  const [aberto, setAberto] = React.useState(false);
  const [busca, setBusca] = React.useState('');
  const [ativo, setAtivo] = React.useState(0);
  const pequena = useTelaPequena();
  const caixa = React.useRef<HTMLDivElement>(null);
  const botao = React.useRef<HTMLButtonElement>(null);
  const lista = React.useRef<HTMLDivElement>(null);
  const campoBusca = React.useRef<HTMLInputElement>(null);
  const base = React.useId();
  const listaId = `${base}-lista`;
  const comBusca = comBuscaProp ?? options.length >= 8;

  const filtradas = React.useMemo(() => {
    const termo = simples(busca.trim());
    return termo ? options.filter(([, rotulo]) => simples(rotulo).includes(termo)) : options;
  }, [options, busca]);
  const selecionada = options.find(([v]) => v === atual);

  const fechar = React.useCallback((voltarFoco = false) => {
    setAberto(false);
    setBusca('');
    if (voltarFoco) requestAnimationFrame(() => botao.current?.focus());
  }, []);
  const fecharFora = React.useCallback(() => fechar(), [fechar]);
  useFecharFora(caixa, aberto && !pequena, fecharFora);

  const abrir = () => {
    if (disabled) return;
    const i = options.findIndex(([v]) => v === atual);
    setAtivo(i < 0 ? 0 : i);
    setAberto(true);
  };
  const escolher = (v: string) => { onChange(v); fechar(true); };

  // Ao abrir, o foco vai para a busca (se houver) ou para a lista, para o teclado funcionar.
  React.useEffect(() => {
    if (!aberto) return;
    requestAnimationFrame(() => (comBusca && !pequena ? campoBusca.current : lista.current)?.focus({preventScroll: true}));
  }, [aberto, comBusca, pequena]);

  // Mantém a opção ativa visível.
  React.useEffect(() => {
    if (aberto) document.getElementById(`${base}-op-${ativo}`)?.scrollIntoView({block: 'nearest'});
  }, [aberto, ativo, base]);

  const teclaNoCampo = (e: React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); abrir(); }
  };
  const teclaNaLista = (e: React.KeyboardEvent) => {
    const ultimo = filtradas.length - 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo(a => Math.min(ultimo, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(a => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setAtivo(0); }
    else if (e.key === 'End') { e.preventDefault(); setAtivo(ultimo); }
    else if (e.key === 'Enter') { e.preventDefault(); const op = filtradas[ativo]; if (op) escolher(op[0]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); }
    else if (e.key === 'Tab') fechar();
  };

  const opcoes = (
    <div
      ref={lista}
      id={listaId}
      role="listbox"
      tabIndex={-1}
      aria-label={ariaLabel ?? titulo ?? placeholder}
      aria-activedescendant={filtradas.length ? `${base}-op-${ativo}` : undefined}
      onKeyDown={teclaNaLista}
      className="flex flex-col gap-0.5 outline-none"
    >
      {filtradas.map(([v, rotulo], i) => (
        <div
          key={v}
          id={`${base}-op-${i}`}
          role="option"
          aria-selected={v === atual}
          onMouseEnter={() => setAtivo(i)}
          onClick={() => escolher(v)}
          className={`option cursor-pointer ${i === ativo ? 'bg-brand-50' : ''}`}
        >
          <span className="truncate">{rotulo}</span>
          {v === atual && <Check size={pequena ? 20 : 16} strokeWidth={2.5} className="shrink-0 text-brand-700"/>}
        </div>
      ))}
      {filtradas.length === 0 && <p className="px-2.5 py-3 text-sm text-slate-400">Nada encontrado.</p>}
    </div>
  );

  const buscaCampo = comBusca && (
    <label className="mb-1.5 flex h-10 items-center gap-2 rounded-[10px] border border-slate-200 px-2.5 focus-within:border-brand-700">
      <Search size={16} className="shrink-0 text-slate-400"/>
      <input
        ref={campoBusca}
        value={busca}
        onChange={e => { setBusca(e.target.value); setAtivo(0); }}
        onKeyDown={teclaNaLista}
        placeholder="Buscar"
        aria-label="Buscar opção"
        aria-controls={listaId}
        aria-activedescendant={filtradas.length ? `${base}-op-${ativo}` : undefined}
        className="min-w-0 flex-1 bg-transparent text-base sm:text-sm"
      />
    </label>
  );

  return (
    <div ref={caixa} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={atual}/>}
      <button
        ref={botao}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? listaId : undefined}
        aria-invalid={invalido || undefined}
        aria-required={required || undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={teclaNoCampo}
        className={`field flex items-center justify-between gap-2 text-left ${aberto && !pequena ? 'border-brand-700 ring-[3px] ring-brand-100' : pendente && !invalido ? 'border-amber-500 ring-[3px] ring-amber-100' : ''}`}
      >
        <span className={`truncate ${selecionada ? '' : 'text-slate-400'}`}>{selecionada ? selecionada[1] : placeholder}</span>
        <ChevronDown size={16} className={`shrink-0 transition-transform ${disabled ? 'text-slate-300' : 'text-slate-500'} ${aberto ? 'rotate-180' : ''}`}/>
      </button>

      {/* preventDefault: dentro de um <label>, o clique na lista reabriria o campo. */}
      {aberto && !pequena && <div className="listbox" onClick={e => e.preventDefault()}>{buscaCampo}{opcoes}</div>}
      {aberto && pequena && (
        <Folha titulo={titulo ?? ariaLabel ?? placeholder} onFechar={() => fechar(true)}>
          {buscaCampo}
          {opcoes}
        </Folha>
      )}
    </div>
  );
}
