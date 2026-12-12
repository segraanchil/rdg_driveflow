<?php

namespace App\Support;

/** First / middle / last name: validation rules and how they join into the single `users.name` shown everywhere. */
class PersonName
{
    public static function rules(): array
    {
        $letters = 'regex:/^[\p{L}\p{M}][\p{L}\p{M} .\'’\-]*$/u';

        return [
            'first_name' => ['required', 'string', 'max:80', $letters],
            'middle_name' => ['nullable', 'string', 'max:80', $letters],
            'last_name' => ['required', 'string', 'max:80', $letters],
        ];
    }

    public static function messages(): array
    {
        return [
            'first_name.regex' => 'First name can only have letters, spaces, hyphens and apostrophes.',
            'middle_name.regex' => 'Middle name can only have letters, spaces, hyphens and apostrophes.',
            'last_name.regex' => 'Last name can only have letters, spaces, hyphens and apostrophes.',
        ];
    }

    /** Validated parts -> ['first_name', 'middle_name', 'last_name', 'name'] ready to save. */
    public static function fromInput(array $data): array
    {
        $clean = fn ($v) => ($v = trim(preg_replace('/\s+/', ' ', (string) $v))) === '' ? null : $v;
        $first = $clean($data['first_name'] ?? null);
        $middle = $clean($data['middle_name'] ?? null);
        $last = $clean($data['last_name'] ?? null);

        return [
            'first_name' => $first,
            'middle_name' => $middle,
            'last_name' => $last,
            'name' => implode(' ', array_filter([$first, $middle, $last])),
        ];
    }

    /** Best guess for accounts made before the split: the last word is the last name, the rest is the first name. */
    public static function split(string $full): array
    {
        $parts = preg_split('/\s+/', trim($full)) ?: [];
        if (count($parts) < 2) {
            return ['first_name' => $parts[0] ?? null, 'middle_name' => null, 'last_name' => null];
        }
        $last = array_pop($parts);

        return ['first_name' => implode(' ', $parts), 'middle_name' => null, 'last_name' => $last];
    }
}
