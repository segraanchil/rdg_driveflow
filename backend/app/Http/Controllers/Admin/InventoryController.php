<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Ceo\MarginSettingController;
use App\Http\Controllers\Controller;
use App\Models\IntendedOwner;
use App\Models\Reservation;
use App\Models\Vehicle;
use App\Models\VehicleMedia;
use App\Support\ImageShrinker;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Inventory management with automated 10-18% margin calculation and vehicle media. Admin only. */
class InventoryController extends Controller
{
    private const TRANSMISSIONS = ['Automatic', 'Manual', 'CVT'];

    private const FUEL_TYPES = ['Gasoline', 'Diesel', 'Hybrid', 'Electric'];

    public function index(Request $request)
    {
        Reservation::expireOverdue();

        $like = fn (string $value) => '%'.addcslashes($value, '%_\\').'%';

        $vehicles = Vehicle::query()
            ->with('media')
            ->withCount([
                'media as frames_count' => fn ($q) => $q->where('type', VehicleMedia::TYPE_360_FRAME),
                'media as photos_count' => fn ($q) => $q->where('type', VehicleMedia::TYPE_PHOTO),
            ])
            ->when($request->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('make', 'like', $like($request->string('q')))
                ->orWhere('model', 'like', $like($request->string('q')))
                ->orWhere('plate_number', 'like', $like($request->string('q')))
                ->orWhere('stock_number', 'like', $like($request->string('q')))))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->latest()
            ->paginate(50);

        $vehicles->getCollection()->each->makeVisible(Vehicle::STAFF_FIELDS);

