<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Writes the audit trail (activity_logs). Used by the RecordsActivity trait for record changes and
 * directly for logins, failed logins and file views. A logging failure never blocks the action.
 */
class Activity
{
    public static function log(string $action, string $description, ?Model $subject = null, ?array $changes = null, ?User $user = null): void
    {
        try {
            $request = request();
            ActivityLog::create([
                'user_id' => $user?->id ?? auth()->id(),
                'action' => $action,
                'subject_type' => $subject ? class_basename($subject) : null,
                'subject_id' => $subject?->getKey(),
                'description' => mb_substr($description, 0, 255),
                'changes' => $changes ?: null,
                'ip_address' => $request?->ip(),
                'user_agent' => $request ? mb_substr((string) $request->userAgent(), 0, 255) : null,
                'created_at' => now(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
