import React from 'react';
import {router} from '@inertiajs/react';
import {Link2,Link2Off,MessageCircle,UserRound} from 'lucide-react';
import {Shell} from '../Components/Shell';
import {confirmar} from '../Components/Confirmar';

type Conta={name:string,email:string,cpf:string|null};
type Whatsapp={ativo:boolean,numero_bot:string,numero_bot_formatado:string|null,conectado:string|null,conectado_em:string|null,codigo:string|null,codigo_expira:number|null};
type Vinculo={owner_id:number,owner_name:string,person_name:string,compras:number,status:'pending'|'accepted'|'removed'};

const rotulos={pending:['Aguardando você','bg-amber-100 text-amber-800'],accepted:['Vinculado','bg-emerald-100 text-emerald-800'],removed:['Removido por você','bg-slate-100 text-slate-600']} as const;

export default function Profile({conta,vinculos,whatsapp}:{conta:Conta,vinculos:Vinculo[],whatsapp:Whatsapp}){
 const [enviando,setEnviando]=React.useState<number|null>(null);
 const opcoes=(id:number)=>({preserveScroll:true,onStart:()=>setEnviando(id),onFinish:()=>setEnviando(null)});
 const aceitar=(v:Vinculo)=>router.post(`/perfil/vinculos/${v.owner_id}`,{},opcoes(v.owner_id));
 const remover=async(v:Vinculo)=>{if(await confirmar(`Remover o vínculo com ${v.owner_name}? Os lançamentos deixam de aparecer para você. ${v.owner_name} continua com eles normalmente.`,{titulo:'Remover vínculo',confirmar:'Remover',perigo:true}))router.delete(`/perfil/vinculos/${v.owner_id}`,opcoes(v.owner_id))};
 const compras=(n:number)=>n===1?'1 lançamento':`${n} lançamentos`;
 return <Shell title="Meu perfil" subtitle="Seus dados, o WhatsApp e os vínculos com contas de outras pessoas">
  <div className="grid lg:grid-cols-5 gap-5 max-w-6xl">
   <div className="lg:col-span-2 space-y-5 self-start">
   <section className="panel p-6">
    <h2 className="font-semibold mb-5 flex items-center gap-2"><UserRound size={18} className="text-brand-700"/> Dados da conta</h2>
    <dl className="space-y-4 text-sm">
     {[['Nome',conta.name],['E-mail',conta.email],['CPF',conta.cpf||'Não informado']].map(([rotulo,valor])=><div key={rotulo}><dt className="text-slate-400 text-xs uppercase tracking-wide mb-1">{rotulo}</dt><dd className="text-slate-800 font-medium break-words">{valor}</dd></div>)}
    </dl>
   </section>
   <ConectarWhatsapp w={whatsapp}/>
   </div>
   <section className="panel p-6 lg:col-span-3">
    <h2 className="font-semibold mb-2 flex items-center gap-2"><Link2 size={18} className="text-brand-700"/> Contas vinculadas ao seu CPF</h2>
    <p className="text-sm text-slate-500 mb-5">Quando outra pessoa cadastra lançamentos no seu CPF, o pedido aparece aqui. Aceitando uma vez, tudo o que ela lançar para você passa a aparecer junto dos seus lançamentos, só para consulta.</p>
    {!vinculos.length&&<p className="text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl p-5 text-center">{conta.cpf?'Ninguém cadastrou lançamentos no seu CPF até agora.':'Sua conta não tem CPF informado, então não há como vincular lançamentos a ela.'}</p>}
    <ul className="space-y-3">{vinculos.map(v=><li key={v.owner_id} className="border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
     <div className="min-w-0 text-sm">
      <p className="font-semibold text-slate-800 flex flex-wrap items-center gap-2">{v.owner_name}<span className={`badge ${rotulos[v.status][1]}`}>{rotulos[v.status][0]}</span></p>
      <p className="text-slate-500 mt-1">Cadastrou você como <b className="text-slate-700">{v.person_name}</b> · {compras(v.compras)}</p>
     </div>
     {v.status==='accepted'
      ?<button className="btn-plain flex items-center gap-2 text-sm" disabled={enviando===v.owner_id} onClick={()=>remover(v)}><Link2Off size={16}/> Remover vínculo</button>
      :<button className="btn-primary flex items-center gap-2 text-sm" disabled={enviando===v.owner_id} onClick={()=>aceitar(v)}><Link2 size={16}/> {v.status==='removed'?'Vincular de novo':'Aceitar vínculo'}</button>}
    </li>)}</ul>
   </section>
  </div>
 </Shell>;
}

