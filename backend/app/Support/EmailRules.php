<?php

namespace App\Support;

/**
 * One place for what counts as a usable email address when someone signs up or changes their email.
 * Rejects incomplete or dummy addresses (name@g, name@gmail, name@gmail.c, name@example.com) and
 * domains that can't receive mail at all.
 */
class EmailRules
{
    /** Domains that exist for examples and tests, never for real people. */
    private const DUMMY_DOMAINS = ['example.com', 'example.org', 'example.net', 'test.com', 'domain.com', 'email.com'];

    /** Rules for a new address; $unique is added by the caller (e.g. 'unique:users,email'). */
    public static function rules(...$extra): array
    {
        return [
            'required', 'string', 'max:255',
            'email:rfc,dns',
            // a real domain ends in a dot and 2+ letters: rules out "a@g", "a@gmail", "a@gmail.c"
            'regex:/^[^@\s]+@[A-Za-z0-9][A-Za-z0-9.\-]*\.[A-Za-z]{2,}$/',
            function (string $attribute, mixed $value, \Closure $fail) {
                $domain = strtolower(substr((string) strrchr((string) $value, '@'), 1));
                if (in_array($domain, self::DUMMY_DOMAINS, true) || str_ends_with($domain, '.invalid') || str_ends_with($domain, '.test') || str_ends_with($domain, '.example')) {
                    $fail('Use your real email address; this one can’t receive mail.');
                }
            },
            ...$extra,
        ];
    }

    public static function messages(): array
    {
        return [
            'email.email' => 'Enter a real email address that can receive mail, like name@gmail.com.',
            'email.regex' => 'Enter a complete email address like name@gmail.com.',
        ];
    }
}
