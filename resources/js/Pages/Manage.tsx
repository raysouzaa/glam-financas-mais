import React from 'react';import {Link,router,useForm} from '@inertiajs/react';import {AlertCircle,Check,Plus,Pencil,Trash2,X,Search,ChevronDown,CalendarDays,User,Tag,CreditCard,Users,ChevronLeft,ChevronRight,Coins} from 'lucide-react';import {usePage} from '@inertiajs/react';import {Shell,money,Empty,formatCpf} from '../Components/Shell';
import {SeletorMes} from '../Components/SeletorMes';
import {Select as Lista} from '../Components/Select';
import {Stepper} from '../Components/Stepper';
import {confirmar} from '../Components/Confirmar';
import {FormLancamento,ETAPA_DO_CAMPO,valorParaEnviar,repeticaoDe,duracaoDe,lancamentoNovo} from '../Components/FormLancamento';
import {CampoDinheiro} from '../Components/CampoDinheiro';
import {FiltroPeriodo} from '../Components/FiltroPeriodo';
import {DividasPorPessoa} from '../Components/DividasPorPessoa';
import {ModalPagamento} from '../Components/ModalPagamento';
// Nome no singular e o "Novo/Nova" certo para o título do formulário.
const singular:any={transactions:['lançamento','Novo'],people:['pessoa','Nova'],categories:['categoria','Nova'],accounts:['conta bancária','Nova'],cards:['cartão de crédito','Novo']};
const names:any={transactions:'Lançamentos',people:'Pessoas',categories:'Categorias',accounts:'Contas bancárias',cards:'Cartões de crédito'};
const defaults:any={transactions:{person_id:'',description:'',amount:'',installments_count:1,start_month:new Date().toISOString().slice(0,7)+'-01',type:'expense',payment_method:'credit_card',credit_card_id:'',category_id:'',financial_account_id:'',notes:'',purchase_date:'',recurring:false,recurring_until:'',repeticao:'unica',modo_valor:'total'},people:{name:'',cpf:'',active:true},categories:{name:'',type:'expense',color:'#2d7abe'},accounts:{name:'',type:'checking',opening_balance_cents:0},cards:{name:'',last_four:'',closing_day:1,due_day:10,limit_cents:''}};
const labels:any={checking:'Conta corrente',savings:'Poupança',cash:'Dinheiro',wallet:'Carteira digital',credit_card:'Crédito',debit_card:'Débito',pix:'Pix',cash_payment:'Dinheiro',transfer:'Transferência',boleto:'Boleto',other:'Outro',expense:'Despesa',income:'Receita'};
const expenseMethods={credit_card:'Cartão de crédito',debit_card:'Cartão de débito',pix:'Pix',cash:'Dinheiro',transfer:'Transferência',boleto:'Boleto',other:'Outro'};
// Receita não usa cartão: só formas de recebimento.
const incomeMethods={pix:'Pix',transfer:'Transferência',cash:'Dinheiro',boleto:'Boleto',other:'Outro'};
function Erro({children}:{children:React.ReactNode}){return <span className="error-msg"><AlertCircle size={14} className="shrink-0"/>{children}</span>}
function Input({label,error,...props}:any){return <label className="block text-sm"><span className="block mb-1 font-semibold text-slate-600">{label}</span><input className="field" aria-invalid={!!error||undefined} {...props}/>{error&&<Erro>{error}</Erro>}</label>}
/** Dia do mês (1–28) com o Stepper; pode ficar vazio ("Não informado"), como antes. */
function CampoDia({label,error,value,onChange}:any){return <div className="block text-sm"><span className="block mb-1 font-semibold text-slate-600">{label}</span><Stepper aria-label={label} min={1} max={28} vazio="Não informado" invalido={!!error} value={value} onChange={onChange}/>{error&&<Erro>{error}</Erro>}</div>}
// Paleta da cor da categoria (no lugar do seletor de cor do navegador). A primeira é a cor padrão.
const CORES:[string,string][]=[['#2d7abe','Azul'],['#1e4fd8','Azul forte'],['#0284c7','Azul-céu'],['#0d9488','Turquesa'],['#059669','Verde'],['#65a30d','Verde-limão'],['#d97706','Âmbar'],['#ea580c','Laranja'],['#dc2626','Vermelho'],['#db2777','Rosa'],['#7c3aed','Roxo'],['#475569','Cinza']];
function CampoCor({value,onChange,error}:{value?:string;onChange:(c:string)=>void;error?:string}){
 const atual=(value||CORES[0][0]).toLowerCase();
 // Cor antiga fora da paleta continua aparecendo (e marcada) até a pessoa escolher outra.
 const lista=CORES.some(([c])=>c===atual)?CORES:[...CORES,[atual,'Cor atual']] as [string,string][];
 return <div className="block text-sm sm:col-span-2"><span className="block mb-1.5 font-semibold text-slate-600" id="rotulo-cor">Cor</span>
  <div role="radiogroup" aria-labelledby="rotulo-cor" className="flex flex-wrap gap-2">{lista.map(([c,nome])=><button key={c} type="button" role="radio" aria-checked={c===atual} aria-label={nome} title={nome} onClick={()=>onChange(c)}
   className="flex h-11 w-11 items-center justify-center rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 aria-checked:ring-2 aria-checked:ring-brand-700" style={{backgroundColor:c}}>{c===atual&&<Check size={18} strokeWidth={3} className="text-white"/>}</button>)}</div>
  {error&&<Erro>{error}</Erro>}</div>;
}
// onChange continua recebendo um "evento" ({target:{value}}), como no <select> de antes.
function Select({label,options,error,empty='Selecione',value,onChange}:any){return <div className="block text-sm"><span className="block mb-1 font-semibold text-slate-600">{label}</span><Lista aria-label={label} titulo={label} placeholder={empty} invalido={!!error} value={value} onChange={v=>onChange({target:{value:v}})} options={options.map((o:any)=>[String(o.id||o.value),o.name||o.label] as const)}/>{error&&<Erro>{error}</Erro>}</div>}
// "2026-11-01" -> "nov/2026"
const mesAno=(v?:string)=>{if(!v)return '';const [a,m]=String(v).slice(0,7).split('-');return `${['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][Number(m)-1]||m}/${a}`};
const primeiroNome=(n?:string)=>(n||'').trim().split(/\s+/).slice(0,2).join(' ');
/** Texto de detalhe de um cadastro (tabela no computador e cartão no celular). */
function detalheCadastro(kind:string,r:any){
 if(kind==='categories'||kind==='accounts')return labels[r.type];
 if(kind==='cards')return [r.last_four?`Final ${r.last_four}`:'Cartão',r.closing_day?`fecha dia ${r.closing_day}`:null,r.due_day?`vence dia ${r.due_day}`:null].filter(Boolean).join(' · ');
 return <>{r.cpf?`CPF ${formatCpf(r.cpf)} · `:''}{r.active?'Ativa':'Inativa'}{r.cpf&&<span className={`badge ml-2 ${r.link_accepted?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-800'}`}>{r.link_accepted?'Vínculo aceito':'Aguardando aceite'}</span>}</>;
}
/** Botões de ação do cartão no celular: ícones de 44px (área de toque recomendada), no canto superior direito. */
function AcoesCartao({nome,mine,onEdit,onDelete}:{nome:string;mine:boolean;onEdit:()=>void;onDelete:()=>void}){
 if(!mine)return <span className="badge shrink-0 bg-slate-100 text-slate-500">Somente leitura</span>;
 return <div className="-mr-2 -mt-2 flex shrink-0">
  <button type="button" onClick={onEdit} aria-label={`Editar ${nome}`} title="Editar" className="flex h-11 w-11 items-center justify-center rounded-xl text-brand-700 hover:bg-brand-50 active:bg-brand-100"><Pencil size={18}/></button>
  <button type="button" onClick={onDelete} aria-label={`Excluir ${nome}`} title="Excluir" className="flex h-11 w-11 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 active:bg-rose-100"><Trash2 size={18}/></button>
 </div>}
