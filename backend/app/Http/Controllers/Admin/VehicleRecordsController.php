<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Models\VehicleExpense;
use App\Support\Activity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * A car's records in Admin → Inventory: itemized expenses (locked once sold), its documents
 * (OR/CR, deed of sale, …) and its change history from the activity log. Admin only.
 */
class VehicleRecordsController extends Controller
{
    public function show(Vehicle $vehicle)
    {
        return response()->json($this->records($vehicle));
    }

    public function storeExpense(Request $request, Vehicle $vehicle)
    {
        $this->ensureUnlocked($vehicle);
        $data = $this->expenseData($request);
        $vehicle->expenses()->create($data + ['created_by' => $request->user()->id]);
        $vehicle->syncCosts();

        return response()->json($this->records($vehicle), 201);
    }

    public function updateExpense(Request $request, Vehicle $vehicle, VehicleExpense $expense)
    {
        abort_unless($expense->vehicle_id === $vehicle->id, 404);
        $this->ensureUnlocked($vehicle);
        $expense->update($this->expenseData($request));
        $vehicle->syncCosts();

        return response()->json($this->records($vehicle));
    }

    public function destroyExpense(Vehicle $vehicle, VehicleExpense $expense)
    {
        abort_unless($expense->vehicle_id === $vehicle->id, 404);
        $this->ensureUnlocked($vehicle);
        $expense->delete(); // soft delete: stays on file and in the history
        $vehicle->syncCosts();

        return response()->json($this->records($vehicle));
    }

    public function storeDocument(Request $request, Vehicle $vehicle)
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(array_keys(VehicleDocument::TYPES))],
            'label' => ['nullable', 'string', 'max:120'],
            'expires_on' => ['nullable', 'date'],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
        ], ['file.mimes' => 'Upload a PDF or a photo (JPG, PNG).', 'file.max' => 'The file can be up to 10 MB.']);

        $file = $request->file('file');
        $vehicle->documents()->create([
            'type' => $data['type'],
            'label' => $data['label'] ?? null,
            'expires_on' => $data['expires_on'] ?? null,
            'file_path' => $file->store("vehicle_documents/{$vehicle->id}", 'local'),
            'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'uploaded_by' => $request->user()->id,
        ]);

        // The OR/CR's expiry is the car's registration expiry, unless one was set by hand already.
        if ($data['type'] === 'or_cr' && ! empty($data['expires_on'])) {
            $vehicle->update(['registration_expiry' => $data['expires_on']]);
        }

        return response()->json($this->records($vehicle), 201);
    }

    /** Opens a document; every view is logged (who opened which file, when). */
    public function document(Vehicle $vehicle, VehicleDocument $document)
    {
        abort_unless($document->vehicle_id === $vehicle->id, 404);
        abort_unless(Storage::disk('local')->exists($document->file_path), 404);
        Activity::log(ActivityLog::VIEWED, "Opened {$document->activityLabel()}", $document);

        return Storage::disk('local')->response($document->file_path, $document->original_name);
    }

    public function destroyDocument(Vehicle $vehicle, VehicleDocument $document)
    {
        abort_unless($document->vehicle_id === $vehicle->id, 404);
        Storage::disk('local')->delete($document->file_path);
        $document->delete();

        return response()->json($this->records($vehicle));
    }

    private function records(Vehicle $vehicle): array
    {
        $vehicle->refresh();
        $expenseIds = VehicleExpense::withTrashed()->where('vehicle_id', $vehicle->id)->pluck('id');
        $documentIds = VehicleDocument::where('vehicle_id', $vehicle->id)->pluck('id');

        $history = ActivityLog::with('user:id,name,role')
            ->where(fn ($q) => $q
                ->where(fn ($w) => $w->where('subject_type', 'Vehicle')->where('subject_id', $vehicle->id))
                ->orWhere(fn ($w) => $w->where('subject_type', 'VehicleExpense')->whereIn('subject_id', $expenseIds))
                ->orWhere(fn ($w) => $w->where('subject_type', 'VehicleDocument')->whereIn('subject_id', $documentIds)))
            ->latest('id')->take(100)->get();

        return [
            'cost_locked' => $vehicle->isCostLocked(),
            'acquisition_cost' => $vehicle->acquisition_cost,
            'repair_fees' => $vehicle->repair_fees,
            'margin_percent' => $vehicle->margin_percent,
            'selling_price' => $vehicle->selling_price,
            'registration_expiry' => $vehicle->registration_expiry?->toDateString(),
            'expenses' => $vehicle->expenses()->with('creator:id,name')->get(),
            'documents' => $vehicle->documents()->with('uploader:id,name')->get(),
            'history' => $history,
            'categories' => VehicleExpense::CATEGORIES,
            'document_types' => VehicleDocument::TYPES,
        ];
    }

    private function expenseData(Request $request): array
    {
        return $request->validate([
            'category' => ['required', Rule::in(array_keys(VehicleExpense::CATEGORIES))],
            'description' => ['nullable', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:1', 'max:99999999'],
            'incurred_on' => ['nullable', 'date', 'before_or_equal:today'],
        ]);
    }

    private function ensureUnlocked(Vehicle $vehicle): void
    {
        if ($vehicle->isCostLocked()) {
            throw ValidationException::withMessages(['vehicle' => ['This car is sold, so its costs are locked. They’re part of the sale’s profit and can’t change.']]);
        }
    }
}
