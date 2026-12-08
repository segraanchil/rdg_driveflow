<?php

namespace App\Models\Concerns;

use App\Models\ActivityLog;
use App\Support\Activity;
use Illuminate\Support\Str;

/**
 * Adds a model to the audit trail: every create, change and delete is written to activity_logs with
 * who did it and the values before and after, so an original amount is never lost.
 * A model can set $activityIgnore (fields not worth logging) and $activityMasked (logged as
 * "changed" without the values, e.g. passwords), and override activityLabel().
 */
trait RecordsActivity
{
    /** Bookkeeping fields that never matter to the trail. */
    private static array $activityNoise = ['created_at', 'updated_at', 'last_updated', 'remember_token'];

    public static function bootRecordsActivity(): void
    {
        static::created(fn ($model) => $model->writeActivity(ActivityLog::CREATED, $model->activityValues($model->getAttributes())));

        static::updated(function ($model) {
            $changes = [];
            foreach ($model->getChanges() as $field => $new) {
                if ($model->activityIgnored($field)) {
                    continue;
                }
                $changes[$field] = in_array($field, $model->activityMasked ?? [], true)
                    ? ['old' => '(hidden)', 'new' => '(changed)']
                    : ['old' => $model->getOriginal($field), 'new' => $new];
            }
            if ($changes) {
                $model->writeActivity(ActivityLog::UPDATED, $changes);
            }
        });

        static::deleted(fn ($model) => $model->writeActivity(ActivityLog::DELETED, $model->activityValues($model->getOriginal())));
    }

    /** "2019 Toyota Vios (RDG-0003)", "Reservation #12", … */
    public function activityLabel(): string
    {
        return Str::headline(class_basename($this)).' #'.$this->getKey();
    }

    private function writeActivity(string $action, ?array $changes): void
    {
        $verb = ['created' => 'Added', 'updated' => 'Changed', 'deleted' => 'Deleted'][$action];
        Activity::log($action, "{$verb} {$this->activityLabel()}", $this, $changes);
    }

    private function activityIgnored(string $field): bool
    {
        return in_array($field, self::$activityNoise, true) || in_array($field, $this->activityIgnore ?? [], true);
    }

    /** A snapshot of a record's values (for created / deleted), without noise or secrets. */
    private function activityValues(array $values): array
    {
        $out = [];
        foreach ($values as $field => $value) {
            if ($this->activityIgnored($field) || $field === $this->getKeyName() || is_array($value)) {
                continue;
            }
            $out[$field] = in_array($field, $this->activityMasked ?? [], true) ? '(hidden)' : $value;
        }

        return $out;
    }
}