/** Situação de uma parcela/mês: despesa é paga, receita é recebida. */
const situacao=(receita:boolean,paid:boolean,mine=true)=>paid?(receita?'Recebido ✓':'Pago ✓'):mine?(receita?'Marcar recebido':'Marcar pago'):(receita?'A receber':'Em aberto');
/** Abre o modal de pagamentos de uma parcela (fornecido pela página). */
const AbrirPagamento=React.createContext<(i:any,r:any)=>void>(()=>{});
/**
 * Situação e ações de uma parcela: "Marcar pago" quita; o botão de moedas abre o pagamento parcial;
 * parcela paga em parte mostra quanto falta; paga ou parcial abre o histórico (com "Desfazer").
 */
function StatusParcela({i,r,mine,largura='min-w-[6rem]'}:{i:any;r:any;mine:boolean;largura?:string}){
 const abrir=React.useContext(AbrirPagamento);const receita=r.type==='income';
 const pago=i.paid_cents??(i.paid?i.amount_cents:0);const parcial=!i.paid&&pago>0;const falta=Math.max(0,i.amount_cents-pago);
 if(!mine)return <span className={`${largura} text-center text-xs font-semibold ${i.paid?'text-emerald-700':'text-amber-700'}`}>{parcial?`Falta ${money(falta)}`:situacao(receita,i.paid,false)}</span>;
 const btn=`h-11 sm:h-10 ${largura} shrink-0 rounded-xl px-2 text-center text-xs font-semibold`;
 // O espaço do botão de moedas fica reservado também na paga/parcial, para as colunas alinharem.
 if(i.paid)return <span className="flex shrink-0 items-center gap-1"><button type="button" className={`${btn} bg-emerald-50 text-emerald-700 active:bg-emerald-100`} title={receita?'Ver recebimentos':'Ver pagamentos'} onClick={()=>abrir(i,r)}>{situacao(receita,true)}</button><span className="w-9" aria-hidden/></span>;
 if(parcial)return <span className="flex shrink-0 items-center gap-1"><button type="button" className={`${btn} bg-amber-50 text-amber-800 active:bg-amber-100`} title="Pago em parte: ver e registrar" onClick={()=>abrir(i,r)}>Falta {money(falta)}</button><span className="w-9" aria-hidden/></span>;
 return <span className="flex shrink-0 items-center gap-1"><button type="button" className={`${btn} bg-brand-50 text-brand-700 active:bg-brand-100`} onClick={()=>router.patch(`/parcelas/${i.id}`,{paid:true},{preserveScroll:true,preserveState:true})}>{situacao(receita,false)}</button>
  <button type="button" className="flex h-11 w-9 sm:h-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 active:bg-slate-200" title={receita?'Recebi uma parte':'Paguei uma parte'} aria-label={receita?'Registrar recebimento parcial':'Registrar pagamento parcial'} onClick={()=>abrir(i,r)}><Coins size={17}/></button></span>;
}
/** Lançamento em formato de cartão, usado no celular no lugar da tabela. */
function CartaoLancamento({r,mine,onEdit,onDelete,selecionado,onSelecionar}:{r:any;mine:boolean;onEdit:()=>void;onDelete:()=>void;selecionado?:boolean;onSelecionar?:()=>void}){
 const [aberto,setAberto]=React.useState(false);const receita=r.type==='income';
 const parcelas=r.installments||[];const pagas=parcelas.filter((i:any)=>i.paid).length;const total=parcelas.length||r.installments_count||1;
 const temParcelas=(!receita||r.recurring)&&parcelas.length>1||r.recurring;
 const chip='badge items-center gap-1 bg-slate-100 font-medium text-slate-600';
 return <li className="panel p-4">
  <div className="flex items-start justify-between gap-2">
   {onSelecionar&&<label className="-ml-1 -mt-1 flex h-11 w-9 shrink-0 cursor-pointer items-start justify-center pt-2"><input type="checkbox" checked={!!selecionado} onChange={onSelecionar} aria-label={`Selecionar ${r.description}`}/></label>}
   <div className="min-w-0 flex-1 pt-0.5">
    <p className="font-semibold text-slate-900 break-words">{r.description}</p>
    <p className={`mt-0.5 text-xs font-semibold ${receita?'text-emerald-700':'text-rose-600'}`}>{receita?'Receita':'Despesa'}{r.payment_method&&<span className="font-normal text-slate-400"> · {r.credit_card?.name||labels[r.payment_method]||r.payment_method}</span>}</p>
   </div>
   <AcoesCartao nome={r.description} mine={mine} onEdit={onEdit} onDelete={onDelete}/>
  </div>
  <p className={`mt-2 text-xl font-bold tabular-nums ${receita?'text-emerald-700':'text-slate-900'}`}>{receita?'+ ':''}{money(r.amount_cents)}{r.recurring&&<span className="text-xs font-normal text-slate-400"> /mês</span>}{!r.recurring&&r.installments_count>1&&<span className="text-xs font-normal text-slate-400"> em {r.installments_count}x</span>}</p>
  <div className="mt-2 flex flex-wrap gap-1.5">
   <span className={chip}><User size={13}/>{mine?(r.person?.name||'Eu'):'Eu'}</span>
   {r.category?.name&&<span className={chip}><Tag size={13}/>{r.category.name}</span>}
   <span className={chip}><CalendarDays size={13}/>{mesAno(r.start_month)}</span>
   {r.recurring&&<span className={chip}><CreditCard size={13}/>Todo mês</span>}
   {!mine&&<span className="badge items-center gap-1 bg-brand-50 text-brand-700"><Users size={13}/>Compartilhado por {primeiroNome(r.owner?.name)}</span>}
  </div>
  {temParcelas&&<div className="mt-3">
   <button type="button" className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 text-left text-xs text-slate-600 active:bg-slate-100" aria-expanded={aberto} onClick={()=>setAberto(!aberto)}>
    <span className="min-w-0 flex-1">
     <span className="block">{r.recurring?`${pagas} ${pagas===1?(receita?'mês recebido':'mês pago'):(receita?'meses recebidos':'meses pagos')} de ${total}`:`${pagas} de ${total} ${total===1?'parcela paga':'parcelas pagas'}`}</span>
     <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-emerald-500" style={{width:`${total?pagas/total*100:0}%`}}/></span>
    </span>
    <span className="flex shrink-0 items-center gap-1 font-semibold text-brand-700">{aberto?'Ocultar':(r.recurring?'Ver meses':'Ver parcelas')}<ChevronDown size={16} className={`transition-transform ${aberto?'rotate-180':''}`}/></span>
   </button>
   {aberto&&<ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100">{parcelas.map((i:any)=><li key={i.id} className="flex items-center justify-between gap-2 py-1.5 pl-3 pr-1 text-sm">
    <span className="whitespace-nowrap text-slate-600">{r.recurring?<b className="font-semibold text-slate-800">{mesAno(i.due_month)}</b>:<><b className="font-semibold text-slate-800">{i.number}/{r.installments_count}</b> · {mesAno(i.due_month)}</>}</span>
    <span className="flex items-center gap-2"><span className="whitespace-nowrap tabular-nums">{money(i.amount_cents)}</span>
     <StatusParcela i={i} r={r} mine={mine}/></span>
   </li>)}</ul>}
  </div>}
  {!temParcelas&&parcelas[0]&&<div className="mt-3 flex items-center justify-between gap-3">
   <span className="text-xs text-slate-500">{receita?'Recebimento único':'À vista'}</span>
   <StatusParcela i={parcelas[0]} r={r} mine={mine}/>
  </div>}
 </li>}