        return response()->json([
            ...$vehicles->toArray(),
            'status_counts' => Vehicle::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
        ]);
    }

    public function show(Vehicle $vehicle)
    {
        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS));
    }

    public function store(Request $request)
    {
        $data = $this->validated($request, true);
        $photos = $request->file('photos', []);
        $mediaType = $request->input('media_type', VehicleMedia::TYPE_360_FRAME);
        unset($data['photos'], $data['media_type']);

        $data['repair_fees'] ??= 0;
        $data['margin_percent'] ??= MarginSettingController::current(); // CEO's global margin by default
        $data['selling_price'] = Vehicle::priceFor($data['acquisition_cost'], $data['repair_fees'], $data['margin_percent']);
        $data['status'] ??= Vehicle::STATUS_AVAILABLE;
        $data['last_updated'] = now();

        $vehicle = Vehicle::create($data);
        // The repair amount typed when adding the car becomes its first itemized expense.
        if ((float) $data['repair_fees'] > 0) {
            $vehicle->expenses()->create(['category' => 'repair', 'description' => 'Repairs & reconditioning', 'amount' => $data['repair_fees'], 'created_by' => $request->user()->id]);
        }
        $this->storePhotos($vehicle, $photos, $mediaType);

        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS), 201);
    }

    public function update(Request $request, Vehicle $vehicle)
    {
        $data = $this->validated($request, false, $vehicle);
        $photos = $request->file('photos', []);
        $mediaType = $request->input('media_type', VehicleMedia::TYPE_360_FRAME);
        unset($data['photos'], $data['media_type']);
        // After a car is added, its repair total comes from its itemized expenses (VehicleRecordsController).
        unset($data['repair_fees']);

        // Sold: cost and margin are part of the sale's profit and can't change.
        if ($vehicle->isCostLocked()) {
            foreach (['acquisition_cost', 'margin_percent'] as $field) {
                if (array_key_exists($field, $data) && $data[$field] !== null && (float) $data[$field] !== (float) $vehicle->{$field}) {
                    throw ValidationException::withMessages([$field => ['This car is sold, so its cost and margin are locked.']]);
                }
            }
        }
        if (array_key_exists('margin_percent', $data) && $data['margin_percent'] === null) {
            unset($data['margin_percent']);
        }

        // Reserved/sold status is driven by reservations and sales, not set by hand.
        if (isset($data['status']) && in_array($vehicle->status, [Vehicle::STATUS_RESERVED, Vehicle::STATUS_SOLD], true) && $data['status'] !== $vehicle->status) {
            throw ValidationException::withMessages(['status' => ["This car is {$vehicle->status}; its status changes through the reservation or sale, not here."]]);
        }

        // A car bought from a seller goes live only through publish(): inspection + real 360° photos first.
        if (isset($data['status']) && $vehicle->status === Vehicle::STATUS_FOR_INSPECTION && $data['status'] !== $vehicle->status) {
            throw ValidationException::withMessages(['status' => ['This car is waiting for inspection. Inspect it, upload its 360° photos, then use “Publish to showroom”.']]);
        }

        $vehicle->fill($data);

        if ($vehicle->isDirty(['acquisition_cost', 'repair_fees', 'margin_percent'])) {
            $vehicle->selling_price = Vehicle::priceFor($vehicle->acquisition_cost, $vehicle->repair_fees, $vehicle->margin_percent);
        }

        $vehicle->last_updated = now();
        $vehicle->save();

        $this->storePhotos($vehicle, $photos, $mediaType);

        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS));
    }

    /**
     * Guided 360° capture upload (Admin → Inventory → Capture 360°). The phone sends the frames in
     * small batches; the first batch has `replace` set, which removes the car's previous set of the
     * same kind so a re-shoot never mixes old and new angles.
     */
    public function capture(Request $request, Vehicle $vehicle)
    {
        $data = $request->validate([
            'kind' => ['required', Rule::in(['exterior', 'interior'])],
            'replace' => ['nullable', 'boolean'],
            'frames' => ['required', 'array', 'min:1', 'max:12'],
            'frames.*' => ['file', 'image', 'max:10240'],
        ]);
        $type = $data['kind'] === 'exterior' ? VehicleMedia::TYPE_360_FRAME : VehicleMedia::TYPE_INTERIOR_FRAME;

        if ($request->boolean('replace')) {
            foreach ($vehicle->media()->where('type', $type)->where('is_sample', false)->get() as $old) {
                Storage::disk('public')->delete($old->file_path);
                $old->delete();
            }
        }

        $this->storePhotos($vehicle, $request->file('frames', []), $type);
        $vehicle->update(['last_updated' => now()]);

        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS));
    }

    /**
     * Puts a car bought through Sell Your Car on the public showroom, once staff confirm they
     * inspected it in person and it has real (non-sample) exterior 360° frames.
     */
    public function publish(Request $request, Vehicle $vehicle)
    {
        $request->validate(['inspected' => ['accepted']], ['inspected.accepted' => 'Confirm that the car was inspected in person.']);

        if ($vehicle->status !== Vehicle::STATUS_FOR_INSPECTION) {
            throw ValidationException::withMessages(['status' => ['Only cars waiting for inspection can be published here.']]);
        }
        $frames = $vehicle->media()->where('type', VehicleMedia::TYPE_360_FRAME)->where('is_sample', false)->count();
        if ($frames < Vehicle::MIN_FRAMES_TO_PUBLISH) {
            throw ValidationException::withMessages(['photos' => ['Upload at least '.Vehicle::MIN_FRAMES_TO_PUBLISH." exterior 360° frames first (this car has {$frames})."]]);
        }

        $vehicle->update([
            'status' => Vehicle::STATUS_AVAILABLE,
            'inspected_at' => now(),
            'inspected_by' => $request->user()->id,
            'last_updated' => now(),
        ]);

        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS));
    }

    public function destroy(Vehicle $vehicle)
    {
        // Deleting a sold car would cascade-delete its sale, invoice and legal documents.
        if ($vehicle->sales()->exists()) {
            throw ValidationException::withMessages(['vehicle' => ['This car has a recorded sale, so it can’t be deleted. Its sale and documents must stay on file.']]);
        }
        if ($vehicle->reservations()->whereIn('status', [Reservation::STATUS_PENDING, Reservation::STATUS_VERIFIED])->exists()) {
            throw ValidationException::withMessages(['vehicle' => ['This car has an active reservation. Reject or finish it first.']]);
        }

        foreach ($vehicle->media as $media) {
            Storage::disk('public')->delete($media->file_path);
        }
        IntendedOwner::where('vehicle_id', $vehicle->id)->get()->each->delete(); // with their license photos
        $vehicle->delete();

        return response()->json(null, 204);
    }

    /** Removes one photo / 360 frame. */
    public function destroyMedia(Vehicle $vehicle, VehicleMedia $media)
    {
        abort_unless($media->vehicle_id === $vehicle->id, 404);
        Storage::disk('public')->delete($media->file_path);
        $media->delete();
        $vehicle->update(['last_updated' => now()]);

        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS));
    }

    /** Saves a new display order (and optionally the type) for a vehicle's media. */
    public function reorderMedia(Request $request, Vehicle $vehicle)
    {
        $data = $request->validate([
            'items' => ['required', 'array'],
            'items.*.id' => ['required', 'integer'],
            'items.*.type' => ['nullable', Rule::in(VehicleMedia::TYPES)],
        ]);

        foreach (array_values($data['items']) as $i => $item) {
            $vehicle->media()->whereKey($item['id'])->update(array_filter([
                'sort_order' => $i + 1,
                'type' => $item['type'] ?? null,
            ]));
        }
        $vehicle->update(['last_updated' => now()]);

        return response()->json($vehicle->load('media')->makeVisible(Vehicle::STAFF_FIELDS));
    }

    private function validated(Request $request, bool $creating, ?Vehicle $vehicle = null): array
    {
        $required = $creating ? 'required' : 'sometimes';
        $statuses = [Vehicle::STATUS_AVAILABLE, Vehicle::STATUS_UNDER_REPAIR, Vehicle::STATUS_RESERVED, Vehicle::STATUS_SOLD];
        // A car bought from a seller stays "for inspection" until publish(): its edit form sends that
        // status back unchanged with every save and upload, so accept it for that car only.
        if ($vehicle?->status === Vehicle::STATUS_FOR_INSPECTION) {
            $statuses[] = Vehicle::STATUS_FOR_INSPECTION;
        }

        $data = $request->validate([
            'make' => [$required, 'string', 'max:60'],
            'model' => [$required, 'string', 'max:60'],
            'year' => [$required, 'integer', 'min:1980', 'max:'.(now()->year + 1)],
            'acquired_year' => ['sometimes', 'nullable', 'integer', 'min:1950', 'max:'.now()->year],
            'mileage' => [$required, 'integer', 'min:0'],
            'acquisition_cost' => [$required, 'numeric', 'min:0'],
            'repair_fees' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'margin_percent' => ['sometimes', 'nullable', 'numeric', 'min:10', 'max:18'],
            'status' => ['sometimes', Rule::in($statuses)],
            'transmission' => ['sometimes', 'nullable', Rule::in(self::TRANSMISSIONS)],
            'fuel_type' => ['sometimes', 'nullable', Rule::in(self::FUEL_TYPES)],
            'body_type' => ['sometimes', 'nullable', 'string', 'max:30'],
            'color' => ['sometimes', 'nullable', 'string', 'max:40'],
            'engine' => ['sometimes', 'nullable', 'string', 'max:30'],
            'seats' => ['sometimes', 'nullable', 'integer', 'min:2', 'max:20'],
            'drivetrain' => ['sometimes', 'nullable', Rule::in(['FWD', 'RWD', 'AWD', '4x2', '4x4'])],
            'features' => ['sometimes', 'nullable', 'string', 'max:3000'],
            'description' => ['sometimes', 'nullable', 'string', 'max:3000'],
            'plate_number' => ['sometimes', 'nullable', 'string', 'max:20'],
            'engine_number' => ['sometimes', 'nullable', 'string', 'max:40'],
            'chassis_number' => ['sometimes', 'nullable', 'string', 'max:40'],
            'registration_expiry' => ['sometimes', 'nullable', 'date'],
            // Sent as tags[]; a single empty "tags" clears them.
            'tags' => ['sometimes', 'nullable', 'array', 'max:'.Vehicle::MAX_TAGS],
            'tags.*' => ['nullable', 'string', 'max:'.Vehicle::MAX_TAG_LENGTH],
            'media_type' => ['sometimes', Rule::in(VehicleMedia::TYPES)],
            // Videos: MP4/WebM/MOV up to 50 MB each; everything else is an image up to 10 MB.
            'photos.*' => $request->input('media_type') === VehicleMedia::TYPE_VIDEO
                ? ['nullable', 'file', 'mimetypes:video/mp4,video/webm,video/quicktime', 'max:51200']
                : ['nullable', 'image', 'max:10240'],
        ], [
            'tags.max' => 'Use up to '.Vehicle::MAX_TAGS.' tags.',
            'tags.*.max' => 'Keep each tag to '.Vehicle::MAX_TAG_LENGTH.' characters.',
        ]);

        if (array_key_exists('tags', $data)) {
            $data['tags'] = Vehicle::cleanTags($data['tags']);
        }

        return $data;
    }

    /** Appends uploaded images in order, after any existing media. */
    private function storePhotos(Vehicle $vehicle, array $photos, string $type): void
    {
        if (empty($photos)) {
            return;
        }

        // Real photos replace the generated sample showroom for this car (a video doesn't).
        foreach ($type === VehicleMedia::TYPE_VIDEO ? [] : $vehicle->media()->where('is_sample', true)->get() as $sample) {
            Storage::disk('public')->delete($sample->file_path);
            $sample->delete();
        }

        $nextOrder = (int) $vehicle->media()->max('sort_order') + 1;

        foreach (array_values($photos) as $i => $photo) {
            $stored = $photo->store($type === VehicleMedia::TYPE_VIDEO ? 'uploads/vehicle_videos' : 'uploads/vehicle_media', 'public');
            VehicleMedia::create([
                'vehicle_id' => $vehicle->id,
                'file_path' => $type === VehicleMedia::TYPE_VIDEO ? $stored : ImageShrinker::shrinkStored($stored),
                'type' => $type,
                'sort_order' => $nextOrder + $i,
            ]);
        }
    }
}
