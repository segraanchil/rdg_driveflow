{{--
    Shared look for every RDG DriveFlow email: a dark header holding the white RDG logo, then a white card
    and a footer with the showroom details from Business Settings. Tables and inline styles only.

    Typography matches the website (tailwind.config.js): body text in Plus Jakarta Sans, titles in
    Barlow Condensed bold italic capitals. The fonts load from Google Fonts where the mail app allows it
    (Apple Mail, iOS, many Android apps); elsewhere (Gmail, Outlook) the system fallbacks take over.
    Child views use these stacks (set below and shared with every view):
      $fontBody    Plus Jakarta Sans → Segoe UI / Roboto / Helvetica / Arial
      $fontDisplay Barlow Condensed → Arial Narrow / Roboto Condensed / Arial
    Colours (site slate scale): heading #141414, text #404040, muted #737373, faint #a3a3a3, lines #e5e5e5.
--}}
@php
    $site = rtrim(config('app.frontend_url'), '/');
    try {
        $address = \App\Models\Setting::get('business_address');
        $hours = \App\Models\Setting::get('business_hours');
        $phone = \App\Models\Setting::get('business_phone');
        $contactEmail = \App\Models\Setting::get('business_email');
    } catch (\Throwable $e) {
        $address = $hours = $phone = $contactEmail = null;
    }
    // The header looks like the sign-in panel: dark #141414 with faint diagonal lines and the white logo
    // (transparent, so the lines show through it), all baked into one picture so it stays the same when a
    // mail app drops background colours or switches to dark mode. It travels inside the email (inline
    // attachment) so blocked web pictures don't hide it. Falls back to the website copy in previews.
    $header = $site.'/brand/email-header.png';
    if (isset($message) && is_object($message) && method_exists($message, 'embed')) {
        try { $header = $message->embed(resource_path('email/header.png')); } catch (\Throwable $e) {}
    }
@endphp
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>{{ config('app.name') }}</title>
    <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@1,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
</head>
<body style="margin:0; padding:0; background:#f4f4f5; -webkit-text-size-adjust:100%;">
    {{-- Preview text shown next to the subject in the inbox --}}
    <div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;">{{ $preheader ?? '' }}</div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f4f5" style="background:#f4f4f5;">
        <tr>
            <td align="center" style="padding:32px 12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px; font-family:{!! $fontBody !!}; color:#404040;">
                    {{-- Header: the sign-in panel's look (lines + white logo), one picture with its corners rounded in it --}}
                    <tr>
                        <td align="center" bgcolor="#141414" style="background:#141414; border-radius:18px 18px 0 0; padding:0; line-height:0; font-size:0;">
                            <a href="{{ $site }}" style="text-decoration:none; display:block;">
                                <img src="{{ $header }}" width="520" height="180" alt="RDG Car Deals &amp; Services" style="display:block; width:100%; max-width:520px; height:auto; border:0; border-radius:18px 18px 0 0; color:#ffffff; font-family:{!! $fontDisplay !!}; font-size:22px; font-style:italic; font-weight:700; line-height:180px; text-align:center;">
                            </a>
                        </td>
                    </tr>

                    {{-- Body --}}
                    <tr>
                        <td bgcolor="#ffffff" style="background:#ffffff; padding:34px 36px 32px; border-left:1px solid #e5e5e5; border-right:1px solid #e5e5e5;">
                            @yield('content')
                        </td>
                    </tr>

                    {{-- Footer --}}
                    <tr>
                        <td bgcolor="#fafafa" style="background:#fafafa; border:1px solid #e5e5e5; border-top:1px solid #e5e5e5; border-radius:0 0 18px 18px; padding:22px 36px 24px; font-family:{!! $fontBody !!}; font-size:12px; line-height:1.7; color:#737373;">
                            <span style="font-family:{!! $fontDisplay !!}; font-size:15px; font-style:italic; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; color:#141414;">RDG Car Deals &amp; Services</span><br>
                            @if ($address){{ $address }}<br>@endif
                            @if ($hours)Showroom: {{ $hours }}<br>@endif
                            @if ($phone){{ $phone }}@if ($contactEmail) · @endif @endif
                            @if ($contactEmail)<a href="mailto:{{ $contactEmail }}" style="color:#404040;">{{ $contactEmail }}</a>@endif
                            <div style="margin-top:12px; color:#a3a3a3;">
                                Automated message from <a href="{{ $site }}" style="color:#737373;">RDG DriveFlow</a>.
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
