@extends('emails.layout', ['preheader' => 'Confirm your email to get updates about your reservations and documents.'])

@section('content')
    <p style="margin:0 0 6px; font-size:13px; font-weight:bold; letter-spacing:2px; text-transform:uppercase; color:#71717a;">Welcome to RDG DriveFlow</p>
    <h1 style="margin:0 0 16px; font-size:22px; line-height:1.3; color:#18181b;">Hi {{ $user->name }}, please confirm your email</h1>
    <p style="margin:0 0 24px; font-size:15px; line-height:1.6; color:#3f3f46;">
        Thanks for creating an account. Confirming <strong>{{ $user->email }}</strong> lets us send you updates about your
        reservations, test drives, financing and documents.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
            <td style="border-radius:10px; background:#141414;">
                <a href="{{ $url }}" style="display:inline-block; padding:14px 28px; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:10px;">Verify my email&nbsp;&rarr;</a>
            </td>
        </tr>
    </table>

    <p style="margin:22px 0 0; font-size:14px; line-height:1.6; color:#3f3f46;">⏱ This link works for <strong>{{ $hours }} hour</strong>. If it expires, send a new one from <em>My Account</em>.</p>

    <p style="margin:22px 0 0; font-size:12px; line-height:1.6; color:#a1a1aa;">
        Button not working? Copy this link into your browser:<br>
        <a href="{{ $url }}" style="color:#52525b; word-break:break-all;">{{ $url }}</a>
    </p>
    <p style="margin:16px 0 0; font-size:12px; line-height:1.6; color:#a1a1aa;">Didn’t create an account? You can ignore this email.</p>
@endsection
