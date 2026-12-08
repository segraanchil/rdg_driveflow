<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One line of the audit trail: a login (or failed login), or a record that was created, changed,
 * viewed or deleted, with who did it, from where, and the old and new values. Written only by
 * App\Support\Activity; never edited or deleted from the app.
 */
class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    // Logins and account security
    public const LOGIN = 'login';

    public const LOGIN_FAILED = 'login_failed';

    public const LOGIN_LOCKED = 'login_locked';

    public const CODE_FAILED = 'code_failed';

    public const LOGOUT = 'logout';

    // Records
    public const CREATED = 'created';

    public const UPDATED = 'updated';

    public const DELETED = 'deleted';

    public const VIEWED = 'viewed';

    public const SECURITY_ACTIONS = [self::LOGIN, self::LOGIN_FAILED, self::LOGIN_LOCKED, self::CODE_FAILED, self::LOGOUT];

    protected $fillable = ['user_id', 'action', 'subject_type', 'subject_id', 'description', 'changes', 'ip_address', 'user_agent', 'created_at'];

    protected $casts = [
        'changes' => 'array',
        'created_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
