<?php

namespace App\Models;

use App\Models\Concerns\RecordsActivity;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExpansionFundLedger extends Model
{
    use RecordsActivity, HasFactory;

    protected $table = 'expansion_fund_ledger';

    protected $fillable = [
        'sale_id',
        'amount',
        'running_balance',
        'entry_date',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'running_balance' => 'decimal:2',
        'entry_date' => 'date:Y-m-d',
    ];

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }
}
