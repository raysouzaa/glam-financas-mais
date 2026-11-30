<?php
namespace App\Http\Controllers;
use App\Models\{Person,Category,CreditCard,FinancialAccount,Transaction,Installment,User};
use App\Services\{Audit,InstallmentService,Pagamentos};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Support\Cpf;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
class FinanceController {
 /**
  * Lançamentos que o usuário enxerga: os que ele mesmo cadastrou e os que outras contas lançaram
  * em uma Pessoa com o CPF dele, desde que ele tenha aceitado o vínculo com aquele dono (User::vinculos()).
  * Os de outras contas são somente leitura: toda escrita confere o dono com meu().
  */
 private function visiveis($q,Request $r,string $t='t'){$u=$r->user();$pessoas=$u->pessoasVinculadas();return $q->where(function($w)use($u,$pessoas,$t){$w->where("$t.user_id",$u->id);if($pessoas)$w->orWhereIn("$t.person_id",$pessoas);});}
 /** Parcelas dos lançamentos visíveis (base de todos os números do dashboard). */
 private function parcelas(Request $r){return $this->visiveis(DB::table('installments as i')->join('transactions as t','i.transaction_id','=','t.id')->whereNull('t.deleted_at'),$r);}
 private function uid(Request $r):int{return (int)$r->user()->id;}
 private function meu(Request $r,Transaction $t):void{abort_unless((int)$t->user_id===$this->uid($r),404);}
 private function references(Request $r):array {$uid=$this->uid($r);return ['people'=>Person::where('user_id',$uid)->orderBy('name')->get(),'categories'=>Category::where('user_id',$uid)->orderBy('name')->get(),'accounts'=>FinancialAccount::where('user_id',$uid)->orderBy('name')->get(),'cards'=>CreditCard::where('user_id',$uid)->orderBy('name')->get()];}
 /** Nos lançamentos de outra conta, cartão e conta bancária do dono não são enviados ao navegador. */
 private function ocultarDadosDoDono($rows,Request $r){$uid=$this->uid($r);foreach($rows as $t){if((int)$t->user_id!==$uid){$t->setRelation('creditCard',null);$t->setRelation('financialAccount',null);$t->makeHidden(['credit_card_id','financial_account_id','notes']);}}return $rows;}
 public function dashboard(Request $r){
  $month=$r->query('month',now()->format('Y-m'));if(!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/',$month))$month=now()->format('Y-m');
  $totals=$this->parcelas($r)->where('i.due_month',$month.'-01')->selectRaw("COALESCE(SUM(CASE WHEN t.type='expense' THEN i.amount_cents ELSE 0 END),0) as expenses,COALESCE(SUM(CASE WHEN t.type='income' THEN i.amount_cents ELSE 0 END),0) as incomes")->first();
  // Lançamento sem pessoa é do próprio dono da conta ("Eu").
  // "chave" identifica a linha para o clique (modal da pessoa): 'eu' ou 'p:<id da Pessoa>'.
  [$pessoaSql,$pessoaArgs]=$this->nomePessoa($r);$chaveSql="CASE WHEN ($pessoaSql)='Eu' THEN 'eu' ELSE 'p:'||p.id::text END";
  $byPerson=$this->parcelas($r)->leftJoin('people as p','p.id','=','t.person_id')->where('t.type','expense')->where('i.due_month',$month.'-01')->selectRaw("$pessoaSql as name,$chaveSql as chave,SUM(i.amount_cents) as total",$pessoaArgs)->groupByRaw("$pessoaSql,$chaveSql")->orderByDesc('total')->get();
  // O quadro "Por pessoa" só aparece para quem lança para outras pessoas ou recebe lançamentos de outra conta.
  $uid=$this->uid($r);$cpf=preg_replace('/\D/','',(string)$r->user()->cpf);
  $temPessoas=$this->visiveis(DB::table('transactions as t')->whereNull('t.deleted_at'),$r)->leftJoin('people as p','p.id','=','t.person_id')
   ->where(fn($w)=>$w->where('t.user_id','<>',$uid)->orWhere(fn($x)=>$x->whereNotNull('t.person_id')->when($cpf!=='',fn($c)=>$c->where(fn($y)=>$y->whereNull('p.cpf')->orWhere('p.cpf','<>',$cpf)))))->exists();
  $byCategory=$this->parcelas($r)->leftJoin('categories as c','c.id','=','t.category_id')->where('t.type','expense')->where('i.due_month',$month.'-01')->selectRaw("COALESCE(c.name,'Sem categoria') as name,SUM(i.amount_cents) as total")->groupByRaw("COALESCE(c.name,'Sem categoria')")->orderByDesc('total')->get();
  $trend=[];for($k=-2;$k<=5;$k++){$ym=\Carbon\CarbonImmutable::parse($month.'-01')->addMonths($k)->format('Y-m');$value=$this->parcelas($r)->where('t.type','expense')->where('i.due_month',$ym.'-01')->sum('i.amount_cents');$trend[]=['month'=>$ym,'total'=>(int)$value];}
  // Lançamentos do mês escolhido (competência): os que começam nele e os recorrentes que caem nele, do mais novo para o mais antigo.
  $mes=$month.'-01';$recent=$this->ocultarDadosDoDono($this->visiveis(Transaction::with(['person','category','creditCard','owner:id,name']),$r,'transactions')->where(fn($q)=>$q->where('start_month',$mes)->orWhere(fn($w)=>$w->where('recurring',true)->whereHas('installments',fn($i)=>$i->where('due_month',$mes))))->orderByRaw('COALESCE(purchase_date,start_month) DESC')->orderByDesc('created_at')->limit(15)->get(),$r);
  return Inertia::render('Dashboard',array_merge($this->references($r),compact('month','totals','byPerson','byCategory','trend','recent','temPessoas')));
 }
 /**
  * Resumo de um mês para o modal do painel (clique na barra da projeção): totais, quanto já foi pago,
  * por categoria, por cartão/forma de pagamento e as parcelas do mês. Cartão de outra conta não aparece.
  */
 public function resumoMes(Request $r){
  $month=(string)$r->query('month');abort_unless(preg_match('/^\d{4}-(0[1-9]|1[0-2])$/',$month),422);$mes=$month.'-01';$uid=$this->uid($r);
  $itens=$this->parcelas($r)->where('i.due_month',$mes)
   ->leftJoin('categories as c','c.id','=','t.category_id')->leftJoin('people as p','p.id','=','t.person_id')->leftJoin('credit_cards as cc','cc.id','=','t.credit_card_id')
   ->selectRaw("i.id,i.number,i.amount_cents,i.paid,i.paid_cents,t.id as transaction_id,t.description,t.type,t.payment_method,t.installments_count,t.recurring,t.user_id,COALESCE(c.name,'Sem categoria') as categoria,".$this->nomePessoa($r)[0]." as pessoa,CASE WHEN t.user_id=? THEN cc.name END as cartao",array_merge($this->nomePessoa($r)[1],[$uid]))
   ->orderBy('t.type')->orderByDesc('i.amount_cents')->get();
  $formas=['credit_card'=>'Crédito','debit_card'=>'Débito','pix'=>'Pix','cash'=>'Dinheiro','transfer'=>'Transferência','boleto'=>'Boleto','other'=>'Outro'];
  $despesas=$itens->where('type','expense');$receitas=$itens->where('type','income');
  $agrupar=fn($l,callable $chave)=>$l->groupBy($chave)->map(fn($g,$nome)=>['name'=>$nome,'total'=>(int)$g->sum('amount_cents'),'qtd'=>$g->count()])->sortByDesc('total')->values();
  return response()->json([
   'month'=>$month,
   'expenses'=>(int)$despesas->sum('amount_cents'),'incomes'=>(int)$receitas->sum('amount_cents'),
   'paid'=>(int)$despesas->sum('paid_cents'),
   'recurring'=>(int)$despesas->where('recurring',true)->sum('amount_cents'),
   'byCategory'=>$agrupar($despesas,fn($i)=>$i->categoria),
   'byPayment'=>$agrupar($despesas,fn($i)=>$i->payment_method==='credit_card'?($i->cartao?:'Cartão de crédito'):($formas[$i->payment_method]??'Outro')),
   'items'=>$itens->map(fn($i)=>['id'=>$i->id,'description'=>$i->description,'type'=>$i->type,'amount_cents'=>(int)$i->amount_cents,'paid'=>(bool)$i->paid,'paid_cents'=>(int)$i->paid_cents,'number'=>(int)$i->number,'installments_count'=>(int)$i->installments_count,'recurring'=>(bool)$i->recurring,'categoria'=>$i->categoria,'pessoa'=>$i->pessoa,'pagamento'=>$i->payment_method==='credit_card'?($i->cartao?:'Crédito'):($formas[$i->payment_method]??'Outro'),'mine'=>(int)$i->user_id===$uid])->values(),
  ]);
 }
 /**
  * Modal do painel ao clicar numa pessoa do quadro "Por pessoa" (GET /painel/pessoa?pessoa=eu|p:<id>&month=AAAA-MM):
  * as parcelas de despesa daquela pessoa no mês e a projeção dela (2 meses antes até 5 depois), como a do painel.
  */
 public function resumoPessoa(Request $r){
  $month=(string)$r->query('month');abort_unless(preg_match('/^\d{4}-(0[1-9]|1[0-2])$/',$month),422);$chave=(string)$r->query('pessoa');
  [$pessoaSql]=$this->nomePessoa($r);$uid=$this->uid($r);$nome='Eu';$pessoaId=null;
  if($chave!=='eu'){abort_unless(preg_match('/^p:([0-9a-f-]{36})$/i',$chave,$m),422);$p=Person::where('user_id',$uid)->findOrFail($m[1]);$nome=$p->name;$pessoaId=$p->id;}
  $base=fn()=>$this->parcelas($r)->leftJoin('people as p','p.id','=','t.person_id')->where('t.type','expense')
   ->when($pessoaId,fn($q)=>$q->where('t.person_id',$pessoaId)->whereRaw("($pessoaSql)<>'Eu'"),fn($q)=>$q->whereRaw("($pessoaSql)='Eu'"));
  $formas=['credit_card'=>'Crédito','debit_card'=>'Débito','pix'=>'Pix','cash'=>'Dinheiro','transfer'=>'Transferência','boleto'=>'Boleto','other'=>'Outro'];
  $itens=$base()->where('i.due_month',$month.'-01')->leftJoin('categories as c','c.id','=','t.category_id')->leftJoin('credit_cards as cc','cc.id','=','t.credit_card_id')->leftJoin('users as u','u.id','=','t.user_id')
   ->selectRaw("i.id,i.number,i.amount_cents,i.paid,i.paid_cents,t.description,t.payment_method,t.installments_count,t.recurring,t.user_id,COALESCE(c.name,'Sem categoria') as categoria,CASE WHEN t.user_id=$uid THEN cc.name END as cartao,u.name as dono")
   ->orderByDesc('i.amount_cents')->get();
  $ini=\Carbon\CarbonImmutable::parse($month.'-01');$meses=[];for($k=-2;$k<=5;$k++)$meses[$ini->addMonths($k)->format('Y-m')]=0;
  foreach($base()->whereBetween('i.due_month',[$ini->subMonths(2)->toDateString(),$ini->addMonths(5)->toDateString()])->selectRaw("to_char(i.due_month,'YYYY-MM') as m,SUM(i.amount_cents) as total")->groupByRaw("to_char(i.due_month,'YYYY-MM')")->get() as $l)$meses[$l->m]=(int)$l->total;
  return response()->json([
   'nome'=>$nome,'pessoa'=>$pessoaId,'month'=>$month,
   'total'=>(int)$itens->sum('amount_cents'),'paid'=>(int)$itens->sum('paid_cents'),
   'trend'=>collect($meses)->map(fn($v,$m)=>['month'=>$m,'total'=>$v])->values(),
   'items'=>$itens->map(fn($i)=>['id'=>$i->id,'description'=>$i->description,'amount_cents'=>(int)$i->amount_cents,'paid'=>(bool)$i->paid,'paid_cents'=>(int)$i->paid_cents,'number'=>(int)$i->number,'installments_count'=>(int)$i->installments_count,'recurring'=>(bool)$i->recurring,'categoria'=>$i->categoria,
    'pagamento'=>$i->payment_method==='credit_card'?($i->cartao?:'Crédito'):($formas[$i->payment_method]??'Outro'),'dono'=>(int)$i->user_id===$uid?null:$i->dono])->values(),
  ]);
 }
 /**
  * Dívidas por pessoa (aba "Dívidas" da tela Pessoas), só despesas e somando as parcelas:
  * - quemMeDeve: o que esta conta lançou para cada Pessoa dela (fora a Pessoa que é a própria usuária);
  * - oQueDevo: o que outras contas lançaram para mim (vínculo por CPF aceito), por conta que lançou.
  * "aberto" é tudo o que falta pagar; "mes" e "proximo" são as parcelas em aberto deste mês e do próximo.
  * Abre no mês atual (conta só as parcelas que vencem nele; ?mes=AAAA-MM escolhe outro) e ?mes=todos soma todos os meses.
  */
 private function dividasPorPessoa(Request $r):array{
  $uid=$this->uid($r);$pedido=(string)$r->query('mes',now()->format('Y-m'));$filtro=preg_match('/^\d{4}-(0[1-9]|1[0-2])$/',$pedido)?$pedido.'-01':null;
  // (padrão: o mês atual; ?mes=todos soma todos os meses)
  $cpf=preg_replace('/\D/','',(string)$r->user()->cpf);
  $mes=now()->startOfMonth()->toDateString();$proximo=now()->startOfMonth()->addMonth()->toDateString();
  // Em aberto = o que falta de cada parcela (considera pagamentos parciais); pago = soma dos pagamentos.
  $somas="SUM(GREATEST(i.amount_cents-i.paid_cents,0)) as aberto,SUM(CASE WHEN i.due_month='$mes' THEN GREATEST(i.amount_cents-i.paid_cents,0) ELSE 0 END) as mes,"
   ."SUM(CASE WHEN i.due_month='$proximo' THEN GREATEST(i.amount_cents-i.paid_cents,0) ELSE 0 END) as proximo,SUM(LEAST(i.paid_cents,i.amount_cents)) as pago,"
   ."COUNT(DISTINCT t.id) as lancamentos,MAX(CASE WHEN NOT i.paid THEN i.due_month END) as ate";
  $item=fn($l)=>['id'=>(string)$l->id,'nome'=>$l->nome,'aberto'=>(int)$l->aberto,'mes'=>(int)$l->mes,'proximo'=>(int)$l->proximo,'pago'=>(int)$l->pago,'lancamentos'=>(int)$l->lancamentos,'ate'=>$l->ate?substr((string)$l->ate,0,10):null];
  $quemMeDeve=$this->parcelas($r)->when($filtro,fn($q)=>$q->where('i.due_month',$filtro))->join('people as p','p.id','=','t.person_id')->where('t.user_id',$uid)->where('t.type','expense')
   ->when($cpf!=='',fn($q)=>$q->where(fn($w)=>$w->whereNull('p.cpf')->orWhere('p.cpf','<>',$cpf)))
   ->selectRaw("p.id,p.name as nome,$somas")->groupBy('p.id','p.name')->orderByDesc('aberto')->orderBy('p.name')->get()->map($item)->values();
  $oQueDevo=$this->parcelas($r)->when($filtro,fn($q)=>$q->where('i.due_month',$filtro))->join('users as u','u.id','=','t.user_id')->where('t.user_id','<>',$uid)->where('t.type','expense')
   ->selectRaw("u.id,u.name as nome,$somas")->groupBy('u.id','u.name')->orderByDesc('aberto')->orderBy('u.name')->get()->map($item)->values();
  return ['quemMeDeve'=>$quemMeDeve,'oQueDevo'=>$oQueDevo,'mes'=>$mes,'proximo'=>$proximo,'filtro'=>$filtro];
 }
 /** Itens por página na lista de lançamentos. */
 private const POR_PAGINA=30;
 /**
  * Lista de lançamentos paginada no servidor (?pagina=). Período, pesquisa (?busca=, na descrição, pessoa,
  * categoria e em quem cadastrou) e tipo (?tipo=expense|income) também são filtrados aqui. O resumo de
  * despesas e receitas soma tudo o que bate com período e pesquisa, não só a página aberta.
  */
 private function listaLancamentos(Request $r):array{
  [$base,$busca,$tipo,$filtroNome]=$this->consultaLista($r);
  $resumo=['expense'=>['total'=>0,'qtd'=>0],'income'=>['total'=>0,'qtd'=>0]];
  foreach((clone $base)->toBase()->selectRaw('type,COUNT(*) as qtd,COALESCE(SUM(amount_cents),0) as total')->groupBy('type')->get() as $l)$resumo[$l->type]=['total'=>(int)$l->total,'qtd'=>(int)$l->qtd];
  if($tipo!=='todos')$base->where('type',$tipo);
  $pagina=$base->with(['person','category','creditCard','financialAccount','installments'=>fn($q)=>$q->orderBy('number'),'installments.payments:id,installment_id,amount_cents,paid_on,notes','owner:id,name'])
   ->orderByRaw('COALESCE(purchase_date,start_month) DESC')->orderByDesc('created_at')->orderBy('id')->paginate(self::POR_PAGINA,['*'],'pagina');
  return ['rows'=>$this->ocultarDadosDoDono($pagina->getCollection(),$r)->values(),'resumo'=>$resumo,'filtros'=>['busca'=>$busca,'tipo'=>$tipo,'pessoa'=>$filtroNome?($r->query('pessoa')?:null):null,'dono'=>$filtroNome&&!$r->query('pessoa')?(int)$r->query('dono'):null,'nome'=>$filtroNome],
   'pagina'=>['atual'=>$pagina->currentPage(),'ultima'=>$pagina->lastPage(),'total'=>$pagina->total(),'de'=>$pagina->firstItem(),'ate'=>$pagina->lastItem()]];
 }
 /**
  * Consulta da lista de lançamentos com os filtros da URL (período, pessoa/dono, pesquisa), sem o tipo e sem paginação.
  * Usada pela lista e por "Marcar como pagos" com todos os lançamentos do filtro.
  * @return array{0:\Illuminate\Database\Eloquent\Builder,1:string,2:string,3:?string}
  */
 private function consultaLista(Request $r):array{
  $busca=trim(mb_substr((string)$r->query('busca'),0,100));$tipo=in_array($r->query('tipo'),['expense','income'],true)?$r->query('tipo'):'todos';
  $base=$this->filtroPeriodo($this->visiveis(Transaction::query(),$r,'transactions'),$r);
  // Vindo de "Dívidas por pessoa": ?pessoa= (Pessoa da própria conta) ou ?dono= (conta que lançou para mim).
  $uid=$this->uid($r);$filtroNome=null;
  if(Str::isUuid((string)$r->query('pessoa'))&&($p=Person::where('user_id',$uid)->find($r->query('pessoa')))){$base->where('transactions.user_id',$uid)->where('person_id',$p->id);$filtroNome=$p->name;}
  elseif(ctype_digit((string)$r->query('dono'))&&(int)$r->query('dono')!==$uid&&($u=User::find((int)$r->query('dono')))){$base->where('transactions.user_id',$u->id);$filtroNome=$u->name;}
  if($busca!==''){$like='%'.addcslashes($busca,'%_\\').'%';$base->where(fn($w)=>$w->where('description','ilike',$like)
   ->orWhereHas('person',fn($q)=>$q->where('name','ilike',$like))->orWhereHas('category',fn($q)=>$q->where('name','ilike',$like))
   ->orWhereHas('owner',fn($q)=>$q->where('name','ilike',$like)));}
  return [$base,$busca,$tipo,$filtroNome];
 }
 /**
  * "Marcar como pagos" da lista de lançamentos (POST /lancamentos/marcar-pagos, com os filtros da lista na query string).
  * Recebe ids (lançamentos marcados na tela) ou todos=1 (todos os do filtro atual). Só lançamentos da própria conta.
  * Quais parcelas: com a lista em um mês (?mes=, ou sem filtro, que é o mês atual), as que vencem nele; em outro
  * período, as em aberto que vencem até o mês atual (as futuras ficam em aberto). Na receita, "pago" = recebido.
  */
 public function marcarPagos(Request $r){
  $data=$r->validate(['ids'=>'array|max:500','ids.*'=>'uuid','todos'=>'boolean']);$uid=$this->uid($r);
  if($r->boolean('todos')){[$q,,$tipo]=$this->consultaLista($r);if($tipo!=='todos')$q->where('type',$tipo);}
  else{abort_if(empty($data['ids']),422,'Selecione ao menos um lançamento.');$q=Transaction::whereIn('id',$data['ids']);}
  $ids=$q->where('transactions.user_id',$uid)->pluck('transactions.id');
  $mes=(string)$r->query('mes');if($mes===''&&!$r->hasAny(['ano','de','ate','periodo']))$mes=now()->format('Y-m');
  $parcelas=Installment::whereIn('transaction_id',$ids)->where('paid',false)
   ->when(preg_match('/^\d{4}-(0[1-9]|1[0-2])$/',$mes),fn($w)=>$w->where('due_month',$mes.'-01'),fn($w)=>$w->where('due_month','<=',now()->startOfMonth()->toDateString()))
   ->limit(5000)->get();
  DB::transaction(function()use($parcelas){$p=app(Pagamentos::class);foreach($parcelas as $i)$p->quitar($i);});
  $n=$parcelas->count();
  return back()->with($n?'success':'error',$n?($n===1?'1 parcela marcada como paga.':"$n parcelas marcadas como pagas."):'Nenhuma parcela em aberto para marcar nesse período.');
 }
 /**
  * Filtro de período da lista de lançamentos: ?mes=AAAA-MM ou ?ano=AAAA pelo mês do lançamento
  * (o de início, que no crédito é a fatura; recorrentes entram nos meses em que caem), ou ?de=&ate=
  * (AAAA-MM-DD) pela data da compra (ou o mês, em lançamentos antigos sem data). Sem filtro, o mês atual; ?periodo=todos mostra tudo.
  */
 private function filtroPeriodo($q,Request $r){
  $intervalo=function($ini,$fim)use($q){return $q->where(fn($w)=>$w->whereBetween('start_month',[$ini,$fim])->orWhere(fn($x)=>$x->where('recurring',true)->whereHas('installments',fn($i)=>$i->whereBetween('due_month',[$ini,$fim]))));};
  if($r->query('periodo')==='todos')return $q;
  $mes=(string)$r->query('mes');if($mes===''&&!$r->hasAny(['ano','de','ate']))$mes=now()->format('Y-m'); // padrão: o mês atual
  if(preg_match('/^\d{4}-(0[1-9]|1[0-2])$/',$mes))return $intervalo($mes.'-01',$mes.'-01');
  if(preg_match('/^\d{4}$/',(string)$r->query('ano')))return $intervalo($r->query('ano').'-01-01',$r->query('ano').'-12-01');
  $de=(string)$r->query('de');$ate=(string)$r->query('ate');$data='/^\d{4}-\d{2}-\d{2}$/';
  if(preg_match($data,$de))$q->whereRaw('COALESCE(purchase_date,start_month) >= ?',[$de]);
  if(preg_match($data,$ate))$q->whereRaw('COALESCE(purchase_date,start_month) <= ?',[$ate]);
  return $q;
 }
 /**
  * Nome da pessoa nos agrupamentos ("Por pessoa"): é "Eu" o lançamento sem pessoa e também o que
  * fala de quem está vendo, ou seja, a Pessoa com o CPF da conta (na própria conta ou cadastrada
  * por outra conta e aceita no vínculo). Espera o join "people as p".
  * @return array{0:string,1:array}
  */
 private function nomePessoa(Request $r):array{
  // Valores no próprio SQL (id inteiro e CPF só com dígitos), sem parâmetros: o PostgreSQL só aceita
  // o GROUP BY pela mesma expressão do SELECT se ela for idêntica, e parâmetros diferentes ($1, $3) não são.
  $uid=$this->uid($r);$cpf=preg_replace('/\D/','',(string)$r->user()->cpf);
  return ["CASE WHEN p.id IS NULL OR p.user_id<>$uid".($cpf!==''?" OR p.cpf='$cpf'":'')." THEN 'Eu' ELSE p.name END",[]];
 }
 /**
  * Visão anual (/anual?ano=AAAA): despesas e receitas mês a mês, despesas por categoria em cada mês
  * (com o total do ano anterior para comparar), por cartão/forma de pagamento, por pessoa e receitas por tipo.
  * Tudo pelas parcelas (due_month), como o painel.
  */
 public function anual(Request $r){
  $ano=(int)$r->query('ano',now()->year);if($ano<2000||$ano>2100)$ano=now()->year;
  $ini="$ano-01-01";$fim="$ano-12-01";$uid=$this->uid($r);
  $meses=array_fill(0,12,['expenses'=>0,'incomes'=>0,'recurring'=>0]);
  foreach($this->parcelas($r)->whereBetween('i.due_month',[$ini,$fim])->selectRaw("EXTRACT(MONTH FROM i.due_month)::int as m,SUM(CASE WHEN t.type='expense' THEN i.amount_cents ELSE 0 END) as e,SUM(CASE WHEN t.type='income' THEN i.amount_cents ELSE 0 END) as rc,SUM(CASE WHEN t.type='expense' AND t.recurring THEN i.amount_cents ELSE 0 END) as fx")->groupByRaw('EXTRACT(MONTH FROM i.due_month)')->get() as $l)$meses[$l->m-1]=['expenses'=>(int)$l->e,'incomes'=>(int)$l->rc,'recurring'=>(int)$l->fx];
  $porCategoria=function(int $a,string $tipo)use($r){return $this->parcelas($r)->leftJoin('categories as c','c.id','=','t.category_id')->where('t.type',$tipo)->whereBetween('i.due_month',["$a-01-01","$a-12-01"])->selectRaw("COALESCE(c.name,'Sem categoria') as nome,EXTRACT(MONTH FROM i.due_month)::int as m,SUM(i.amount_cents) as total")->groupByRaw("COALESCE(c.name,'Sem categoria'),EXTRACT(MONTH FROM i.due_month)")->get();};
  $anterior=$porCategoria($ano-1,'expense')->groupBy('nome')->map(fn($g)=>(int)$g->sum('total'));
  $categorias=$porCategoria($ano,'expense')->groupBy('nome')->map(function($g,$nome)use($anterior){$v=array_fill(0,12,0);foreach($g as $l)$v[$l->m-1]=(int)$l->total;return ['name'=>$nome,'months'=>$v,'total'=>array_sum($v),'previous'=>$anterior[$nome]??0];})->sortByDesc('total')->values();
  $receitas=$porCategoria($ano,'income')->groupBy('nome')->map(fn($g,$nome)=>['name'=>$nome,'total'=>(int)$g->sum('total')])->sortByDesc('total')->values();
  $formas=['credit_card'=>'Crédito','debit_card'=>'Débito','pix'=>'Pix','cash'=>'Dinheiro','transfer'=>'Transferência','boleto'=>'Boleto','other'=>'Outro'];
  $pagamentos=$this->parcelas($r)->leftJoin('credit_cards as cc','cc.id','=','t.credit_card_id')->where('t.type','expense')->whereBetween('i.due_month',[$ini,$fim])->selectRaw("t.payment_method,CASE WHEN t.user_id=$uid THEN cc.name END as cartao,SUM(i.amount_cents) as total")->groupByRaw("t.payment_method,CASE WHEN t.user_id=$uid THEN cc.name END")->get()
   ->groupBy(fn($l)=>$l->payment_method==='credit_card'?($l->cartao?:'Cartão de crédito'):($formas[$l->payment_method]??'Outro'))->map(fn($g,$nome)=>['name'=>$nome,'total'=>(int)$g->sum('total')])->sortByDesc('total')->values();
  [$pessoaSql]=$this->nomePessoa($r);
  $pessoas=$this->parcelas($r)->leftJoin('people as p','p.id','=','t.person_id')->where('t.type','expense')->whereBetween('i.due_month',[$ini,$fim])->selectRaw("$pessoaSql as name,SUM(i.amount_cents) as total")->groupByRaw($pessoaSql)->orderByDesc('total')->get()->map(fn($l)=>['name'=>$l->name,'total'=>(int)$l->total]);
  $anteriorTotal=(int)$this->parcelas($r)->where('t.type','expense')->whereBetween('i.due_month',[($ano-1).'-01-01',($ano-1).'-12-01'])->sum('i.amount_cents');
  return Inertia::render('Anual',['ano'=>$ano,'meses'=>$meses,'categorias'=>$categorias,'receitas'=>$receitas,'pagamentos'=>$pagamentos,'pessoas'=>$pessoas,'anteriorTotal'=>$anteriorTotal]);
 }
 public function manage(Request $request){
  $kind=$request->query('kind','transactions');abort_unless(in_array($kind,['transactions','people','categories','accounts','cards']),404);$uid=$this->uid($request);
  $rows=match($kind){
   'transactions'=>null,
   'people'=>$this->comVinculo(Person::where('user_id',$uid)->orderBy('name')->get(),$uid),
   'categories'=>Category::where('user_id',$uid)->orderBy('name')->get(),
   'accounts'=>FinancialAccount::where('user_id',$uid)->orderBy('name')->get(),
   'cards'=>CreditCard::where('user_id',$uid)->orderBy('name')->get()};
  $lista=$kind==='transactions'?$this->listaLancamentos($request):[];
  // Pessoas abre nas dívidas (quem te deve e o que você deve); ?visao=cadastro mostra o cadastro.
  if($kind==='people'&&$request->query('visao')!=='cadastro')$lista['dividas']=$this->dividasPorPessoa($request);if($kind==='transactions')$rows=$lista['rows'];unset($lista['rows']);
  return Inertia::render('Manage',array_merge($this->references($request),$lista,['kind'=>$kind,'rows'=>$rows,'periodo'=>$request->query('periodo')==='todos'?['todos'=>'1']:($request->hasAny(['mes','ano','de','ate'])?$request->only(['mes','ano','de','ate']):['mes'=>now()->format('Y-m')])]));
 }
 /**
  * Marca as pessoas com CPF cujo dono do CPF já aceitou o vínculo (link_accepted). Não diferencia
  * "sem conta", "pendente" e "removido", para não revelar se um CPF tem conta no sistema.
  */
 private function comVinculo($people,int $uid){$aceitos=DB::table('account_links as l')->join('users as u','u.id','=','l.user_id')->where('l.owner_user_id',$uid)->where('l.status','accepted')->pluck('u.cpf')->filter()->flip();foreach($people as $p)$p->setAttribute('link_accepted',$p->cpf?isset($aceitos[$p->cpf]):null);return $people;}
 private function transactionData(Request $r):array {
  // Pessoa é opcional (sem pessoa = lançamento do próprio usuário); só valem cadastros da própria conta.
  $uid=$this->uid($r);$meu=fn(string $tabela)=>Rule::exists($tabela,'id')->where('user_id',$uid)->whereNull('deleted_at');
  $data=$r->validate(['person_id'=>['nullable',$meu('people')],'category_id'=>['nullable',$meu('categories')],'credit_card_id'=>['nullable',$meu('credit_cards')],'financial_account_id'=>['nullable',$meu('financial_accounts')],'type'=>'required|in:expense,income','payment_method'=>'required|in:credit_card,debit_card,pix,cash,transfer,boleto,other','description'=>'required|string|max:255','amount'=>'required|numeric|decimal:0,2|gt:0|max:999999999','installments_count'=>'required|integer|min:1|max:120','start_month'=>'required|date_format:Y-m-d','notes'=>'nullable|string|max:3000','purchase_date'=>'nullable|date_format:Y-m-d','recurring'=>'boolean','recurring_until'=>'nullable|date_format:Y-m-d']);
  // Recorrente (todo mês): o valor é o de cada mês e não há parcelas; recurring_until vazio = sem fim.
  $data['recurring']=(bool)($data['recurring']??false);if($data['recurring'])$data['installments_count']=1;
  $amount=round((float)$data['amount']*100);$data['amount_cents']=(int)$amount;unset($data['amount']);if($data['amount_cents']<=0)throw \Illuminate\Validation\ValidationException::withMessages(['amount'=>'Informe um valor maior que zero.']);
  if($data['type']==='income'&&$data['installments_count']>1)throw \Illuminate\Validation\ValidationException::withMessages(['installments_count'=>'Receitas não podem ser parceladas nesta versão.']);
  // Receita: tipo de receita obrigatório (Salário, Pensão, PJ...) e só formas de recebimento (sem cartão).
  if($data['type']==='income'&&!($data['category_id']??null))throw \Illuminate\Validation\ValidationException::withMessages(['category_id'=>'Selecione o tipo de receita.']);
  if($data['type']==='income'&&in_array($data['payment_method'],['credit_card','debit_card'],true))throw \Illuminate\Validation\ValidationException::withMessages(['payment_method'=>'Selecione como a receita foi recebida (Pix, transferência, dinheiro, boleto ou outro).']);
  if(($data['category_id']??null)&&Category::whereKey($data['category_id'])->value('type')!==$data['type'])throw \Illuminate\Validation\ValidationException::withMessages(['category_id'=>$data['type']==='income'?'Selecione um tipo de receita.':'Selecione uma categoria de despesa.']);
  if($data['payment_method']==='credit_card'&&!($data['credit_card_id']??null))throw \Illuminate\Validation\ValidationException::withMessages(['credit_card_id'=>'Selecione um cartão de crédito.']);
  $data['credit_card_id']=$data['payment_method']==='credit_card'?($data['credit_card_id']??null):null;
  $data['person_id']=$data['person_id']??null;$data['start_month']=substr($data['start_month'],0,7).'-01';
  $data['recurring_until']=$data['recurring']&&($data['recurring_until']??null)?substr($data['recurring_until'],0,7).'-01':null;
  if($data['recurring_until']&&$data['recurring_until']<$data['start_month'])throw \Illuminate\Validation\ValidationException::withMessages(['recurring_until'=>'O último mês precisa ser igual ou depois do mês de início.']);
  return $data;
 }
 /**
  * Cria o lançamento. Com quitar_anteriores (padrão do formulário), as parcelas/meses de antes do mês atual
  * já entram pagos (na receita, recebidos): quem lança algo antigo normalmente já pagou aquilo.
  */
 public function storeTransaction(Request $r,InstallmentService $service){$data=$this->transactionData($r)+['user_id'=>$this->uid($r)];$quitar=$r->boolean('quitar_anteriores');DB::transaction(function()use($data,$service,$quitar){$row=Transaction::create($data);$service->rebuild($row);Audit::write('create','transactions',$row->id,null,$row->toArray());
  if($quitar)foreach($row->installments()->where('paid',false)->where('due_month','<',now()->startOfMonth()->toDateString())->get() as $i)app(Pagamentos::class)->quitar($i);});return back()->with('success','Lançamento cadastrado.');}
 public function updateTransaction(Request $r,Transaction $transaction,InstallmentService $service){$this->meu($r,$transaction);$data=$this->transactionData($r);if(!($transaction->recurring&&$data['recurring'])&&$transaction->installments()->where('paid_cents','>',0)->exists())return back()->withErrors(['amount'=>$transaction->recurring?'Este lançamento recorrente já tem meses com pagamento e não pode deixar de ser recorrente. Para parar, use Encerrar em Assinaturas.':'Não é possível alterar um lançamento com parcelas pagas (ou pagas em parte). Desfaça os pagamentos antes.']);DB::transaction(function()use($transaction,$data,$service){$old=$transaction->toArray();$transaction->update($data);$service->rebuild($transaction);Audit::write('update','transactions',$transaction->id,$old,$transaction->fresh()->toArray());});return back()->with('success','Lançamento alterado.');}
 public function destroyTransaction(Request $r,Transaction $transaction){$this->meu($r,$transaction);if($transaction->installments()->where('paid_cents','>',0)->exists())return back()->withErrors(['delete'=>$transaction->recurring?'Este lançamento recorrente já tem meses com pagamento. Para parar, use Encerrar em Assinaturas.':'Não é possível excluir um lançamento com parcelas pagas (ou pagas em parte). Desfaça os pagamentos antes.']);DB::transaction(function()use($transaction){$old=$transaction->toArray();$transaction->delete();Audit::write('delete','transactions',$transaction->id,$old,null);});return back()->with('success','Lançamento excluído.');}
 /** Marcar como paga (quita o que falta) ou desmarcar (estorna todos os pagamentos da parcela). */
 public function paid(Request $r,Installment $installment,Pagamentos $pagamentos){$this->minhaParcela($r,$installment);$r->validate(['paid'=>'required|boolean']);
  $r->boolean('paid')?$pagamentos->quitar($installment):$pagamentos->estornar($installment);return back()->with('success','Parcela atualizada.');}
 /** Pagamento parcial de uma parcela (POST /parcelas/{id}/pagamentos): valor em reais e data opcional. */
 public function pagamentoParcial(Request $r,Installment $installment,Pagamentos $pagamentos){$this->minhaParcela($r,$installment);
  $data=$r->validate(['valor'=>'required|numeric|decimal:0,2|gt:0','data'=>'nullable|date_format:Y-m-d|before_or_equal:today','obs'=>'nullable|string|max:255'],['valor.gt'=>'Informe um valor maior que zero.','data.before_or_equal'=>'A data do pagamento não pode ser no futuro.']);
  $centavos=(int)round((float)$data['valor']*100);$falta=$installment->restanteCents();
  if($falta<=0)return back()->withErrors(['valor'=>'Esta parcela já está paga.']);
  if($centavos>$falta)return back()->withErrors(['valor'=>'O valor é maior do que falta pagar ('.number_format($falta/100,2,',','.').').']);
  $pagamentos->registrar($installment,$centavos,$data['data']??null,'app',null,$data['obs']??null);
  return back()->with('success',$installment->fresh()->paid?'Parcela quitada.':'Pagamento parcial registrado.');}
 private function minhaParcela(Request $r,Installment $i):void{abort_unless((int)Transaction::withTrashed()->whereKey($i->transaction_id)->value('user_id')===$this->uid($r),404);}
 private function model(string $kind){return match($kind){'people'=>Person::class,'categories'=>Category::class,'accounts'=>FinancialAccount::class,'cards'=>CreditCard::class,default=>abort(404)};}
 private function fields(Request $r,string $kind,?string $id=null):array{$uid=$this->uid($r);if($kind==='people')$r->merge(['cpf'=>Cpf::normalizar($r->input('cpf'))]);return match($kind){
  'people'=>$r->validate(['name'=>['required','string','max:120',Rule::unique('people','name')->where('user_id',$uid)->ignore($id)],'cpf'=>['nullable',Rule::unique('people','cpf')->where('user_id',$uid)->ignore($id),function(string $a,mixed $v,\Closure $fail){if(!Cpf::valido((string)$v))$fail('Informe um CPF válido.');}],'active'=>'boolean'],['cpf.unique'=>'Você já cadastrou uma pessoa com este CPF.','name.unique'=>'Você já cadastrou uma pessoa com este nome.']),
  'categories'=>$r->validate(['name'=>['required','string','max:100',Rule::unique('categories','name')->where('user_id',$uid)->where('type',$r->input('type'))->ignore($id)],'type'=>'required|in:expense,income','color'=>'nullable|regex:/^#[0-9a-fA-F]{6}$/'],['name.unique'=>'Você já tem uma categoria com este nome.']),
  'accounts'=>$r->validate(['name'=>'required|string|max:120','type'=>'required|in:checking,savings,cash,wallet','opening_balance_cents'=>'nullable|integer']),
  'cards'=>$r->validate(['name'=>'required|string|max:120','last_four'=>'nullable|digits:4','closing_day'=>'nullable|integer|between:1,28','due_day'=>'nullable|integer|between:1,28','limit_cents'=>'nullable|integer|min:0']),
  default=>abort(404)};}
 public function storeReference(Request $r,string $kind){$class=$this->model($kind);$data=$this->fields($r,$kind)+['user_id'=>$this->uid($r)];DB::transaction(function()use($class,$data,$kind){$row=$class::create($data);Audit::write('create',$kind,$row->id,null,$row->toArray());});return back()->with('success','Cadastro realizado.');}
 public function updateReference(Request $r,string $kind,string $id){$class=$this->model($kind);$row=$class::where('user_id',$this->uid($r))->findOrFail($id);$data=$this->fields($r,$kind,$id);DB::transaction(function()use($row,$data,$kind){$old=$row->toArray();$row->update($data);Audit::write('update',$kind,$row->id,$old,$row->fresh()->toArray());});return back()->with('success','Cadastro atualizado.');}
 public function destroyReference(Request $r,string $kind,string $id){$class=$this->model($kind);$row=$class::where('user_id',$this->uid($r))->findOrFail($id);try{DB::transaction(function()use($row,$kind){$old=$row->toArray();$row->delete();Audit::write('delete',$kind,$row->id,$old,null);});}catch(\Illuminate\Database\QueryException $e){return back()->withErrors(['delete'=>'Este cadastro está em uso e não pode ser excluído.']);}return back()->with('success','Cadastro excluído.');}
 public function audit(){return Inertia::render('Audit',['logs'=>DB::table('audit_logs')->orderByDesc('id')->limit(200)->get(),'syncRuns'=>DB::table('sync_runs')->orderByDesc('id')->limit(15)->get(),'conflicts'=>DB::table('sync_conflicts')->whereNull('resolved_at')->orderByDesc('id')->limit(30)->get(),'dbChanges'=>DB::table('database_change_logs')->orderByDesc('id')->limit(100)->get()]);}
}
