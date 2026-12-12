<?php

use App\Support\PersonName;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Sign-up asks for first, middle and last name. `users.name` stays as the joined full name so every
 * email, contract and screen that shows it keeps working. Existing accounts are split as well as
 * possible (last word = last name); the owner can correct them in My account.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'first_name')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('first_name', 80)->nullable()->after('name');
                $table->string('middle_name', 80)->nullable()->after('first_name');
                $table->string('last_name', 80)->nullable()->after('middle_name');
            });
        }

        DB::table('users')->whereNull('first_name')->orderBy('id')->each(function ($u) {
            DB::table('users')->where('id', $u->id)->update(PersonName::split((string) $u->name));
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['first_name', 'middle_name', 'last_name']);
        });
    }
};
