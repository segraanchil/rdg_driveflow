@extends('emails.layout', ['preheader' => 'Confirm your email to get updates about your reservations and documents.'])

@section('content')
    <p style="margin:0 0 6px; text-align:center; font-family:{!! $fontBody !!}; font-size:12px; font-weight:600; letter-spacing:1.5px; text-transform:uppercase; color:#737373;">Welcome to RDG DriveFlow</p>
    <h1 style="margin:0 0 10px; text-align:center; font-family:{!! $fontDisplay !!}; font-size:30px; line-height:1.15; font-style:italic; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; color:#141414;">Hi {{ $user->name }}, please confirm your email</h1>
    <p style="margin:0 0 26px; text-align:center; font-family:{!! $fontBody !!}; font-size:14px; line-height:1.6; color:#737373;">
        Confirming <strong style="font-weight:700; color:#141414;">{{ $user->email }}</strong> lets us send you updates about your
        reservations, test drives, financing and documents.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
        <tr>
            <td bgcolor="#141414" style="border-radius:10px; background:#141414;">
                <a href="{{ $url }}" style="display:inline-block; padding:14px 30px; font-family:{!! $fontBody !!}; font-size:15px; font-weight:700; color:#ffffff; text-decoration:none; border-radius:10px;">Verify my email&nbsp;&rarr;</a>
            </td>
        </tr>
    </table>

    <p style="margin:18px 0 0; text-align:center; font-family:{!! $fontBody !!}; font-size:13px; line-height:1.6; color:#737373;">The link works for <strong style="font-weight:700; color:#141414;">{{ $hours }} hour</strong>. If it expires, send a new one from <em>My Account</em>.</p>

    <p style="margin:26px 0 0; padding-top:18px; border-top:1px solid #e5e5e5; font-family:{!! $fontBody !!}; font-size:12px; line-height:1.6; color:#a3a3a3;">
        Button not working? Copy this link into your browser:<br>
        <a href="{{ $url }}" style="color:#525252; word-break:break-all;">{{ $url }}</a>
    </p>
    <p style="margin:12px 0 0; font-family:{!! $fontBody !!}; font-size:12px; line-height:1.6; color:#a3a3a3;">Didn’t create an account? You can ignore this email.</p>
@endsection
