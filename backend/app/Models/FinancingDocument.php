<?php

namespace App\Models;

use App\Models\Concerns\RecordsActivity;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinancingDocument extends Model
{
    use RecordsActivity, HasFactory;

    protected $fillable = [
        'application_id',
        'file_path',
        'doc_type',
        'verified',
    ];

    protected $casts = [
        'verified' => 'boolean',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(FinancingApplication::class, 'application_id');
    }
}
