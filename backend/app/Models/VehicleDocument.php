<?php

namespace App\Models;

use App\Models\Concerns\RecordsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A file kept with a car: OR/CR, deed of sale from the previous owner, insurance, and so on.
 * Stored privately (never under /storage); staff open it through an endpoint that logs the view.
 */
class VehicleDocument extends Model
{
    use RecordsActivity;

    public const TYPES = [
        'or_cr' => 'OR/CR',
        'deed_of_sale' => 'Deed of sale (previous owner)',
        'insurance' => 'Insurance',
        'emission' => 'Emission test',
        'other' => 'Other',
    ];

    protected $fillable = ['vehicle_id', 'type', 'label', 'file_path', 'original_name', 'mime', 'size', 'expires_on', 'uploaded_by'];

    protected $hidden = ['file_path'];

    protected $casts = ['expires_on' => 'date:Y-m-d'];

    protected array $activityIgnore = ['file_path'];

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function activityLabel(): string
    {
        $car = $this->vehicle;

        return (self::TYPES[$this->type] ?? 'Document').' document "'.$this->original_name.'"'.($car ? " of {$car->stock_number}" : '');
    }
}
