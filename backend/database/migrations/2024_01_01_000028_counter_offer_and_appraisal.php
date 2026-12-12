<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sell Your Car, second part:
 *  - counter offer: a seller who doesn't take RDG's offer can ask for another price (counter_amount + a note);
 *    staff accept it, send a revised offer or decline (status "counter_offered").
 *  - appraisal: the appraiser's condition rating per section (exterior, interior, engine, papers) with notes, kept on the lead.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('acquisition_leads', function (Blueprint $table) {
            if (! Schema::hasColumn('acquisition_leads', 'counter_amount')) {
                $table->decimal('counter_amount', 12, 2)->nullable();
                $table->text('counter_note')->nullable();
                $table->json('appraisal')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('acquisition_leads', fn (Blueprint $t) => $t->dropColumn(['counter_amount', 'counter_note', 'appraisal']));
    }
};
