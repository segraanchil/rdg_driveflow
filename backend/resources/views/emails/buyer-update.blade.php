@extends('emails.layout', ['preheader' => $lines[0] ?? $heading])

@section('content')
    <p style="margin:0 0 6px; font-family:{!! $fontBody !!}; font-size:12px; font-weight:600; letter-spacing:1.5px; text-transform:uppercase; color:#737373;">Update from RDG</p>
    <h1 style="margin:0 0 16px; font-family:{!! $fontDisplay !!}; font-size:30px; line-height:1.15; font-style:italic; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; color:#141414;">{{ $heading }}</h1>
    <p style="margin:0 0 14px; font-family:{!! $fontBody !!}; font-size:15px; line-height:1.6; color:#404040;">Hi {{ $name }},</p>

    @foreach ($lines as $line)
        <p style="margin:0 0 12px; font-family:{!! $fontBody !!}; font-size:15px; line-height:1.6; color:#404040;">{{ $line }}</p>
    @endforeach

    @if ($ctaLabel && $ctaUrl)
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;">
            <tr>
                <td bgcolor="#141414" style="border-radius:10px; background:#141414;">
                    <a href="{{ $ctaUrl }}" style="display:inline-block; padding:14px 30px; font-family:{!! $fontBody !!}; font-size:15px; font-weight:700; color:#ffffff; text-decoration:none; border-radius:10px;">{{ $ctaLabel }}&nbsp;&rarr;</a>
                </td>
            </tr>
        </table>
        <p style="margin:26px 0 0; padding-top:18px; border-top:1px solid #e5e5e5; font-family:{!! $fontBody !!}; font-size:12px; line-height:1.6; color:#a3a3a3;">
            Button not working? Copy this link into your browser:<br>
            <a href="{{ $ctaUrl }}" style="color:#525252; word-break:break-all;">{{ $ctaUrl }}</a>
        </p>
    @endif
@endsection
