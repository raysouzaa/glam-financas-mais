import React from 'react';
import {Toasts} from './Toast';
import {Link,router,usePage} from '@inertiajs/react';
import Logo from './Logo';
import {LayoutDashboard,ReceiptText,Users,Tags,CreditCard,ShieldCheck,LogOut,Landmark,Menu,FileSpreadsheet,UserRound,Zap,Repeat,CalendarRange,Plus,ChevronRight} from 'lucide-react';
import {Folha} from './Suspenso';
const links=[['/','Dashboard',LayoutDashboard],['/anual','Visão anual',CalendarRange],['/rapido','Lançar rápido',Zap],['/cadastros?kind=transactions','Lançamentos',ReceiptText],['/assinaturas','Assinaturas',Repeat],['/cadastros?kind=people','Pessoas',Users],['/cadastros?kind=categories','Categorias',Tags],['/cadastros?kind=accounts','Contas',Landmark],['/cadastros?kind=cards','Cartões',CreditCard]] as const;
// Cada conta tem o próprio financeiro; auditoria e importação da planilha são funções de sistema, só do admin.
const adminLinks=[['/auditoria','Auditoria',ShieldCheck],['/admin/importar-dividas','Importar dívidas',FileSpreadsheet]] as const;
/** Link do menu ativo para a URL atual (cadastros se distinguem pelo ?kind=). */
const ativo=(url:string,href:string)=>url===href||url.startsWith(href.split('?')[0])&&href!=='/'&&url.includes(href.split('kind=')[1]||'¤');
// Abaixo de lg: 4 destinos fixos + Lançar no centro; "Mais" abre um bottom sheet com o resto do menu.
const navFixos=['/','/cadastros?kind=transactions','/rapido','/cadastros?kind=cards'];
const maisLinks=[...links.filter(([href])=>!navFixos.includes(href)),['/perfil','Meu perfil',UserRound]] as const;
function BottomNav({url,admin,pendentes}:{url:string,admin:boolean,pendentes:number}){
 const [mais,setMais]=React.useState(false);
 const extras=admin?[...maisLinks,...adminLinks]:maisLinks;
 const atual=(href:string)=>(href==='/'?url==='/'||url.startsWith('/?'):ativo(url,href))?'page' as const:undefined;
 const item=(href:string,label:string,Icon:typeof LayoutDashboard)=><Link href={href} aria-current={atual(href)}><Icon size={22}/>{label}</Link>;
 return <>
  <nav className="bottom-nav" aria-label="Navegação principal">
   {item('/','Início',LayoutDashboard)}
   {item('/cadastros?kind=transactions','Lançamentos',ReceiptText)}
   <div className="flex justify-center"><Link href="/rapido" className="fab" aria-label="Lançar"><Plus size={24} strokeWidth={2.6}/></Link></div>
   {item('/cadastros?kind=cards','Cartões',CreditCard)}
   <button type="button" aria-haspopup="dialog" aria-expanded={mais} onClick={()=>setMais(true)} className={`relative flex h-[52px] flex-col items-center justify-center gap-1 text-[11px] font-bold ${extras.some(([h])=>ativo(url,h))?'text-brand-700':'text-slate-400'}`}><Menu size={22}/>Mais{pendentes>0&&<span className="absolute right-[calc(50%-16px)] top-1.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white"/>}</button>
  </nav>
  {mais&&<Folha titulo="Mais" onFechar={()=>setMais(false)}><nav className="flex flex-col gap-0.5 pb-1">{extras.map(([href,label,Icon])=><Link key={href} href={href} onClick={()=>setMais(false)} aria-current={ativo(url,href)?'page':undefined} className="option h-[52px] gap-3 text-base aria-[current=page]:bg-brand-50 aria-[current=page]:font-semibold aria-[current=page]:text-brand-700"><Icon size={20} className="shrink-0"/><span className="flex-1">{label}</span>{href==='/perfil'&&pendentes>0&&<span className="text-xs font-semibold rounded-full bg-amber-100 text-amber-800 px-2 py-0.5">{pendentes}</span>}<ChevronRight size={18} className="shrink-0 text-slate-300"/></Link>)}</nav></Folha>}
 </>;
}
/** Máscara de CPF enquanto digita: 12345678909 → 123.456.789-09 */
export const formatCpf=(v:string|null|undefined)=>{const d=String(v??'').replace(/\D/g,'').slice(0,11);return d.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/,'$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/,'.$1-$2')};
export const money=(c:number|string|null|undefined)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((Number(c)||0)/100);
/** Avatar do cabeçalho: abre um popup com os dados da conta e o atalho para Meu perfil. */
function ContaMenu({user,pendentes}:{user:any,pendentes:number}){
 const [aberto,setAberto]=React.useState(false);const ref=React.useRef<HTMLDivElement>(null);
 React.useEffect(()=>{if(!aberto)return;
  const fora=(e:MouseEvent)=>{if(ref.current&&!ref.current.contains(e.target as Node))setAberto(false)};
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setAberto(false)};
  document.addEventListener('mousedown',fora);document.addEventListener('keydown',esc);
  return ()=>{document.removeEventListener('mousedown',fora);document.removeEventListener('keydown',esc)};
 },[aberto]);
 return <div className="relative" ref={ref}>
  <button type="button" aria-haspopup="menu" aria-expanded={aberto} title="Minha conta" onClick={()=>setAberto(v=>!v)} className="relative flex h-9 w-9 rounded-full bg-brand-100 text-brand-700 font-bold items-center justify-center hover:ring-2 hover:ring-brand-500/40 focus-visible:ring-2 focus-visible:ring-brand-500">{(user?.name||'U')[0].toUpperCase()}{pendentes>0&&<span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-amber-500 ring-2 ring-white"/>}</button>
  {aberto&&<div role="menu" className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl z-20 overflow-hidden">
   <div className="px-4 py-3 border-b border-slate-100"><p className="text-xs text-slate-400">Conectado como</p><p className="font-semibold text-slate-800 truncate">{user?.name||'Usuário'}</p><p className="text-xs text-slate-500 truncate">{user?.email}</p></div>
   <Link role="menuitem" href="/perfil" onClick={()=>setAberto(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-700"><UserRound size={17}/><span className="flex-1">Meu perfil</span>{pendentes>0&&<span className="text-xs font-semibold rounded-full bg-amber-100 text-amber-800 px-2 py-0.5">{pendentes}</span>}</Link>
  </div>}
 </div>;
}
export function Shell({children,title,subtitle}:{children:React.ReactNode,title:string,subtitle?:string}){
const {props,url}=usePage<any>();const flash=props.flash||{};const pendentes:string[]=props.auth?.user?.vinculos_pendentes||[];
 return <div className="min-h-screen bg-slate-50 lg:flex"><aside className="hidden bg-white flex-col lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-slate-200">
  <div className="flex items-center justify-between px-6 py-7 shrink-0"><div className="text-2xl font-black text-brand-700 tracking-tight"><Logo className="h-9 w-auto mb-1"/><div className="text-[10px] font-medium uppercase tracking-[.22em] text-slate-400">Organize seu dinheiro</div></div></div>
  <nav className="px-3 pb-6 space-y-1 flex-1 min-h-0 overflow-y-auto">{(props.auth?.user?.is_admin?[...links,...adminLinks]:links).map(([href,label,Icon])=><Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${ativo(url,href)?'bg-brand-50 text-brand-700':'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}><Icon size={18}/>{label}</Link>)}</nav>
 </aside><main className="min-w-0 flex-1 pb-24 lg:pb-0"><header className="bg-white/90 sticky top-0 z-10 border-b border-slate-100 px-4 sm:px-8 py-4 flex items-center gap-2 sm:gap-3"><div className="flex-1 min-w-0"><h1 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h1>{subtitle&&<p className="text-xs sm:text-sm text-slate-500">{subtitle}</p>}</div><ContaMenu user={props.auth?.user} pendentes={pendentes.length}/><button className="flex items-center gap-2 rounded-xl px-2 sm:px-3 py-2 text-sm font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Sair" onClick={()=>router.post('/logout')}><LogOut size={17}/><span className="hidden sm:inline">Sair</span></button></header>
  <div className="p-4 sm:p-8 max-w-[1500px] mx-auto"><Toasts flash={flash} chave={props}/>{pendentes.length>0&&!url.startsWith('/perfil')&&<div className="bg-amber-50 text-amber-900 border border-amber-200 p-3 rounded-xl mb-5 text-sm flex flex-wrap items-center justify-between gap-3"><span><b>{pendentes.join(', ')}</b> {pendentes.length>1?'cadastraram':'cadastrou'} lançamentos no seu CPF. Aceite o vínculo para vê-los junto dos seus.</span><Link href="/perfil" className="btn-primary text-sm">Ver no meu perfil</Link></div>}{children}</div></main><BottomNav url={url} admin={!!props.auth?.user?.is_admin} pendentes={pendentes.length}/></div>;
}
export function Empty({children}:{children:React.ReactNode}){return <div className="text-center p-10 text-sm text-slate-400">{children}</div>}
