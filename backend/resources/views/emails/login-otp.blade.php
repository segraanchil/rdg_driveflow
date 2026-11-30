@extends('emails.layout', ['preheader' => "Your login code is {$code}. It expires in {$minutes} minutes."])

@section('content')
    {{-- Label + title in the site's style: small caps label (rdg-label), Barlow Condensed italic caps title (h1) --}}
    <p style="margin:0 0 6px; text-align:center; font-family:{!! $fontBody !!}; font-size:12px; font-weight:600; letter-spacing:1.5px; text-transform:uppercase; color:#737373;">Login code</p>
    <h1 style="margin:0 0 10px; text-align:center; font-family:{!! $fontDisplay !!}; font-size:30px; line-height:1.15; font-style:italic; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; color:#141414;">Hi {{ $user->name }}, here’s your code</h1>
    <p style="margin:0 0 26px; text-align:center; font-family:{!! $fontBody !!}; font-size:14px; line-height:1.6; font-weight:400; color:#737373;">Enter it on the RDG DriveFlow page to finish signing in.</p>

    {{-- The code: same bold digits as the site's code boxes, evenly spaced, selectable in one tap --}}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
            <td align="center" bgcolor="#fafafa" style="background:#fafafa; border:1px solid #d4d4d4; border-radius:14px; padding:22px 12px 16px;">
                <div style="font-family:{!! $fontBody !!}; font-size:36px; line-height:1.1; font-weight:800; letter-spacing:12px; padding-left:12px; font-variant-numeric:tabular-nums; color:#141414; -webkit-user-select:all; user-select:all;">{{ $code }}</div>
                <div style="margin-top:10px; font-family:{!! $fontBody !!}; font-size:11px; font-weight:600; letter-spacing:1.5px; text-transform:uppercase; color:#a3a3a3;">Tap or copy</div>
            </td>
        </tr>
    </table>

    <p style="margin:16px 0 0; text-align:center; font-family:{!! $fontBody !!}; font-size:13px; line-height:1.6; color:#737373;">Expires in <strong style="font-weight:700; color:#141414;">{{ $minutes }} minutes</strong></p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:26px;">
        <tr>
            <td bgcolor="#fffbeb" style="background:#fffbeb; border:1px solid #fde68a; border-left:3px solid #f59e0b; border-radius:10px; padding:14px 16px; font-family:{!! $fontBody !!}; font-size:13px; line-height:1.6; color:#78350f;">
                <strong style="font-weight:700;">Keep this code private.</strong> Don’t share it with anyone. If you didn’t try to sign in, ignore this email and consider changing your password.
            </td>
        </tr>
    </table>
@endsection
