<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * RDG's requests after the system walkthrough (December 2026):
 *  - vehicles.stock_number: a unique inventory number per car (RDG-0001, …)
 *  - vehicles.registration_expiry: when the car's LTO registration runs out (reminders before it does)
 *  - vehicle_expenses: several expenses per car (repairs, parts, registration, …). vehicles.repair_fees
 *    stays as their total so pricing and profit keep working.
 *  - vehicle_documents: OR/CR, deed of sale and other files attached to a car (private, staff only)
 *  - activity_logs: who logged in (or failed to), and who created, changed, viewed or deleted what,
 *    with the old and new values, so original amounts are never lost
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->string('stock_number', 20)->nullable()->unique()->after('id');
            $table->date('registration_expiry')->nullable()->after('chassis_number');
        });

        Schema::create('vehicle_expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('category', 30);
            $table->string('description', 255)->nullable();
            $table->decimal('amount', 12, 2);
            $table->date('incurred_on')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes(); // a removed expense stays on file (and in the activity log)
        });

        Schema::create('vehicle_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('type', 30);
            $table->string('label', 120)->nullable();
            $table->string('file_path');
            $table->string('original_name', 255);
            $table->string('mime', 100)->nullable();
            $table->unsignedInteger('size')->default(0);
            $table->date('expires_on')->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 30);
            $table->string('subject_type', 60)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('description', 255);
            $table->json('changes')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['subject_type', 'subject_id']);
            $table->index(['action', 'created_at']);
            $table->index('created_at');
        });

        // Existing cars: stock numbers in the order they were added, and their repair total as one expense.
        DB::table('vehicles')->orderBy('id')->get(['id', 'repair_fees', 'created_at'])->each(function ($v) {
            DB::table('vehicles')->where('id', $v->id)->update(['stock_number' => sprintf('RDG-%04d', $v->id)]);
            if ((float) $v->repair_fees > 0) {
                DB::table('vehicle_expenses')->insert([
                    'vehicle_id' => $v->id,
                    'category' => 'repair',
                    'description' => 'Repairs & reconditioning (recorded before itemized expenses)',
                    'amount' => $v->repair_fees,
                    'created_at' => $v->created_at ?? now(),
                    'updated_at' => $v->created_at ?? now(),
                ]);
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
        Schema::dropIfExists('vehicle_documents');
        Schema::dropIfExists('vehicle_expenses');
        Schema::table('vehicles', function (Blueprint $table) {
            $table->dropUnique(['stock_number']);
            $table->dropColumn(['stock_number', 'registration_expiry']);
        });
    }
};
