import {Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, Legend} from 'chart.js';

// Registra antes de mexer nos padrões: as opções de legenda e tooltip só existem depois do registro.
ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

/**
 * Tema único dos gráficos (Chart.js), com as cores do design system.
 * Importar este arquivo já aplica os padrões; as páginas usam as constantes abaixo.
 */

export const COR = {
  marca: '#1e4fd8',       // brand-700: série única, mês selecionado
  marcaClara: '#5aa9ff',  // brand-500: os outros meses quando um está em destaque
  // Despesa x receita: rose-500 e emerald-600 passam no validador de daltonismo (ΔE 8,3) e têm 3:1 sobre o branco.
  // rose-600 com emerald-600 não passa (ΔE 5,8), por isso a despesa é o rose-500.
  despesa: '#f43f5e',
  receita: '#059669',
  outras: '#94a3b8',      // slate-400: fatia "Outras"
  texto: '#64748b',       // slate-500
  grade: '#f1f5f9',       // slate-100
  borda: '#e2e8f0',       // slate-200
};

/** Barras: 4px de raio só na ponta do dado, espessura máxima e 2px de respiro entre barras vizinhas. */
export const BARRA = {borderRadius: 4, borderSkipped: 'start' as const, maxBarThickness: 32, borderColor: '#ffffff', borderWidth: {left: 1, right: 1}};

ChartJS.defaults.font.family = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
ChartJS.defaults.font.size = 12;
ChartJS.defaults.color = COR.texto;
ChartJS.defaults.borderColor = COR.grade;
ChartJS.defaults.plugins.legend.labels.usePointStyle = true;
ChartJS.defaults.plugins.legend.labels.pointStyle = 'rectRounded';
ChartJS.defaults.plugins.legend.labels.boxWidth = 10;
ChartJS.defaults.plugins.legend.labels.boxHeight = 10;
ChartJS.defaults.plugins.legend.labels.padding = 16;
ChartJS.defaults.plugins.legend.labels.color = '#334155'; // slate-700: texto da legenda em cor de texto, não da série
ChartJS.defaults.plugins.tooltip.backgroundColor = '#0b1f3a'; // brand-900
ChartJS.defaults.plugins.tooltip.titleColor = '#ffffff';
ChartJS.defaults.plugins.tooltip.bodyColor = '#dce6fb';
ChartJS.defaults.plugins.tooltip.padding = 10;
ChartJS.defaults.plugins.tooltip.cornerRadius = 10;
ChartJS.defaults.plugins.tooltip.boxPadding = 4;
ChartJS.defaults.plugins.tooltip.usePointStyle = true;
// Tooltip aparece ao passar perto da barra (alvo maior que a marca), não só em cima dela.
ChartJS.defaults.interaction.mode = 'index';
ChartJS.defaults.interaction.intersect = false;

/** Eixos discretos: sem linha de grade vertical, grade horizontal clara, sem borda do eixo. */
export const EIXOS = {
  x: {grid: {display: false}, border: {display: false}},
  y: {grid: {color: COR.grade}, border: {display: false}, ticks: {maxTicksLimit: 5}},
};

/** As `max` maiores categorias e o resto somado em "Outras" (para o gráfico de barras por categoria). */
export function principais(itens: {name: string; total: number | string}[], max = 7) {
  const ordenados = [...itens].sort((a, b) => Number(b.total) - Number(a.total));
  const top = ordenados.slice(0, max);
  const resto = ordenados.slice(max).reduce((s, i) => s + Number(i.total), 0);
  const lista = resto > 0 ? [...top, {name: 'Outras', total: resto}] : top;
  const soma = lista.reduce((s, i) => s + Number(i.total), 0) || 1;
  return {
    labels: lista.map(i => i.name),
    valores: lista.map(i => Number(i.total) / 100),
    percentuais: lista.map(i => Math.round(Number(i.total) / soma * 100)),
  };
}
