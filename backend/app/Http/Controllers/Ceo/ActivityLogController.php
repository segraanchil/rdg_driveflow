<?php

namespace App\Http\Controllers\Ceo;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * The audit trail for the CEO: logins and failed or locked logins, and who added, changed, opened or
 * deleted which record, with the old and new values. Read-only: nothing here can be edited or removed.
 */
class ActivityLogController extends Controller
{
    private const GROUPS = [
        'security' => ActivityLog::SECURITY_ACTIONS,
        'warnings' => [ActivityLog::LOGIN_FAILED, ActivityLog::LOGIN_LOCKED, ActivityLog::CODE_FAILED],
        'changes' => [ActivityLog::CREATED, ActivityLog::UPDATED, ActivityLog::DELETED],
        'deleted' => [ActivityLog::DELETED],
        'viewed' => [ActivityLog::VIEWED],
    ];

    public function index(Request $request)
    {
        $data = $request->validate([
            'group' => ['nullable', 'in:'.implode(',', array_keys(self::GROUPS))],
            'user_id' => ['nullable', 'integer'],
            'subject' => ['nullable', 'string', 'max:60'],
            'q' => ['nullable', 'string', 'max:100'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $like = fn (string $v) => '%'.addcslashes($v, '%_\\').'%';

        $logs = ActivityLog::with('user:id,name,email,role')
            ->when($data['group'] ?? null, fn ($q, $g) => $q->whereIn('action', self::GROUPS[$g]))
            ->when($data['user_id'] ?? null, fn ($q, $id) => $q->where('user_id', $id))
            ->when($data['subject'] ?? null, fn ($q, $s) => $q->where('subject_type', $s))
            ->when($data['q'] ?? null, fn ($q, $term) => $q->where(fn ($w) => $w->where('description', 'like', $like($term))->orWhere('ip_address', 'like', $like($term))))
            ->when($data['from'] ?? null, fn ($q, $d) => $q->whereDate('created_at', '>=', $d))
            ->when($data['to'] ?? null, fn ($q, $d) => $q->whereDate('created_at', '<=', $d))
            ->latest('id')
            ->paginate(50);

        $since = now()->subDay();

        return response()->json([
            ...$logs->toArray(),
            'summary' => [
                'logins_24h' => ActivityLog::where('action', ActivityLog::LOGIN)->where('created_at', '>=', $since)->count(),
                'failed_24h' => ActivityLog::whereIn('action', [ActivityLog::LOGIN_FAILED, ActivityLog::CODE_FAILED])->where('created_at', '>=', $since)->count(),
                'locked_24h' => ActivityLog::where('action', ActivityLog::LOGIN_LOCKED)->where('created_at', '>=', $since)->count(),
                'changes_24h' => ActivityLog::whereIn('action', self::GROUPS['changes'])->where('created_at', '>=', $since)->count(),
            ],
            'users' => User::whereIn('role', [User::ROLE_ADMIN, User::ROLE_CEO])->orderBy('name')->get(['id', 'name', 'role']),
            'subjects' => ActivityLog::whereNotNull('subject_type')->distinct()->orderBy('subject_type')->pluck('subject_type'),
        ]);
    }
}
