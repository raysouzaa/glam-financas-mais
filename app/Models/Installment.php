<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
/**
 * Parcela (ou mês, no recorrente). paid_cents = soma dos pagamentos ativos; paid = quitada (paid_cents >= amount_cents).
 * Pagamentos só pelo App\Services\Pagamentos, que mantém os dois campos coerentes.
 */
class Installment extends Model {protected $fillable=['transaction_id','number','due_month','amount_cents','paid','paid_at','paid_cents'];protected function casts():array{return ['due_month'=>'date:Y-m-d','paid'=>'boolean','paid_cents'=>'integer','amount_cents'=>'integer'];}
 public function payments(){return $this->hasMany(InstallmentPayment::class)->orderBy('paid_on')->orderBy('created_at');}
 public function transaction(){return $this->belongsTo(Transaction::class);}
 /** Quanto falta pagar desta parcela. */
 public function restanteCents():int{return max(0,(int)$this->amount_cents-(int)$this->paid_cents);}
}
