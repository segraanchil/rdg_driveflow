<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\LoginOtpMail;
use App\Models\ActivityLog;
use App\Support\Activity;
use App\Support\AdminAlert;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;

/**
 * Step 2 of login for every role. Required by EnsureMfaVerified before any
 * account-gated route is reachable. No enrollment step — a fresh code is
 * generated and emailed by LoginController on every login.
 */
class MfaController extends Controller
{
    /** Wrong codes allowed per login before the code is cancelled and the person must log in again. */
    public const MAX_CODE_ATTEMPTS = 5;

    public function verify(Request $request)
    {
        $request->validate(['code' => ['required', 'string', 'size:6']]);

        $user = $request->user();

        if (! $user->verifyMfaCode($request->input('code'))) {
            $failures = (int) $request->session()->get('mfa_failures', 0) + 1;
            $request->session()->put('mfa_failures', $failures);
            Activity::log(ActivityLog::CODE_FAILED, "Wrong login code for {$user->email} (try {$failures} of ".self::MAX_CODE_ATTEMPTS.')', $user);

            // Too many wrong codes: the code is cancelled and they must log in with the password again.
            if ($failures >= self::MAX_CODE_ATTEMPTS) {
                $user->forceFill(['mfa_secret' => null, 'mfa_code_expires_at' => null])->save();
                Activity::log(ActivityLog::LOGIN_LOCKED, "Login code cancelled for {$user->email} after ".self::MAX_CODE_ATTEMPTS.' wrong codes', $user);
                AdminAlert::notify('security', 'Login code cancelled after wrong tries',
                    "Someone entered ".self::MAX_CODE_ATTEMPTS." wrong login codes for {$user->email} from IP {$request->ip()}.", '/ceo/activity', 'ceo');
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return response()->json(['message' => 'Too many wrong codes. For your security, please log in again.', 'restart' => true], 429);
            }

            return response()->json(['message' => 'Invalid or expired code. '.(self::MAX_CODE_ATTEMPTS - $failures).' tries left.'], 422);
        }

        $request->session()->put('mfa_verified', true);
        $request->session()->forget('mfa_failures');
        Activity::log(ActivityLog::LOGIN, "{$user->email} logged in", $user);

        return response()->json(['message' => 'MFA verified.']);
    }

    /** Re-sends a fresh code, e.g. if the first one expired or never arrived. */
    public function resend(Request $request)
    {
        $user = $request->user();

        $code = $user->generateMfaCode();
        Mail::to($user->email)->send(new LoginOtpMail($user, $code));

        return response()->json(['message' => 'Code resent.']);
    }
}
