<?php

namespace App\Support;

use App\Models\AdminNotification;

/**
 * Alerts staff about something that needs attention. Stored in MySQL and shown in the admin
 * panel's bell, which checks for new alerts every 20 seconds. A failure here never blocks the
 * buyer's/seller's action.
 */
class AdminAlert
{
    public static function notify(string $type, string $title, ?string $body = null, ?string $link = null, string $audience = 'admin'): void
    {
        try {
            // actor_id: whoever's request raised the alert (buyer, seller, signed-in visitor); null for guests.
            $actor_id = request()?->user('sanctum')?->id ?? auth()->id();
            AdminNotification::create(compact('audience', 'actor_id', 'type', 'title', 'body', 'link'));
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
