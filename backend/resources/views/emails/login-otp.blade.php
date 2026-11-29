@extends('emails.layout', ['preheader' => "Your login code is {$code}. It expires in {$minutes} minutes."])

@section('content')
    <p style="margin:0 0 6px; font-size:13px; font-weight:bold; letter-spacing:2px; text-transform:uppercase; color:#71717a;">Login code</p>
    <h1 style="margin:0 0 16px; font-size:22px; line-height:1.3; color:#18181b;">Hi {{ $user->name }}, here’s your code</h1>
    <p style="margin:0 0 20px; font-size:15px; line-height:1.6; color:#3f3f46;">Enter this code on the RDG DriveFlow page to finish logging in.</p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
            <td align="center" style="background:#f4f4f5; border:1px dashed #d4d4d8; border-radius:12px; padding:18px 12px;">
                <span style="font-family:'Courier New', Consolas, monospace; font-size:36px; font-weight:bold; letter-spacing:10px; color:#141414;">{{ $code }}</span>
            </td>
        </tr>
    </table>

    <p style="margin:18px 0 0; font-size:14px; line-height:1.6; color:#3f3f46;">⏱ The code expires in <strong>{{ $minutes }} minutes</strong>.</p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:22px;">
        <tr>
            <td style="background:#fffbeb; border-left:4px solid #f59e0b; border-radius:8px; padding:12px 14px; font-size:13px; line-height:1.55; color:#78350f;">
                <strong>Keep this code private.</strong> Don’t share it with anyone. If you didn’t try to log in, ignore this email and consider changing your password.
            </td>
        </tr>
    </table>
@endsection
