<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\VerifyEmailMail;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;

/**
 * The signed "verify your email" link: sent on registration and again from My Garage / Account.
 * Opening the link is not behind auth:sanctum: the email is often opened in a different browser
 * than the one that registered, so the signature itself (plus the email hash) is the proof,
 * same shape as Laravel's stock verification.
 */
class EmailVerificationController extends Controller
{
    /** Email a fresh link (valid 1 hour). Used by registration and by resend(). */
    public static function sendLink(User $user): void
    {
        $url = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $user->id, 'hash' => sha1($user->email)]);
        Mail::to($user)->send(new VerifyEmailMail($user, $url));
    }

    public function verify(Request $request, string $id, string $hash)
    {
        $frontendUrl = rtrim(config('app.frontend_url'), '/');

        // An expired or edited link goes to a friendly page (with a way to get a new one), not a bare 403.
        if (! $request->hasValidSignature()) {
            return redirect($frontendUrl.'/email-verified?status=expired');
        }

        $user = User::find($id);
        if (! $user || ! hash_equals(sha1($user->email), $hash)) {
            return redirect($frontendUrl.'/email-verified?status=invalid');
        }

        if (! $user->email_verified_at) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        return redirect($frontendUrl.'/email-verified?status=success');
    }

    /** "Send verification email" button for a logged-in buyer or seller. */
    public function resend(Request $request)
    {
        $user = $request->user();
        if ($user->email_verified_at) {
            return response()->json(['message' => 'Your email is already verified.', 'verified' => true]);
        }

        try {
            self::sendLink($user);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'We couldn’t send the email right now. Please try again in a few minutes.'], 503);
        }

        return response()->json(['message' => "We sent a new link to {$user->email}. It works for 1 hour; check your spam folder too.", 'verified' => false]);
    }
}
