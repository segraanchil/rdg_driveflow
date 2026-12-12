<?php

namespace App\Http\Controllers\Ceo;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

/**
 * Story 28 — CEO manages staff accounts (add / edit / deactivate).
 * Covers Administrative Staff and CEO accounts: a CEO can add another CEO (e.g. a guest CEO for
 * testing, or the next owner), and hand over by adding the new CEO and deactivating the old one.
 * Buyer/seller accounts are self-service and never appear here. A CEO can't deactivate their own
 * account, so there is always at least one active CEO.
 */
class StaffController extends Controller
{
    private const ROLES = [User::ROLE_ADMIN, User::ROLE_CEO];

    public function index(Request $request)
    {
        return response()->json(
            User::whereIn('role', self::ROLES)->orderByRaw("role = 'ceo' desc")->orderBy('name')
                ->get(['id', 'name', 'email', 'role', 'is_active', 'created_at'])
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => \App\Support\EmailRules::rules('unique:users,email'),
            'password' => ['required', 'string', 'max:72', \Illuminate\Validation\Rules\Password::min(8)->mixedCase()->numbers()],
            'role' => ['sometimes', Rule::in(self::ROLES)],
        ]);

        $account = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password_hash' => Hash::make($data['password']),
            'role' => $data['role'] ?? User::ROLE_ADMIN,
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        return response()->json($account, 201);
    }

    public function update(Request $request, User $staff)
    {
        abort_unless(in_array($staff->role, self::ROLES, true), 404);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($staff->id)],
        ]);

        $staff->update($data);

        return response()->json($staff);
    }

    public function deactivate(Request $request, User $staff)
    {
        abort_unless(in_array($staff->role, self::ROLES, true), 404);
        abort_if($staff->id === $request->user()->id, 422, 'You can’t deactivate your own account. Ask another CEO to do it after the handover.');

        // Their open session is cut off too: role routes refuse deactivated accounts (EnsureRole).
        $staff->update(['is_active' => false]);

        return response()->json($staff);
    }

    public function activate(User $staff)
    {
        abort_unless(in_array($staff->role, self::ROLES, true), 404);

        $staff->update(['is_active' => true]);

        return response()->json($staff);
    }
}