/** Conecta o número do WhatsApp: gera um código, a pessoa manda para o bot e a tela se atualiza sozinha. */
function ConectarWhatsapp({w}:{w:Whatsapp}){
 const [enviando,setEnviando]=React.useState(false);
 const opcoes={preserveScroll:true,onStart:()=>setEnviando(true),onFinish:()=>setEnviando(false)};
 // Enquanto há código esperando, confere a cada 4 s se o número já foi conectado.
 React.useEffect(()=>{if(!w.codigo||w.conectado)return;const t=setInterval(()=>router.reload({only:['whatsapp']}),4000);return()=>clearInterval(t)},[w.codigo,w.conectado]);
 const conversa=`https://wa.me/${w.numero_bot}`;
 const titulo=<h2 className="font-semibold mb-2 flex items-center gap-2"><MessageCircle size={18} className="text-brand-700"/> WhatsApp</h2>;
 if(!w.ativo)return <section className="panel p-6">{titulo}<p className="text-sm text-slate-500">Em breve você vai poder lançar seus gastos mandando uma mensagem no WhatsApp.</p></section>;
 if(w.conectado)return <section className="panel p-6">{titulo}
  <p className="text-sm text-slate-500 mb-4">Mande seus gastos para o GlamFinanças no WhatsApp, por exemplo <b className="text-slate-700">mercado 45,90</b>, e eles entram na sua conta na hora.</p>
  <p className="text-sm mb-4"><span className="text-slate-400 text-xs uppercase tracking-wide block mb-1">Número conectado</span><b className="text-slate-800">{w.conectado}</b>{w.conectado_em&&<span className="text-slate-500"> desde {w.conectado_em}</span>}</p>
  <div className="flex flex-wrap gap-2">
   <a href={conversa} target="_blank" rel="noopener" className="btn-primary text-sm flex items-center gap-2"><MessageCircle size={16}/> Abrir a conversa</a>
   <button className="btn-plain text-sm" disabled={enviando} onClick={async()=>{if(await confirmar('Desconectar o WhatsApp? As mensagens desse número deixam de lançar na sua conta.',{titulo:'Desconectar o WhatsApp',confirmar:'Desconectar',perigo:true}))router.delete('/perfil/whatsapp',opcoes)}}>Desconectar</button>
  </div>
 </section>;
 if(w.codigo){
  const ate=w.codigo_expira?new Date(w.codigo_expira*1000).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'';
  return <section className="panel p-6">{titulo}
   <p className="text-sm text-slate-500 mb-4">Mande este código para o GlamFinanças no WhatsApp{w.numero_bot_formatado?<> (<b className="text-slate-700">{w.numero_bot_formatado}</b>)</>:null}. A tela atualiza sozinha quando o número for conectado.</p>
   <p className="text-3xl font-bold tracking-[0.3em] text-brand-900 bg-brand-50 border border-brand-100 rounded-xl py-4 text-center mb-2">{w.codigo}</p>
   <p className="text-xs text-slate-400 text-center mb-4">Vale até {ate}</p>
   <div className="flex flex-wrap gap-2">
    <a href={`${conversa}?text=${encodeURIComponent('vincular '+w.codigo)}`} target="_blank" rel="noopener" className="btn-primary text-sm flex items-center gap-2"><MessageCircle size={16}/> Enviar pelo WhatsApp</a>
    <button className="btn-plain text-sm" disabled={enviando} onClick={()=>router.post('/perfil/whatsapp/codigo',{},opcoes)}>Gerar outro código</button>
   </div>
  </section>;
 }
 return <section className="panel p-6">{titulo}
  <p className="text-sm text-slate-500 mb-4">Lance seus gastos mandando uma mensagem, como <b className="text-slate-700">mercado 45,90</b> ou <b className="text-slate-700">uber 23 no débito</b>. Para começar, conecte o seu número.</p>
  <button className="btn-primary text-sm flex items-center gap-2" disabled={enviando} onClick={()=>router.post('/perfil/whatsapp/codigo',{},opcoes)}><MessageCircle size={16}/> Conectar meu WhatsApp</button>
 </section>;
}
