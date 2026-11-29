import React from 'react';
import {Link, router} from '@inertiajs/react';
import {Bar} from 'react-chartjs-2';
import {Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, Legend} from 'chart.js';
import {ChevronLeft, ChevronRight, TrendingDown, TrendingUp, Wallet, CalendarRange, ArrowUpRight} from 'lucide-react';
import {Shell, money, Empty} from '../Components/Shell';
import {ResumoMes} from '../Components/ResumoMes';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

type Mes = {expenses: number; incomes: number; recurring: number};
type Categoria = {name: string; months: number[]; total: number; previous: number};
type Grupo = {name: string; total: number};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const compacto = (c: number) => c === 0 ? '—' : (c / 100).toLocaleString('pt-BR', {maximumFractionDigits: 0});

function variacao(atual: number, antes: number) {
  if (!antes) return null;
  return Math.round((atual - antes) / antes * 100);
}

function Barras({titulo, grupos, vazio}: {titulo: string; grupos: Grupo[]; vazio: string}) {
  const total = grupos.reduce((t, g) => t + g.total, 0);
  return (
    <section className="panel p-5">
      <h2 className="font-semibold mb-4">{titulo}</h2>
      {!grupos.length ? <Empty>{vazio}</Empty> : (
        <ul className="space-y-3">
          {grupos.map(g => (
            <li key={g.name} className="text-sm">
              <div className="flex justify-between gap-3"><span className="truncate text-slate-600">{g.name}</span><b className="tabular-nums">{money(g.total)}</b></div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-brand-500" style={{width: `${total ? Math.max(2, g.total / total * 100) : 0}%`}}/></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Anual({ano, meses, categorias, receitas, pagamentos, pessoas, anteriorTotal}: {
  ano: number; meses: Mes[]; categorias: Categoria[]; receitas: Grupo[]; pagamentos: Grupo[]; pessoas: Grupo[]; anteriorTotal: number;
}) {
  const [mesAberto, setMesAberto] = React.useState<string | null>(null);
  const ir = (a: number) => router.get('/anual', {ano: a}, {preserveScroll: true});

  const despesas = meses.reduce((t, m) => t + m.expenses, 0);
  const receitasTotal = meses.reduce((t, m) => t + m.incomes, 0);
  const fixos = meses.reduce((t, m) => t + m.recurring, 0);
  const hoje = new Date();
  // Média só dos meses que já passaram (no ano atual) ou dos 12 (anos fechados).
  const mesesContados = ano === hoje.getFullYear() ? hoje.getMonth() + 1 : ano < hoje.getFullYear() ? 12 : 0;
  const media = mesesContados ? meses.slice(0, mesesContados).reduce((t, m) => t + m.expenses, 0) / mesesContados : 0;
  const maior = meses.reduce((idx, m, i) => (m.expenses > meses[idx].expenses ? i : idx), 0);
  const vsAnterior = variacao(despesas, anteriorTotal);
  const maxCelula = Math.max(1, ...categorias.flatMap(c => c.months));

  // Destaques: o que mais pesou, o que mais subiu em relação ao ano anterior e quanto é fixo.
  const subiu = categorias.filter(c => c.previous > 0 && c.total > c.previous).sort((a, b) => (b.total - b.previous) - (a.total - a.previous))[0];
  const destaques: React.ReactNode[] = [];
  const semCategoria = categorias.find(c => c.name === 'Sem categoria');
  const maiorCategoria = categorias.find(c => c.name !== 'Sem categoria');
  if (maiorCategoria) destaques.push(<><b>{maiorCategoria.name}</b> foi o maior gasto do ano: {money(maiorCategoria.total)} ({Math.round(maiorCategoria.total / despesas * 100)}% das despesas).</>);
  if (semCategoria && semCategoria.total / despesas >= 0.1) destaques.push(<>{money(semCategoria.total)} ({Math.round(semCategoria.total / despesas * 100)}%) estão <b>sem categoria</b>. Categorizar os lançamentos deixa este resumo mais preciso.</>);
  if (despesas) destaques.push(<>O mês mais pesado é <b>{MESES[maior]}</b>, com {money(meses[maior].expenses)}.</>);
  if (subiu) destaques.push(<><b>{subiu.name}</b> subiu {money(subiu.total - subiu.previous)} em relação a {ano - 1}.</>);
  if (fixos) destaques.push(<>Gastos fixos (todo mês) somam {money(fixos)} no ano, {Math.round(fixos / despesas * 100)}% das despesas. <Link href="/assinaturas" className="font-semibold text-brand-700">Ver assinaturas</Link></>);

  return (
    <Shell title="Visão anual" subtitle="Seu ano mês a mês e por categoria">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <button className="btn-plain px-3" onClick={() => ir(ano - 1)} aria-label="Ano anterior"><ChevronLeft size={18}/></button>
          <span className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold"><CalendarRange size={17} className="text-brand-700"/> {ano}</span>
          <button className="btn-plain px-3" onClick={() => ir(ano + 1)} aria-label="Próximo ano"><ChevronRight size={18}/></button>
        </div>
        <Link href="/" className="text-sm font-semibold text-brand-700 flex items-center gap-1">Ver o painel do mês <ArrowUpRight size={16}/></Link>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {[
          ['Despesas no ano', money(despesas), vsAnterior === null ? `Sem dados de ${ano - 1} para comparar` : `${vsAnterior > 0 ? '+' : ''}${vsAnterior}% em relação a ${ano - 1}`, TrendingDown, 'text-rose-600 bg-rose-50'],
          ['Receitas no ano', money(receitasTotal), receitas[0] ? `Maior: ${receitas[0].name}` : 'Nenhuma receita lançada', TrendingUp, 'text-emerald-600 bg-emerald-50'],
          ['Saldo do ano', money(receitasTotal - despesas), receitasTotal - despesas >= 0 ? 'Sobrou' : 'Faltou', Wallet, 'text-brand-700 bg-brand-50'],
          ['Média de gastos por mês', mesesContados ? money(Math.round(media)) : '—', mesesContados ? `Considerando ${mesesContados} ${mesesContados === 1 ? 'mês' : 'meses'}` : 'Ano ainda não começou', CalendarRange, 'text-slate-700 bg-slate-100'],
        ].map(([rotulo, valor, nota, Icone, cor]: any) => (
          <div key={rotulo} className="panel p-5 flex items-start justify-between gap-3">
            <div><p className="text-sm text-slate-500">{rotulo}</p><p className="mt-1 text-xl 2xl:text-2xl font-bold tabular-nums text-slate-900 whitespace-nowrap">{valor}</p><p className="mt-1 text-xs text-slate-400">{nota}</p></div>
            <span className={`p-3 rounded-xl ${cor}`}><Icone size={20}/></span>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mb-6">
        <section className="panel p-5 lg:col-span-2">
          <h2 className="font-semibold">Despesas e receitas por mês</h2>
          <p className="text-xs text-slate-400 mb-4">Clique em um mês para ver o resumo.</p>
          <div className="h-72">
            <Bar
              data={{labels: MESES, datasets: [
                {label: 'Despesas', data: meses.map(m => m.expenses / 100), backgroundColor: '#1e4fd8', borderRadius: 6},
                {label: 'Receitas', data: meses.map(m => m.incomes / 100), backgroundColor: '#5aa9ff', borderRadius: 6},
              ]}}
              options={{
                responsive: true, maintainAspectRatio: false,
                plugins: {legend: {position: 'bottom'}, tooltip: {callbacks: {label: (c: any) => `${c.dataset.label}: ${money(Math.round(c.raw * 100))}`}}},
                onClick: (_e: any, el: any[]) => { if (el.length) setMesAberto(`${ano}-${String(el[0].index + 1).padStart(2, '0')}`); },
                onHover: (e: any, el: any[]) => { const t = e?.native?.target; if (t) t.style.cursor = el.length ? 'pointer' : 'default'; },
              }}
            />
          </div>
        </section>
        <section className="panel p-5">
          <h2 className="font-semibold mb-4">Destaques de {ano}</h2>
          {destaques.length ? <ul className="space-y-3 text-sm text-slate-600">{destaques.map((d, i) => <li key={i} className="rounded-xl bg-slate-50 px-4 py-3">{d}</li>)}</ul>
            : <Empty>Ainda não há lançamentos neste ano.</Empty>}
        </section>
      </div>

      <section className="panel mb-6">
        <div className="px-5 pt-5 pb-3">
          <h2 className="font-semibold">Despesas por categoria, mês a mês</h2>
          <p className="text-xs text-slate-400">Valores em reais. Quanto mais forte a cor, maior o gasto.</p>
        </div>
        {!categorias.length ? <Empty>Nenhuma despesa em {ano}.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="sticky left-0 bg-slate-50 px-5 py-3 text-left font-semibold">Categoria</th>
                  {MESES.map(m => <th key={m} className="px-2 py-3 text-right font-semibold">{m}</th>)}
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">vs {ano - 1}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categorias.map(c => {
                  const v = variacao(c.total, c.previous);
                  return (
                    <tr key={c.name}>
                      <td className="sticky left-0 bg-white px-5 py-2.5 font-medium text-slate-800 whitespace-nowrap">{c.name}</td>
                      {c.months.map((val, i) => (
                        <td key={i} className="px-1 py-1.5 text-right tabular-nums">
                          <span className="block rounded-md px-1.5 py-1" style={val ? {backgroundColor: `rgba(30, 79, 216, ${0.06 + 0.5 * val / maxCelula})`, color: val / maxCelula > 0.6 ? '#fff' : undefined} : undefined}>{compacto(val)}</span>
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{money(c.total)}</td>
                      <td className={`px-4 py-2.5 text-right text-xs tabular-nums whitespace-nowrap ${v === null ? 'text-slate-400' : v > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{v === null ? 'novo' : `${v > 0 ? '+' : ''}${v}%`}</td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-semibold">
                  <td className="sticky left-0 bg-slate-50 px-5 py-2.5">Total</td>
                  {meses.map((m, i) => <td key={i} className="px-2 py-2.5 text-right tabular-nums">{compacto(m.expenses)}</td>)}
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{money(despesas)}</td>
                  <td className="px-4 py-2.5 text-right text-xs tabular-nums">{vsAnterior === null ? '' : `${vsAnterior > 0 ? '+' : ''}${vsAnterior}%`}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid md:grid-cols-3 gap-5">
        <Barras titulo="Por cartão e forma de pagamento" grupos={pagamentos} vazio="Nenhuma despesa no ano."/>
        <Barras titulo="Por pessoa" grupos={pessoas} vazio="Nenhuma despesa no ano."/>
        <Barras titulo="Receitas por tipo" grupos={receitas} vazio="Nenhuma receita no ano."/>
      </div>

      {mesAberto && <ResumoMes month={mesAberto} onClose={() => setMesAberto(null)}/>}
    </Shell>
  );
}
