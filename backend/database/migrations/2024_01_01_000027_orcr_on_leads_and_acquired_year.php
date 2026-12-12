<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sell Your Car starts with the OR/CR:
 *  - acquisition_leads keeps the seller's OR/CR privately (never under /storage) with its file name and type.
 *  - vehicles.acquired_year: the year the previous owner first got the car (as written on the OR/CR or typed by the seller).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('acquisition_leads', 'orcr_path')) {
            Schema::table('acquisition_leads', function (Blueprint $table) {
                $table->string('orcr_path')->nullable();
                $table->string('orcr_name')->nullable();
                $table->string('orcr_mime', 80)->nullable();
            });
        }
        if (! Schema::hasColumn('vehicles', 'acquired_year')) {
            Schema::table('vehicles', function (Blueprint $table) {
                $table->unsignedSmallInteger('acquired_year')->nullable()->after('year');
            });
        }
    }

    public function down(): void
    {
        Schema::table('acquisition_leads', fn (Blueprint $t) => $t->dropColumn(['orcr_path', 'orcr_name', 'orcr_mime']));
        Schema::table('vehicles', fn (Blueprint $t) => $t->dropColumn('acquired_year'));
    }
};
