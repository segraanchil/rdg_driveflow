@extends('emails.layout', ['preheader' => $lines[0] ?? $heading])

@section('content')
    <p style="margin:0 0 6px; font-size:13px; font-weight:bold; letter-spacing:2px; text-transform:uppercase; color:#71717a;">Update from RDG</p>
    <h1 style="margin:0 0 16px; font-size:22px; line-height:1.3; color:#18181b;">{{ $heading }}</h1>
    <p style="margin:0 0 14px; font-size:15px; line-height:1.6; color:#3f3f46;">Hi {{ $name }},</p>

    @foreach ($lines as $line)
        <p style="margin:0 0 12px; font-size:15px; line-height:1.6; color:#3f3f46;">{{ $line }}</p>
    @endforeach

    @if ($ctaLabel && $ctaUrl)
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;">
            <tr>
                <td style="border-radius:10px; background:#141414;">
                    <a href="{{ $ctaUrl }}" style="display:inline-block; padding:14px 28px; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:10px;">{{ $ctaLabel }}&nbsp;&rarr;</a>
                </td>
            </tr>
        </table>
        <p style="margin:22px 0 0; font-size:12px; line-height:1.6; color:#a1a1aa;">
            Button not working? Copy this link into your browser:<br>
            <a href="{{ $ctaUrl }}" style="color:#52525b; word-break:break-all;">{{ $ctaUrl }}</a>
        </p>
    @endif
@endsection