/** Cadastro (pessoa, categoria, conta, cartão) em formato de cartão, no celular. */
function CartaoCadastro({titulo,detalhe,mine,onEdit,onDelete}:{titulo:string;detalhe:React.ReactNode;mine:boolean;onEdit:()=>void;onDelete:()=>void}){
 return <li className="panel flex items-start justify-between gap-2 p-4">
  <div className="min-w-0 pt-0.5"><p className="font-semibold text-slate-900 break-words">{titulo}</p><div className="mt-0.5 text-sm text-slate-500">{detalhe}</div></div>
  <AcoesCartao nome={titulo} mine={mine} onEdit={onEdit} onDelete={onDelete}/>
 </li>}
/** Troca parâmetros da URL da lista (pesquisa, tipo, página) sem recarregar a tela; mudar um filtro volta para a página 1. */
function navegar(mudar:Record<string,string|null>){const q=new URLSearchParams(window.location.search);if(!('pagina' in mudar))q.delete('pagina');Object.entries(mudar).forEach(([k,v])=>v?q.set(k,v):q.delete(k));router.get(window.location.pathname,Object.fromEntries(q),{preserveState:true,preserveScroll:!('pagina' in mudar),replace:!('pagina' in mudar)})}
/** Paginação da lista de lançamentos (feita no servidor, ?pagina=). */
function Paginacao({pagina}:{pagina:any}){if(!pagina||pagina.ultima<=1)return pagina?.total?<p className="mt-4 text-center text-sm text-slate-500">{pagina.total} {pagina.total===1?'lançamento':'lançamentos'}</p>:null;
 const ir=(n:number)=>navegar({pagina:n>1?String(n):null});const botao='btn-outline';
 return <nav className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between" aria-label="Páginas"><p className="text-sm text-slate-500">Mostrando {pagina.de}–{pagina.ate} de {pagina.total} lançamentos</p><div className="flex items-center gap-2"><button type="button" className={botao} disabled={pagina.atual<=1} onClick={()=>ir(pagina.atual-1)}><ChevronLeft size={18}/>Anterior</button><span className="px-2 text-sm text-slate-600 tabular-nums">{pagina.atual} de {pagina.ultima}</span><button type="button" className={botao} disabled={pagina.atual>=pagina.ultima} onClick={()=>ir(pagina.atual+1)}>Próxima<ChevronRight size={18}/></button></div></nav>}
export default function Manage({kind,rows,people,categories,cards,accounts,periodo,pagina,resumo:resumoServidor,filtros,dividas}:any){const me=(usePage().props as any).auth?.user?.id;
 // Lançamento cadastrado por outra conta (vínculo pelo CPF) é somente leitura.
 const mine=(r:any)=>kind!=='transactions'||r.user_id===me;const lanc=kind==='transactions';const porPessoa=kind==='people'&&!!dividas;
 // Seleção para "Marcar como pagos" (só lançamentos da própria conta). Limpa ao trocar de página ou de filtro.
 const [sel,setSel]=React.useState<string[]>([]);const [todosFiltro,setTodosFiltro]=React.useState(false);const [pag,setPag]=React.useState<{i:any;r:any}|null>(null);
 const chaveLista=JSON.stringify([pagina?.atual,filtros,periodo]);React.useEffect(()=>{setSel([]);setTodosFiltro(false)},[chaveLista]);
 const selecionaveis:string[]=lanc?rows.filter((r:any)=>r.user_id===me).map((r:any)=>r.id):[];
 const paginaToda=selecionaveis.length>0&&selecionaveis.every(id=>sel.includes(id));
 const alternar=(id:string)=>{setTodosFiltro(false);setSel(a=>a.includes(id)?a.filter(x=>x!==id):[...a,id])};
 const alternarPagina=()=>{setTodosFiltro(false);setSel(paginaToda?[]:selecionaveis)};
 const periodoAtual:any=Array.isArray(periodo)?{}:(periodo||{});
 const alvoPagamento=periodoAtual.mes?`as parcelas de ${mesAno(periodoAtual.mes)}`:'as parcelas em aberto vencidas até este mês';
 async function marcarPagos(){const n=todosFiltro?pagina?.total:sel.length;if(!(await confirmar(`Marcar como pagas ${alvoPagamento} de ${n} ${n===1?'lançamento':'lançamentos'}? As receitas ficam como recebidas.`,{titulo:'Marcar como pagos',confirmar:'Marcar como pagos'})))return;
  router.post('/lancamentos/marcar-pagos'+window.location.search,todosFiltro?{todos:true}:{ids:sel},{preserveScroll:true,preserveState:true,onSuccess:()=>{setSel([]);setTodosFiltro(false)}})}const tipo:'todos'|'expense'|'income'=filtros?.tipo||'todos';const setTipo=(v:string)=>navegar({tipo:v==='todos'?null:v});const [show,setShow]=React.useState(false),[editing,setEditing]=React.useState<any>(null),[search,setSearch]=React.useState(lanc?(filtros?.busca||''):'');const f=useForm<any>(defaults[kind]);
 // Novo lançamento no celular: formulário em 3 etapas (no computador, uma tela só).
 const [etapa,setEtapa]=React.useState<1|2|3>(1);const celular=()=>window.matchMedia('(max-width: 639px)').matches;
 function avancar(){const d=f.data;f.clearErrors();
  if(etapa===1){const e:any={};if(!String(d.description||'').trim())e.description='Informe a descrição.';if(!(Number(d.amount)>0))e.amount='Informe o valor.';if(Object.keys(e).length){f.setError(e);return}}
  if(etapa===2&&d.type==='income'&&!d.category_id){f.setError('category_id','Escolha o tipo de receita.');return}
  setEtapa((etapa+1) as 2|3)}
 React.useEffect(()=>{if(!show)return;const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setShow(false)};document.addEventListener('keydown',esc);return ()=>document.removeEventListener('keydown',esc)},[show]);function edit(row?:any){setEditing(row||null);f.clearErrors();setEtapa(1);f.setData(row?{...defaults[kind],...row,...(kind==='transactions'?{amount:(row.amount_cents/100).toFixed(2),start_month:row.start_month?.slice(0,10),purchase_date:row.purchase_date?.slice(0,10)||'',recurring_until:row.recurring_until?.slice(0,10)||'',repeticao:repeticaoDe(row),modo_valor:'total',duracao:duracaoDe(row)}:{})}:kind==='transactions'?lancamentoNovo():defaults[kind]);setShow(true)}
 // Trocar entre despesa e receita recomeça o formulário do zero.
 function setType(type:string){if(type===f.data.type)return;f.clearErrors();f.setData(lancamentoNovo(type as any))}
 // Vindo do botão "Novo lançamento" do painel (?novo=1): já abre o formulário e limpa o parâmetro da URL.
 React.useEffect(()=>{const q=new URLSearchParams(window.location.search);if(q.get('novo')==='1'){edit();if(q.get('repeticao')==='mensal')f.setData((d:any)=>({...d,repeticao:'mensal',recurring:true,duracao:'sem_fim'}));q.delete('novo');q.delete('repeticao');const resto=q.toString();window.history.replaceState(window.history.state,'',window.location.pathname+(resto?`?${resto}`:''))}},[]);
 function save(e:any){e.preventDefault();if(kind==='transactions'&&etapa<3&&celular()){avancar();return}const url=kind==='transactions'?editing?`/lancamentos/${editing.id}`:'/lancamentos':editing?`/cadastros/${kind}/${editing.id}`:`/cadastros/${kind}`;const options={preserveScroll:true,onSuccess:()=>{setShow(false);setEditing(null)},onError:(erros:any)=>{const n=Math.min(3,...Object.keys(erros).map(k=>ETAPA_DO_CAMPO[k]||3));if(kind==='transactions')setEtapa(n as 1|2|3)}};f.transform((d:any)=>kind==='transactions'?valorParaEnviar(d):d);editing?f.put(url,options):f.post(url,options)}
 async function del(row:any){if(!(await confirmar(`Excluir ${row.name||row.description}? Esta operação ficará registrada na auditoria.`,{titulo:'Excluir',confirmar:'Excluir',perigo:true})))return;router.delete(kind==='transactions'?`/lancamentos/${row.id}`:`/cadastros/${kind}/${row.id}`,{preserveScroll:true,preserveState:true})}
 // Nos lançamentos a pesquisa roda no servidor (espera a pessoa parar de digitar); nos cadastros, na própria tela.
 React.useEffect(()=>{if(!lanc||search.trim()===(filtros?.busca||''))return;const t=setTimeout(()=>navegar({busca:search.trim()||null}),350);return ()=>clearTimeout(t)},[search]);
 const porBusca=lanc?rows:rows.filter((r:any)=>JSON.stringify([r.description,r.name,r.person?.name,r.owner?.name,r.category?.name,r.cpf,formatCpf(r.cpf)]).toLowerCase().includes(search.toLowerCase()));
 const filtered=porBusca;
 // Resumo dos lançamentos listados: total e quantidade de despesas e de receitas.
 const resumo=(t:string)=>{if(lanc&&resumoServidor)return resumoServidor[t];const l=porBusca.filter((r:any)=>r.type===t);return {total:l.reduce((t:number,r:any)=>t+Number(r.amount_cents||0),0),qtd:l.length}};
 const despesas=resumo('expense'),receitas=resumo('income');
 return <AbrirPagamento.Provider value={(i:any,r:any)=>setPag({i,r})}><Shell title={names[kind]} subtitle="Organize seu financeiro em um só lugar">{/* Celular e tablet: abas roláveis entre os cadastros (no computador o menu lateral já mostra todos). */}{['people','categories','accounts','cards'].includes(kind)&&<nav className="tabs -mx-4 mb-4 px-4 sm:-mx-8 sm:px-8 lg:hidden" aria-label="Cadastros">{([['people','Pessoas'],['categories','Categorias'],['accounts','Contas'],['cards','Cartões']] as const).map(([k,l])=><Link key={k} href={`/cadastros?kind=${k}`} className="tab" aria-selected={kind===k} aria-current={kind===k?'page':undefined}>{l}</Link>)}</nav>}{kind==='people'&&<div className="tabs mb-5" role="tablist" aria-label="Visão">{([['dividas','Dívidas'],['cadastro','Cadastro']] as const).map(([v,l])=>{const ativo=(v==='dividas')===porPessoa;return <button key={v} type="button" role="tab" aria-selected={ativo} onClick={()=>!ativo&&navegar({visao:v==='cadastro'?'cadastro':null})} className="tab">{l}</button>})}</div>}
 <div className="flex gap-3 justify-between flex-col sm:flex-row mb-5">{porPessoa?<p className="self-center text-sm text-slate-500">Valores somando as parcelas de cada despesa.</p>:<label className="relative flex-1 sm:max-w-md"><Search size={17} className="absolute top-3 left-3 text-slate-400"/><input className="field pl-10" placeholder="Pesquisar..." value={search} onChange={e=>setSearch(e.target.value)}/></label>}<button className="btn-primary text-sm flex items-center justify-center gap-2" onClick={()=>edit()}><Plus size={18}/> {kind==='transactions'?'Novo lançamento':'Adicionar'}</button></div>
 {porPessoa&&<DividasPorPessoa dividas={dividas}/>}
 {lanc&&!porPessoa&&filtros?.nome&&<div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-100 bg-brand-50 px-4 py-2.5 text-sm text-slate-700"><Users size={16} className="text-brand-700"/><span>{filtros.dono?<>Lançados por <b>{filtros.nome}</b> para você</>:<>Lançamentos de <b>{filtros.nome}</b></>}</span><button type="button" className="ml-auto h-11 rounded-xl px-3 font-semibold text-brand-700 hover:bg-brand-100" onClick={()=>navegar({pessoa:null,dono:null})}>Limpar filtro</button></div>}
 {kind==='transactions'&&!porPessoa&&<div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div className="seg grid-cols-3 w-full sm:w-auto" role="radiogroup" aria-label="Mostrar">{([['todos','Todos'],['expense','Despesas'],['income','Receitas']] as const).map(([v,l])=><button key={v} type="button" role="radio" aria-checked={tipo===v} onClick={()=>setTipo(v)} className="seg-item px-4">{l}</button>)}</div><FiltroPeriodo periodo={Array.isArray(periodo)?{}:(periodo||{})}/></div>}
 {kind==='transactions'&&!porPessoa&&<div className="grid grid-cols-2 gap-3 mb-5">{[['Despesas lançadas',despesas,'text-rose-600'],['Receitas lançadas',receitas,'text-emerald-700']].map(([rotulo,v,cor]:any)=><div key={rotulo} className="panel px-5 py-4"><p className="text-sm text-slate-500">{rotulo}</p><p className={`mt-1 text-xl font-bold tabular-nums ${cor}`}>{money(v.total)}</p><p className="text-xs text-slate-400">{v.qtd} {v.qtd===1?'lançamento':'lançamentos'}{search?' na pesquisa':''}</p></div>)}</div>}
 {kind==='transactions'&&!porPessoa&&<div className="md:hidden">{selecionaveis.length>0&&<label className="mb-2 flex min-h-11 cursor-pointer items-center gap-3 px-1 text-sm text-slate-600"><input type="checkbox" checked={paginaToda} onChange={alternarPagina}/>Selecionar todos desta página</label>}{filtered.length?<ul className="space-y-3">{filtered.map((r:any)=><CartaoLancamento key={r.id} r={r} mine={mine(r)} onEdit={()=>edit(r)} onDelete={()=>del(r)} selecionado={sel.includes(r.id)||todosFiltro} onSelecionar={mine(r)?()=>alternar(r.id):undefined}/>)}</ul>:<div className="panel"><Empty>Nenhum lançamento encontrado.</Empty></div>}</div>}
 {kind!=='transactions'&&!porPessoa&&<div className="md:hidden">{filtered.length?<ul className="space-y-3">{filtered.map((r:any)=><CartaoCadastro key={r.id} titulo={r.name} detalhe={detalheCadastro(kind,r)} mine={mine(r)} onEdit={()=>edit(r)} onDelete={()=>del(r)}/>)}</ul>:<div className="panel"><Empty>Nenhum registro encontrado.</Empty></div>}</div>}
 {!porPessoa&&<div className="panel overflow-x-auto hidden md:block"><table className="table"><thead><tr>{lanc&&<th className="w-12 pl-5"><input type="checkbox" aria-label="Selecionar todos desta página" checked={paginaToda} disabled={!selecionaveis.length} onChange={alternarPagina} ref={el=>{if(el)el.indeterminate=!paginaToda&&sel.length>0}}/></th>}{(kind==='transactions'?['Descrição','Pessoa','Categoria','Valor','Parcelas','Mês']:['Nome','Detalhes']).map(v=><th className="font-semibold whitespace-nowrap" key={v}>{v}</th>)}<th className="text-right">Ações</th></tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((r:any)=><tr key={r.id} className={sel.includes(r.id)||todosFiltro&&mine(r)?'bg-brand-50/60':'hover:bg-slate-50'}>{kind==='transactions'?<><td className="w-12 pl-5 align-top">{mine(r)&&<label className="-m-3 inline-flex cursor-pointer p-3"><input type="checkbox" aria-label={`Selecionar ${r.description}`} checked={sel.includes(r.id)||todosFiltro} onChange={()=>alternar(r.id)}/></label>}</td><td className="font-semibold min-w-44">{r.description}{r.installments?.length>0&&<details className="mt-2 text-xs font-normal text-slate-500"><summary className="text-brand-700 cursor-pointer">{r.recurring?'Ver meses':r.installments.length>1?'Ver parcelas':r.type==='income'?'Recebimento':'Pagamento'}</summary><div className="mt-2 space-y-1 min-w-[21rem]">{r.installments?.map((i:any)=><div key={i.id} className="flex justify-between gap-3 items-center border-b pb-1"><span className="whitespace-nowrap">{r.recurring?mesAno(i.due_month):<>{i.number}/{r.installments_count} · {mesAno(i.due_month)}</>} · {money(i.amount_cents)}</span><StatusParcela i={i} r={r} mine={mine(r)} largura="min-w-[6rem]"/></div>)}</div></details>}</td><td>{mine(r)?(r.person?.name||'Eu'):'Eu'}{!mine(r)&&<span className="block text-xs text-slate-400">cadastrado por {r.owner?.name}</span>}</td><td>{r.category?.name||'—'}</td><td className={`font-semibold whitespace-nowrap ${r.type==='income'?'text-emerald-700':''}`}>{r.type==='income'?'+ ':''}{money(r.amount_cents)}{r.recurring&&<span className="font-normal text-slate-400"> /mês</span>}</td><td className="whitespace-nowrap">{r.recurring?<span className="badge bg-brand-50 text-brand-700">Todo mês</span>:r.type==='income'?<span className="text-slate-400">—</span>:`${r.installments_count}x`}</td><td className="whitespace-nowrap">{mesAno(r.start_month)}</td></>:<><td className="font-semibold">{r.name}</td><td className="text-slate-500">{detalheCadastro(kind,r)}</td></>}<td>{mine(r)?<div className="flex justify-end gap-2"><button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" title="Editar" aria-label={`Editar ${r.name||r.description}`} onClick={()=>edit(r)}><Pencil size={17}/></button><button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300" title="Excluir" aria-label={`Excluir ${r.name||r.description}`} onClick={()=>del(r)}><Trash2 size={17}/></button></div>:<p className="text-right text-xs text-slate-400 whitespace-nowrap">Somente leitura</p>}</td></tr>)}</tbody></table>{!filtered.length&&<Empty>Nenhum registro encontrado.</Empty>}</div>}
 {lanc&&!porPessoa&&<Paginacao pagina={pagina}/>}
 {show&&<div className="modal-backdrop z-50" onMouseDown={e=>{if(e.target===e.currentTarget)setShow(false)}}><div className="modal sm:max-w-xl max-h-[92vh] overflow-auto" role="dialog" aria-modal="true" aria-labelledby="titulo-modal"><div className="flex items-center justify-between gap-3 p-5 border-b"><h2 id="titulo-modal" className="font-bold text-lg">{editing?`Editar ${singular[kind][0]}`:`${singular[kind][1]} ${singular[kind][0]}`}</h2><button type="button" aria-label="Fechar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100" onClick={()=>setShow(false)}><X/></button></div><form onSubmit={save} className="p-5 grid sm:grid-cols-2 gap-4">
 {kind==='transactions'?(()=>{const income=f.data.type==='income';return <>
  <div className="sm:col-span-2 sm:hidden"><div className="flex items-baseline justify-between text-xs font-semibold"><span className="text-brand-700">Etapa {etapa} de 3</span><span className="text-slate-500">{['Quanto e o quê','Detalhes','Pagamento'][etapa-1]}</span></div><div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">{[1,2,3].map(n=><span key={n} className={`h-1 rounded-full ${n<=etapa?'bg-brand-700':'bg-slate-200'}`}/>)}</div></div>
  <div className={`sm:col-span-2 seg grid-cols-2 ${etapa!==1?'max-sm:hidden':''}`} role="radiogroup" aria-label="Tipo de lançamento">{[['expense','Despesa','aria-checked:text-rose-700'],['income','Receita','aria-checked:text-emerald-700']].map(([v,l,c])=><button key={v} type="button" role="radio" aria-checked={f.data.type===v} className={`seg-item ${c}`} onClick={()=>setType(v)}>{l}</button>)}</div>
  <FormLancamento f={f} people={people} categories={categories} cards={cards} accounts={accounts} etapa={etapa}/>
 </>})():kind==='people'?<div className="sm:col-span-2 space-y-4"><Input label="Nome" required value={f.data.name} onChange={(e:any)=>f.setData('name',e.target.value)} error={f.errors.name}/><label className="block text-sm"><span className="block mb-1 font-semibold text-slate-600">CPF <span className="font-normal text-slate-400">(opcional)</span></span><input className="field" inputMode="numeric" aria-invalid={!!f.errors.cpf||undefined} placeholder="000.000.000-00" value={formatCpf(f.data.cpf)} onChange={(e:any)=>f.setData('cpf',e.target.value)}/><span className="mt-1 block text-xs text-slate-500">Se a pessoa tiver conta no GlamFinanças, ela pode ver o que você lançar para ela.</span>{f.errors.cpf&&<Erro>{f.errors.cpf}</Erro>}</label><label className="opcao"><input type="checkbox" checked={!!f.data.active} onChange={e=>f.setData('active',e.target.checked)}/><span><span className="block font-semibold text-slate-800">Pessoa ativa</span><span className="block text-xs text-slate-500">Desmarque para indicar que você não lança mais para ela.</span></span></label></div>:kind==='categories'?<><Input label="Categoria" required value={f.data.name} onChange={(e:any)=>f.setData('name',e.target.value)} error={f.errors.name}/><Select label="Tipo" options={[{value:'expense',label:'Despesa'},{value:'income',label:'Receita'}]} value={f.data.type} onChange={(e:any)=>f.setData('type',e.target.value)}/><CampoCor value={f.data.color} error={f.errors.color} onChange={c=>f.setData('color',c)}/></>:kind==='accounts'?<><Input label="Nome da conta" required value={f.data.name} onChange={(e:any)=>f.setData('name',e.target.value)} error={f.errors.name}/><Select label="Tipo de conta" options={Object.entries({checking:'Conta corrente',savings:'Poupança',cash:'Dinheiro',wallet:'Carteira digital'}).map(([value,label])=>({value,label}))} value={f.data.type} onChange={(e:any)=>f.setData('type',e.target.value)}/><label className="block text-sm"><span className="block mb-1 font-semibold text-slate-600">Saldo inicial</span><CampoDinheiro value={Number(f.data.opening_balance_cents||0)/100} onChange={v=>f.setData('opening_balance_cents',v===''?0:Math.round(Number(v)*100))}/></label></>:<><Input label="Nome do cartão" required value={f.data.name} onChange={(e:any)=>f.setData('name',e.target.value)} error={f.errors.name}/><Input label="Últimos quatro dígitos" maxLength={4} value={f.data.last_four||''} onChange={(e:any)=>f.setData('last_four',e.target.value)}/><CampoDia label="Dia do fechamento (1–28)" error={f.errors.closing_day} value={f.data.closing_day} onChange={(n:number|null)=>f.setData('closing_day',n)}/><CampoDia label="Dia do vencimento (1–28)" error={f.errors.due_day} value={f.data.due_day} onChange={(n:number|null)=>f.setData('due_day',n)}/><label className="block text-sm"><span className="block mb-1 font-semibold text-slate-600">Limite do cartão</span><CampoDinheiro value={f.data.limit_cents===null||f.data.limit_cents===''?'':Number(f.data.limit_cents)/100} onChange={v=>f.setData('limit_cents',v===''?null:Math.round(Number(v)*100))}/></label></>}
 <div className={`sm:col-span-2 ${kind==='transactions'?'max-sm:hidden':''}`}>{Object.entries(f.errors).map(([key,value])=><p className="error-msg" key={key}><AlertCircle size={14} className="shrink-0"/>{String(value)}</p>)}</div>{kind==='transactions'?<div className="sm:col-span-2 sticky bottom-0 -mx-5 -mb-5 flex gap-2 border-t border-slate-200 bg-white px-5 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] sm:static sm:m-0 sm:justify-end sm:border-0 sm:bg-transparent sm:p-0">
  <button type="button" className="btn-plain sm:hidden" onClick={()=>etapa>1?setEtapa((etapa-1) as 1|2):setShow(false)}>{etapa>1?'Voltar':'Cancelar'}</button>
  {/* key diferente: o clique em Continuar não pode virar envio quando o botão passa a ser Salvar. */}
  {etapa<3?<button key="continuar" type="button" className="btn-primary flex-1 sm:hidden" onClick={avancar}>Continuar</button>:<button key="salvar" type="submit" className="btn-primary flex-1 sm:hidden" disabled={f.processing}>Salvar</button>}
  <button className="btn-plain max-sm:hidden" type="button" onClick={()=>setShow(false)}>Cancelar</button><button type="submit" className="btn-primary max-sm:hidden" disabled={f.processing}>Salvar</button>
 </div>:<div className="sm:col-span-2 flex justify-end gap-2"><button className="btn-plain" type="button" onClick={()=>setShow(false)}>Cancelar</button><button type="submit" className="btn-primary" disabled={f.processing}>Salvar</button></div>}</form></div></div>}
 {pag&&<ModalPagamento parcela={pag.i} descricao={pag.r.description} receita={pag.r.type==='income'} recorrente={!!pag.r.recurring} totalParcelas={pag.r.installments_count} onClose={()=>setPag(null)}/>}
 {lanc&&(sel.length>0||todosFiltro)&&<div className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-4 lg:left-64" role="region" aria-label="Ações dos lançamentos selecionados"><div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl bg-brand-900 px-4 py-3 text-white shadow-2xl sm:flex-row sm:items-center sm:justify-between">
  <div className="text-sm"><b>{todosFiltro?`Todos os ${pagina?.total} lançamentos do filtro`:`${sel.length} ${sel.length===1?'selecionado':'selecionados'}`}</b>
   {!todosFiltro&&paginaToda&&pagina?.total>selecionaveis.length&&<button type="button" className="ml-2 underline underline-offset-2 hover:text-brand-100" onClick={()=>setTodosFiltro(true)}>Selecionar todos os {pagina.total} do filtro</button>}
   <span className="block text-xs text-brand-100">Marca {alvoPagamento}.</span></div>
  <div className="flex gap-2"><button type="button" className="btn px-3 text-brand-100 hover:bg-white/10" onClick={()=>{setSel([]);setTodosFiltro(false)}}>Cancelar</button><button type="button" className="btn flex-1 bg-white text-brand-900 hover:bg-brand-50 sm:flex-none" onClick={marcarPagos}>Marcar como pagos</button></div>
 </div></div>}
 {lanc&&(sel.length>0||todosFiltro)&&<div className="h-28 sm:h-20" aria-hidden/>}
 </Shell></AbrirPagamento.Provider>}
