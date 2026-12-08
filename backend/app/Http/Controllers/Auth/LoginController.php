<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\LoginOtpMail;
use App\Models\ActivityLog;
use App\Models\User;
use App\Support\Activity;
use App\Support\AdminAlert;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * Step 1 (password) login for all four roles. Every account then needs
 * MfaController::verify before the session is fully trusted — see
 * EnsureMfaVerified middleware.
 */
class LoginController extends Controller
{
    /** Wrong passwords allowed per email + device (IP) before that pair is locked out for LOCK_MINUTES. */
    public const MAX_ATTEMPTS = 5;

    /** Wrong passwords allowed from one IP across all emails (stops guessing many accounts at once). */
    public const MAX_ATTEMPTS_PER_IP = 20;

    public const LOCK_MINUTES = 15;

    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $email = mb_strtolower(trim($credentials['email']));
        $key = 'login:'.$email.'|'.$request->ip();
        $ipKey = 'login-ip:'.$request->ip();

        foreach ([$key => self::MAX_ATTEMPTS, $ipKey => self::MAX_ATTEMPTS_PER_IP] as $limitKey => $max) {
            if (RateLimiter::tooManyAttempts($limitKey, $max)) {
                $minutes = max(1, (int) ceil(RateLimiter::availableIn($limitKey) / 60));
                throw ValidationException::withMessages([
                    'email' => ["Too many wrong passwords. For your security, logging in is paused for {$minutes} minute".($minutes === 1 ? '' : 's').'. Try again later or reset your password.'],
                ])->status(429);
            }
        }

        $user = User::where('email', $email)->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password_hash)) {
            RateLimiter::hit($key, self::LOCK_MINUTES * 60);
            RateLimiter::hit($ipKey, self::LOCK_MINUTES * 60);
            Activity::log(ActivityLog::LOGIN_FAILED, "Wrong password for {$email}", $user, null, $user);

            if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
                Activity::log(ActivityLog::LOGIN_LOCKED, "Login locked for {$email} after ".self::MAX_ATTEMPTS.' wrong passwords', $user, null, $user);
                AdminAlert::notify('security', 'Login locked after wrong passwords',
                    "Someone entered ".self::MAX_ATTEMPTS." wrong passwords for {$email} from IP {$request->ip()}. Logging in is paused for ".self::LOCK_MINUTES.' minutes.',
                    '/ceo/activity', 'ceo');
            }

            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        if (! $user->is_active) {
            Activity::log(ActivityLog::LOGIN_FAILED, "Login refused: {$email} is deactivated", $user, null, $user);
            throw ValidationException::withMessages([
                'email' => ['This account has been deactivated. Contact the CEO for access.'],
            ]);
        }

        RateLimiter::clear($key);

        Auth::login($user);
        $request->session()->regenerate();
        $request->session()->put('mfa_verified', false);
        $request->session()->put('mfa_failures', 0);

        $code = $user->generateMfaCode();
        Mail::to($user->email)->send(new LoginOtpMail($user, $code));

        return response()->json([
            'user' => $user->only('id', 'name', 'email', 'role'),
            'mfa_required' => true,
        ]);
    }

    public function logout(Request $request)
    {
        if ($request->user()) {
            Activity::log(ActivityLog::LOGOUT, "{$request->user()->email} logged out", $request->user());
        }
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Logged out.']);
    }

    /** Also reports mfa_verified so the frontend can recover MFA state after a page refresh. */
    public function me(Request $request)
    {
        return response()->json([
            'user' => $request->user(),
            'mfa_verified' => (bool) $request->session()->get('mfa_verified'),
        ]);
    }
}
