import React from 'react';
import {Link, usePage} from '@inertiajs/react';
import {
  CalendarRange, CheckCircle2, ChevronDown, CreditCard, HeartHandshake, Lock, PieChart, ReceiptText, Smartphone, Users,
} from 'lucide-react';
import Logo from '../Components/Logo';
import {abrirPreferenciasCookies} from '../Components/AvisoCookies';

/**
 * Página de apresentação (/ para visitantes). Quem está logado vai direto para o painel.
 * Todo o "print" do painel é montado em código, com dados de exemplo.
 */

const reduzirMovimento = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Mostra o bloco quando ele entra na tela (uma vez). */
function useAparecer<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [visivel, setVisivel] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduzirMovimento()) { setVisivel(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisivel(true); io.disconnect(); } }, {rootMargin: '0px 0px -12% 0px'});
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, visivel] as const;
}

function Aparecer({children, className = '', atraso = 0}: {children: React.ReactNode; className?: string; atraso?: number}) {
  const [ref, visivel] = useAparecer<HTMLDivElement>();
  return (
    <div ref={ref} style={{transitionDelay: `${atraso}ms`}}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none ${visivel ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'} ${className}`}>
      {children}
    </div>
  );
}

/** Número que conta até o valor quando aparece. */
function Contador({valor, ativo}: {valor: number; ativo: boolean}) {
  const [v, setV] = React.useState(0);
  React.useEffect(() => {
    if (!ativo) return;
    if (reduzirMovimento()) { setV(valor); return; }
    let raf = 0; const inicio = performance.now();
    const passo = (t: number) => {
      const p = Math.min(1, (t - inicio) / 1400);
      setV(Math.round(valor * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [ativo, valor]);
  return <>{(v / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</>;
}

const avisos = [
  {icone: CheckCircle2, texto: 'Parcela 3 de 10 marcada como paga'},
  {icone: ReceiptText, texto: 'Mercado: R$ 412,90 lançado'},
  {icone: HeartHandshake, texto: 'Ana aceitou o compartilhamento'},
];

/** Painel de exemplo, animado, no topo da página. */
function PainelExemplo() {
  const [ref, ativo] = useAparecer<HTMLDivElement>();
  const [aviso, setAviso] = React.useState(0);
  React.useEffect(() => {
    if (reduzirMovimento()) return;
    const t = setInterval(() => setAviso(a => (a + 1) % avisos.length), 3200);
    return () => clearInterval(t);
  }, []);
  const categorias = [['Moradia', 72, 'bg-brand-700'], ['Mercado', 48, 'bg-brand-500'], ['Transporte', 31, 'bg-brand-700'], ['Lazer', 22, 'bg-brand-500']] as const;
  const meses = [58, 74, 66, 82, 70, 61];
  const Aviso = avisos[aviso].icone;

  return (
    <div ref={ref} className="relative">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-brand-500/20 blur-2xl" aria-hidden="true"/>
      <div className="relative rounded-3xl bg-white p-5 sm:p-6 shadow-2xl shadow-brand-900/40 text-slate-800">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400">Visão geral</p>
            <p className="text-sm font-bold text-slate-700">Novembro</p>
          </div>
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">Exemplo</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {[['Receitas', 742000, 'text-emerald-600'], ['Despesas', 494000, 'text-rose-600'], ['Saldo', 248000, 'text-brand-700']].map(([rotulo, valor, cor]) => (
            <div key={rotulo as string} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-400">{rotulo}</p>
              <p className={`mt-1 text-sm sm:text-base font-extrabold tabular-nums ${cor}`}><Contador valor={valor as number} ativo={ativo}/></p>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-xs font-semibold text-slate-400 mb-2">Gastos por categoria</p>
            <div className="space-y-2.5">
              {categorias.map(([nome, pct, cor], i) => (
                <div key={nome}>
                  <div className="flex justify-between text-xs"><span className="font-medium text-slate-600">{nome}</span><span className="text-slate-400">{pct}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${cor} transition-[width] duration-1000 ease-out motion-reduce:transition-none`}
                      style={{width: ativo ? `${pct}%` : '0%', transitionDelay: `${200 + i * 120}ms`}}/>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 mb-2">Próximos meses</p>
            <div className="flex h-[7.5rem] items-end gap-1.5 rounded-2xl bg-slate-50 p-3">
              {meses.map((h, i) => (
                <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-brand-700 to-brand-500 transition-[height] duration-1000 ease-out motion-reduce:transition-none"
                  style={{height: ativo ? `${h}%` : '6%', transitionDelay: `${400 + i * 90}ms`}}/>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-100 p-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700"><CreditCard size={18}/></span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">Notebook novo</p>
            <p className="text-xs text-slate-400">Cartão Nubank, parcela 3 de 10</p>
          </div>
          <span className="text-sm font-bold tabular-nums">R$ 389,90</span>
        </div>
      </div>

      <div key={aviso} role="status"
        className="absolute -bottom-5 left-4 sm:-left-8 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-xl shadow-brand-900/30 animate-[aviso_3.2s_ease-in-out] motion-reduce:animate-none">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Aviso size={16}/></span>
        {avisos[aviso].texto}
      </div>
    </div>
  );
}

const recursos = [
  {icone: CalendarRange, titulo: 'Tudo organizado por mês', texto: 'Receitas e despesas no mês em que pesam no bolso, com a projeção dos próximos meses.'},
  {icone: CreditCard, titulo: 'Cartões e parcelas sem susto', texto: 'Lance a compra parcelada uma vez e veja cada parcela cair no mês certo, dividida até o centavo.'},
  {icone: PieChart, titulo: 'Painel que mostra para onde vai', texto: 'Gastos por categoria e por pessoa, para decidir onde cortar sem planilha.'},
  {icone: Users, titulo: 'A casa inteira em um lugar', texto: 'Separe os gastos de cada pessoa da família e saiba quanto cada um deve.'},
  {icone: HeartHandshake, titulo: 'Compartilhe com quem divide as contas', texto: 'Quem você cadastra pelo CPF pode aceitar e acompanhar o que foi lançado para ela, só para leitura.'},
  {icone: Lock, titulo: 'Seus dados são só seus', texto: 'Cada conta vê apenas o próprio financeiro, com e-mail confirmado e senha forte.'},
];

const passos = [
  {titulo: 'Crie sua conta', texto: 'Leva um minuto. Confirme o e-mail e pronto.'},
  {titulo: 'Cadastre o básico', texto: 'Seus cartões, contas e as pessoas da casa. As categorias já vêm prontas.'},
  {titulo: 'Lance e acompanhe', texto: 'Registre os gastos e veja o painel do mês se montar sozinho.'},
];

const duvidas = [
  {p: 'O GlamFinanças é grátis?', r: 'Sim. Você cria a conta e usa todas as funções sem pagar nada.'},
  {p: 'Outras pessoas conseguem ver os meus lançamentos?', r: 'Não. Cada conta enxerga só o próprio financeiro. A única exceção é quando você cadastra uma pessoa pelo CPF e ela aceita o compartilhamento: aí ela vê, sem poder editar, só o que foi lançado para ela.'},
  {p: 'Preciso instalar alguma coisa?', r: 'Não. O GlamFinanças funciona no navegador, no computador e no celular.'},
  {p: 'Consigo registrar compras parceladas?', r: 'Sim. Informe o valor total e o número de parcelas: o sistema distribui as parcelas nos meses seguintes e você marca cada uma como paga.'},
];

export default function Inicio() {
  const props = usePage().props as any;
  const podeCriar = !!props.registrationEnabled;
  const [aberta, setAberta] = React.useState<number | null>(0);

  const BotaoCriar = ({className = ''}: {className?: string}) => podeCriar
    ? <Link href="/criar-conta" className={`rounded-xl bg-brand-700 px-6 py-3.5 font-semibold text-white shadow-lg shadow-brand-700/30 hover:bg-brand-900 transition-colors ${className}`}>Criar conta grátis</Link>
    : <Link href="/login" className={`rounded-xl bg-brand-700 px-6 py-3.5 font-semibold text-white shadow-lg shadow-brand-700/30 hover:bg-brand-900 transition-colors ${className}`}>Acessar o sistema</Link>;

  return (
    <div className="bg-white text-slate-800">
      <style>{`@keyframes aviso{0%{opacity:0;transform:translateY(10px)}12%,85%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}
      @keyframes subir{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}`}</style>

      {/* Topo */}
      <header className="absolute inset-x-0 top-0 z-20">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8" aria-label="Principal">
          <Link href="/" aria-label="GlamFinanças, início" className="rounded-xl bg-white/95 px-3 py-2"><Logo className="h-7 w-auto"/></Link>
          <div className="flex items-center gap-1 sm:gap-2 text-sm font-semibold">
            <a href="#recursos" className="hidden md:block rounded-lg px-3 py-2 text-white/80 hover:text-white">Recursos</a>
            <a href="#como-funciona" className="hidden md:block rounded-lg px-3 py-2 text-white/80 hover:text-white">Como funciona</a>
            <a href="#duvidas" className="hidden md:block rounded-lg px-3 py-2 text-white/80 hover:text-white">Dúvidas</a>
            <Link href="/login" className="rounded-xl px-4 py-2.5 text-white hover:bg-white/10">Entrar</Link>
            {podeCriar && <Link href="/criar-conta" className="hidden sm:block rounded-xl bg-white px-4 py-2.5 text-brand-900 hover:bg-brand-50">Criar conta grátis</Link>}
          </div>
        </nav>
      </header>

      {/* Abertura */}
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div aria-hidden="true" className="absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-brand-700/60 blur-3xl"/>
        <div aria-hidden="true" className="absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl"/>
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 pt-32 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-32 lg:pt-40">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-brand-100 motion-safe:animate-[subir_.7s_ease-out_both]">
              <Smartphone size={15}/> Funciona no computador e no celular
            </p>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl motion-safe:animate-[subir_.8s_.1s_ease-out_both]">
              Suas finanças pessoais e da família em um só lugar
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-brand-100 motion-safe:animate-[subir_.8s_.2s_ease-out_both]">
              Organize receitas, despesas, cartões e parcelas, veja para onde o dinheiro vai todo mês e divida as contas da casa sem planilha.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3 motion-safe:animate-[subir_.8s_.3s_ease-out_both]">
              <BotaoCriar/>
              <Link href="/login" className="rounded-xl border border-white/25 px-6 py-3.5 font-semibold text-white hover:bg-white/10 transition-colors">Já tenho conta</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-brand-100 motion-safe:animate-[subir_.8s_.4s_ease-out_both]">
              {['Grátis', 'Sem instalar nada', 'Dados só seus'].map(t => (
                <li key={t} className="flex items-center gap-2"><CheckCircle2 size={16} className="text-brand-500"/>{t}</li>
              ))}
            </ul>
          </div>
          <div className="motion-safe:animate-[subir_1s_.35s_ease-out_both]">
            <PainelExemplo/>
          </div>
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="scroll-mt-6 px-5 py-24 sm:px-8 lg:py-32">
        <div className="mx-auto max-w-6xl">
          <Aparecer className="max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl">Tudo o que você precisa para sair do aperto e planejar</h2>
            <p className="mt-4 text-lg text-slate-500">Feito para a rotina de verdade: compra parcelada, cartão de cada um e conta dividida.</p>
          </Aparecer>
          <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {recursos.map(({icone: Icone, titulo, texto}, i) => (
              <Aparecer key={titulo} atraso={(i % 3) * 110}>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Icone size={22}/></span>
                <h3 className="mt-5 text-lg font-bold text-brand-900">{titulo}</h3>
                <p className="mt-2 leading-relaxed text-slate-500">{texto}</p>
              </Aparecer>
            ))}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-6 bg-slate-50 px-5 py-24 sm:px-8 lg:py-32">
        <div className="mx-auto max-w-6xl">
          <Aparecer className="max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl">Comece em três passos</h2>
          </Aparecer>
          <ol className="mt-14 grid gap-6 md:grid-cols-3">
            {passos.map((p, i) => (
              <Aparecer key={p.titulo} atraso={i * 140}>
                <li className="h-full list-none rounded-3xl border border-slate-200 bg-white p-7">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-700 font-extrabold text-white">{i + 1}</span>
                  <h3 className="mt-5 text-xl font-bold text-brand-900">{p.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-slate-500">{p.texto}</p>
                </li>
              </Aparecer>
            ))}
          </ol>
        </div>
      </section>

      {/* Família */}
      <section className="px-5 py-24 sm:px-8 lg:py-32">
        <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">
          <Aparecer>
            <h2 className="text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl">Dividiu a compra? Todo mundo fica sabendo.</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-500">
              Cadastre a pessoa com o CPF dela. Se ela também usa o GlamFinanças, recebe um pedido de compartilhamento e, ao aceitar,
              passa a ver o que você lançou para ela, sem poder alterar nada. Chega de print de fatura no grupo da família.
            </p>
          </Aparecer>
          <Aparecer atraso={150}>
            <div className="rounded-3xl bg-brand-50 p-6 sm:p-8">
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-400">Pedido de compartilhamento</p>
                <p className="mt-2 font-semibold text-slate-800">Ray quer compartilhar os lançamentos feitos para você.</p>
                <div className="mt-4 flex gap-2">
                  <span className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Aceitar</span>
                  <span className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600">Agora não</span>
                </div>
              </div>
              <div className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-400">Lançado para você</p>
                {[['Passagem de avião', '3 de 6', 'R$ 210,00'], ['Mercado do mês', 'à vista', 'R$ 186,40']].map(([d, p, v]) => (
                  <div key={d} className="mt-3 flex items-center justify-between text-sm">
                    <span><b className="font-semibold text-slate-700">{d}</b> <span className="text-slate-400">· {p}</span></span>
                    <span className="font-bold tabular-nums">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </Aparecer>
        </div>
      </section>

      {/* Dúvidas */}
      <section id="duvidas" className="scroll-mt-6 bg-slate-50 px-5 py-24 sm:px-8 lg:py-32">
        <div className="mx-auto max-w-3xl">
          <Aparecer><h2 className="text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl">Dúvidas frequentes</h2></Aparecer>
          <div className="mt-10 divide-y divide-slate-200 rounded-3xl border border-slate-200 bg-white">
            {duvidas.map((d, i) => (
              <div key={d.p}>
                <button type="button" aria-expanded={aberta === i} onClick={() => setAberta(aberta === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-brand-900">
                  {d.p}
                  <ChevronDown size={20} className={`shrink-0 text-slate-400 transition-transform ${aberta === i ? 'rotate-180' : ''}`}/>
                </button>
                <div className={`grid transition-all duration-300 motion-reduce:transition-none ${aberta === i ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                  <p className="overflow-hidden px-6 text-slate-500 leading-relaxed"><span className="block pb-5">{d.r}</span></p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="relative overflow-hidden bg-brand-900 px-5 py-24 text-white sm:px-8">
        <div aria-hidden="true" className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-700/60 blur-3xl"/>
        <Aparecer className="relative mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Comece hoje a colocar as contas em ordem</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-brand-100">Crie sua conta grátis e veja o seu primeiro mês organizado em poucos minutos.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <BotaoCriar/>
            <Link href="/login" className="rounded-xl border border-white/25 px-6 py-3.5 font-semibold hover:bg-white/10 transition-colors">Entrar</Link>
          </div>
        </Aparecer>
      </section>

      <footer className="px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-slate-500 sm:flex-row">
          <Logo className="h-7 w-auto"/>
          <nav className="flex flex-wrap justify-center gap-x-5 gap-y-1" aria-label="Documentos">
            <Link href="/termos" className="hover:text-brand-700">Termos de Uso</Link>
            <Link href="/privacidade" className="hover:text-brand-700">Privacidade e LGPD</Link>
            <button type="button" onClick={abrirPreferenciasCookies} className="hover:text-brand-700">Preferências de cookies</button>
          </nav>
          <p>
            Desenvolvido por{' '}
            <a href="https://meu-portfolio.vyrasolutions.com.br" target="_blank" rel="noopener" className="font-semibold text-brand-700 hover:text-brand-900">Raiany Souza</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
