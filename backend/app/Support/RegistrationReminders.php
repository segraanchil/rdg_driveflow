<?php

namespace App\Support;

use App\Models\AdminNotification;
use App\Models\Vehicle;
use Illuminate\Support\Collection;

/**
 * Cars in stock whose LTO registration has run out or runs out within REGISTRATION_WARNING_DAYS.
 * Staff get one bell alert per car per expiry date (so the list can be checked as often as needed:
 * by the daily schedule, and whenever an admin opens the Overview, since a cron job is optional).
 */
class RegistrationReminders
{
    /** Unsold cars with a registration expiry inside the warning window (or already past). */
    public static function due(): Collection
    {
        return Vehicle::whereNotNull('registration_expiry')
            ->where('status', '!=', Vehicle::STATUS_SOLD)
            ->whereDate('registration_expiry', '<=', now()->addDays(Vehicle::REGISTRATION_WARNING_DAYS))
            ->orderBy('registration_expiry')
            ->get(['id', 'stock_number', 'year', 'make', 'model', 'plate_number', 'registration_expiry', 'status'])
            ->each->makeVisible(['plate_number', 'registration_expiry']);
    }

    /** Raises the alerts not sent yet; returns how many were sent. */
    public static function send(): int
    {
        $sent = 0;
        foreach (self::due() as $car) {
            $date = $car->registration_expiry->toDateString();
            $link = "/admin/inventory?edit={$car->id}#reg-{$date}";
            if (AdminNotification::where('type', 'registration')->where('link', $link)->exists()) {
                continue;
            }
            $expired = $car->registration_expiry->isPast();
            AdminAlert::notify(
                'registration',
                $expired ? 'Registration expired' : 'Registration expiring soon',
                "{$car->activityLabel()}".($car->plate_number ? " · {$car->plate_number}" : '').': registration '
                    .($expired ? 'expired on ' : 'expires on ').$car->registration_expiry->format('M j, Y').'.',
                $link,
                'both',
            );
            $sent++;
        }

        return $sent;
    }
}
