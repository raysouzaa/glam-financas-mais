<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Um pagamento (total ou parcial) de uma parcela. Estorno = soft delete. Ver App\Services\Pagamentos. */
class InstallmentPayment extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = ['installment_id', 'user_id', 'amount_cents', 'paid_on', 'origin', 'notes'];

    protected function casts(): array
    {
        return ['paid_on' => 'date:Y-m-d', 'amount_cents' => 'integer'];
    }

    public function installment()
    {
        return $this->belongsTo(Installment::class);
    }
}
