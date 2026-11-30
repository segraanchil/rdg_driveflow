{{--
    Shared look for every RDG DriveFlow email: black header with the logo, white card, footer with the
    showroom details from Business Settings. Tables and inline styles only, so Gmail, Outlook and phone
    mail apps all show it the same way. Child views fill @section('content') and may set $preheader.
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
    // The logo travels inside the email (an inline attachment) so it shows even when the mail app
    // blocks pictures from the web. It is white on the header's dark colour, baked into the picture,
    // so it stays visible in dark mode too. Falls back to the website copy when previewed outside a mail.
    $logo = $site.'/brand/logo-white.png';
    if (isset($message) && is_object($message) && method_exists($message, 'embed')) {
        try { $logo = $message->embed(resource_path('email/logo.png')); } catch (\Throwable $e) {}
    }
@endphp
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>{{ config('app.name') }}</title>
</head>
<body style="margin:0; padding:0; background:#f4f4f5; -webkit-text-size-adjust:100%;">
    {{-- Preview text shown next to the subject in the inbox --}}
    <div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;">{{ $preheader ?? '' }}</div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
        <tr>
            <td align="center" style="padding:28px 12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#18181b;">
                    {{-- Header --}}
                    <tr>
                        <td align="center" bgcolor="#141414" style="background:#141414; border-radius:16px 16px 0 0; padding:26px 24px 20px;">
                            <a href="{{ $site }}" style="text-decoration:none;">
                                <img src="{{ $logo }}" width="180" height="111" alt="RDG Car Deals &amp; Services" style="display:block; margin:0 auto; border:0; width:180px; height:auto; color:#ffffff; font-size:20px; font-weight:bold;">
                            </a>
                            <p style="margin:12px 0 0; font-size:11px; font-weight:bold; letter-spacing:4px; text-transform:uppercase; color:#a1a1aa;">DriveFlow</p>
                        </td>
                    </tr>
                    {{-- Accent line under the header (the brand is monochrome: black ink on off-white) --}}
                    <tr>
                        <td style="height:4px; line-height:4px; font-size:0; background:#3f3f3f;">&nbsp;</td>
                    </tr>

                    {{-- Body --}}
                    <tr>
                        <td style="background:#ffffff; padding:32px 32px 28px; border-left:1px solid #e4e4e7; border-right:1px solid #e4e4e7;">
                            @yield('content')
                        </td>
                    </tr>

                    {{-- Footer --}}
                    <tr>
                        <td style="background:#fafafa; border:1px solid #e4e4e7; border-top:0; border-radius:0 0 16px 16px; padding:20px 32px; font-size:12px; line-height:1.6; color:#71717a;">
                            <strong style="color:#3f3f46;">RDG Car Deals &amp; Services</strong><br>
                            @if ($address){{ $address }}<br>@endif
                            @if ($hours)Showroom: {{ $hours }}<br>@endif
                            @if ($phone){{ $phone }}@if ($contactEmail) · @endif @endif
                            @if ($contactEmail)<a href="mailto:{{ $contactEmail }}" style="color:#3f3f46;">{{ $contactEmail }}</a>@endif
                            <div style="margin-top:10px; padding-top:10px; border-top:1px solid #e4e4e7; color:#a1a1aa;">
                                This is an automated message from <a href="{{ $site }}" style="color:#71717a;">RDG DriveFlow</a>.
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
