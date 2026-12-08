<?php

namespace App\Models;

use App\Models\Concerns\RecordsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * One cost spent on a car after buying it (repairs, parts, registration, …). The car's repair_fees
 * is the total of its expenses and feeds its selling price. Removed expenses are soft-deleted,
 * and every change is in the activity log with the old amount.
 */
class VehicleExpense extends Model
{
    use RecordsActivity, SoftDeletes;

    public const CATEGORIES = [
        'repair' => 'Repairs & reconditioning',
        'parts' => 'Parts',
        'detailing' => 'Detailing & cleaning',
        'registration' => 'Registration & LTO fees',
        'transfer' => 'Transfer of ownership',
        'transport' => 'Towing & transport',
        'other' => 'Other',
    ];

    protected $fillable = ['vehicle_id', 'category', 'description', 'amount', 'incurred_on', 'created_by'];

    protected $casts = [
        'amount' => 'decimal:2',
        'incurred_on' => 'date:Y-m-d',
    ];

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function activityLabel(): string
    {
        $car = $this->vehicle;

        return (self::CATEGORIES[$this->category] ?? 'Expense').' expense of ₱'.number_format((float) $this->amount, 2)
            .($car ? " on {$car->stock_number}" : '');
    }
}
