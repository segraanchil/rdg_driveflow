<?php

use App\Http\Controllers\Admin\AcquisitionLeadReviewController;
use App\Http\Controllers\Admin\FinancingReviewController;
use App\Http\Controllers\Admin\IntendedOwnerController as AdminIntendedOwnerController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\VehicleRecordsController;
use App\Http\Controllers\Admin\InvoiceController;
use App\Http\Controllers\Admin\NotificationController;
use App\Http\Controllers\Admin\LegalDocumentController;
use App\Http\Controllers\Admin\ReservationQueueController;
use App\Http\Controllers\Admin\SaleController;
use App\Http\Controllers\Admin\WarrantyClaimReviewController;
use App\Http\Controllers\Auth\EmailVerificationController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\MfaController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\SupportInboxController;
use App\Http\Controllers\SupportChatController;
use App\Http\Controllers\UserNotificationController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Buyer\ChatController;
use App\Http\Controllers\Buyer\FinancingApplicationController;
use App\Http\Controllers\Buyer\GarageController;
use App\Http\Controllers\Buyer\IntendedOwnerController as BuyerIntendedOwnerController;
use App\Http\Controllers\Buyer\LoanCalculatorController;
use App\Http\Controllers\Buyer\ReservationController;
use App\Http\Controllers\Admin\TestDriveController as AdminTestDriveController;
use App\Http\Controllers\Buyer\SaleController as BuyerSaleController;
use App\Http\Controllers\Buyer\SavedVehicleController;
use App\Http\Controllers\Buyer\TestDriveController as BuyerTestDriveController;
use App\Http\Controllers\Buyer\VehicleController;
use App\Http\Controllers\Buyer\WarrantyClaimController;
use App\Http\Controllers\Ceo\ActivityLogController;
use App\Http\Controllers\Ceo\DashboardController;
use App\Http\Controllers\Ceo\ExpansionFundController;
use App\Http\Controllers\Ceo\MarginSettingController;
use App\Http\Controllers\Ceo\StaffController;
use App\Http\Controllers\Seller\AcquisitionLeadController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\Admin\OverviewController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public routes — no login required
|--------------------------------------------------------------------------
| Vehicle browsing, the loan calculator, and the chatbot widget are all
| reachable by anonymous visitors per the spec.
*/
Route::get('/vehicles', [VehicleController::class, 'index']);
Route::get('/vehicles/facets', [VehicleController::class, 'facets']);
Route::get('/settings/public', [SettingController::class, 'publicIndex']);
Route::get('/vehicles/{vehicle}', [VehicleController::class, 'show']);
Route::post('/loan-calculator', [LoanCalculatorController::class, 'calculate']);
Route::get('/financing/checklist/{employmentProfile}', [FinancingApplicationController::class, 'checklist']);
// The third throttle value names the limit: without it, Laravel counts every limited route together per
// visitor, so a few assistant messages would also block "Talk to a person" and "Forgot password".
Route::post('/chat/message', [ChatController::class, 'sendMessage'])->middleware('throttle:30,1,chat');
Route::post('/chat/escalate', [ChatController::class, 'escalate'])->middleware('throttle:5,1,escalate');

// "Talk to a person": live chat with staff (guests use a per-chat token header).
Route::post('/support/conversations', [SupportChatController::class, 'start'])->middleware('throttle:5,1,support-start');
Route::get('/support/conversations/{conversation}', [SupportChatController::class, 'show'])->middleware('throttle:120,1,support-read');
Route::post('/support/conversations/{conversation}/messages', [SupportChatController::class, 'send'])->middleware('throttle:30,1,support-send');

/*
|--------------------------------------------------------------------------
| Auth
|--------------------------------------------------------------------------
*/
Route::post('/auth/register', [RegisterController::class, 'register']);
Route::post('/auth/login', [LoginController::class, 'login']);
Route::post('/auth/forgot-password', [PasswordResetController::class, 'sendLink'])->middleware('throttle:5,1,forgot-password');
Route::post('/auth/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:10,1,reset-password');
// The signature is checked in the controller so an expired link lands on a friendly page.
Route::get('/auth/verify-email/{id}/{hash}', [EmailVerificationController::class, 'verify'])
    ->middleware('throttle:20,1,verify-email')
    ->name('verification.verify');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [LoginController::class, 'logout']);
    Route::get('/auth/me', [LoginController::class, 'me']);
    Route::post('/auth/mfa/verify', [MfaController::class, 'verify']);
    Route::post('/auth/mfa/resend', [MfaController::class, 'resend'])->middleware('throttle:3,5,mfa-resend');
    Route::post('/auth/verify-email/resend', [EmailVerificationController::class, 'resend'])->middleware(['mfa', 'throttle:3,10,verify-email-resend']);

    // My account (every role can change the password; profile/email/delete are buyer + seller only,
    // checked in the controller).
    // Buyer/seller bell + their latest support chat.
    Route::middleware('mfa')->group(function () {
        Route::get('/notifications', [UserNotificationController::class, 'index']);
        Route::post('/notifications/read-all', [UserNotificationController::class, 'readAll']);
        Route::post('/notifications/{id}/read', [UserNotificationController::class, 'read']);
        Route::get('/support/mine', [SupportChatController::class, 'mine']);
    });

    Route::middleware('mfa')->prefix('account')->group(function () {
        Route::put('/profile', [AccountController::class, 'updateProfile']);
        Route::put('/password', [AccountController::class, 'updatePassword'])->middleware('throttle:10,1,account-password');
        Route::put('/email', [AccountController::class, 'updateEmail'])->middleware('throttle:10,1,account-email');
        Route::delete('/', [AccountController::class, 'destroy'])->middleware('throttle:5,1,account-delete');
    });

    /*
    |----------------------------------------------------------------------
    | Buyer — "My Garage" (reservations, financing, warranty claims, chat
    | history). MFA-gated, like every other role.
    |----------------------------------------------------------------------
    */
    Route::middleware(['role:buyer', 'mfa'])->prefix('buyer')->group(function () {
        Route::get('/garage', [GarageController::class, 'index']);

        Route::get('/reservations', [ReservationController::class, 'index']);
        Route::post('/reservations', [ReservationController::class, 'store']);
        Route::get('/reservations/{reservation}', [ReservationController::class, 'show']);

        // Whose name goes on the Deed of Sale, when it isn't the buyer's own.
        Route::get('/intended-owners', [BuyerIntendedOwnerController::class, 'index']);
        Route::post('/intended-owners', [BuyerIntendedOwnerController::class, 'store']);
        Route::delete('/intended-owners/{owner}', [BuyerIntendedOwnerController::class, 'destroy']);
        Route::get('/intended-owners/{owner}/license/{side}', [BuyerIntendedOwnerController::class, 'license'])->whereIn('side', ['front', 'back']);

        Route::get('/test-drives', [BuyerTestDriveController::class, 'index']);
        Route::post('/test-drives', [BuyerTestDriveController::class, 'store']);

        Route::get('/financing-applications', [FinancingApplicationController::class, 'index']);
        Route::post('/financing-applications', [FinancingApplicationController::class, 'store']);
        Route::post('/financing-applications/{application}/documents', [FinancingApplicationController::class, 'uploadDocument']);

        Route::get('/warranty-claims', [WarrantyClaimController::class, 'index']);
        Route::post('/warranty-claims', [WarrantyClaimController::class, 'store']);

        Route::get('/sales', [BuyerSaleController::class, 'index']);

        Route::post('/saved-vehicles/{vehicle}', [SavedVehicleController::class, 'store']);
        Route::delete('/saved-vehicles/{vehicle}', [SavedVehicleController::class, 'destroy']);
    });

    /*
    |----------------------------------------------------------------------
    | Seller — "Sell Your Car" + appraisal status tracker. MFA-gated.
    |----------------------------------------------------------------------
    */
    // Buyers can sell their car too, so both roles may use the Sell Your Car portal.
    Route::middleware(['role:seller,buyer', 'mfa'])->prefix('seller')->group(function () {
        Route::get('/acquisition-leads', [AcquisitionLeadController::class, 'index']);
        Route::post('/acquisition-leads', [AcquisitionLeadController::class, 'store']);
        Route::get('/acquisition-leads/{lead}', [AcquisitionLeadController::class, 'show']);
        Route::post('/acquisition-leads/{lead}/respond', [AcquisitionLeadController::class, 'respond']);
    });

    /*
    |----------------------------------------------------------------------
    | Admin — MFA-gated. Inventory, reservation/payment verification,
    | financing review, invoices, legal docs, warranty claims.
    |----------------------------------------------------------------------
    */
    Route::middleware(['role:admin', 'mfa'])->prefix('admin')->group(function () {
        // ->parameters() keeps the {vehicle} wildcard name in sync with InventoryController's
        // Vehicle $vehicle type-hint, since implicit route-model binding matches by name.
        Route::apiResource('inventory', InventoryController::class)
            ->parameters(['inventory' => 'vehicle'])
            ->only(['index', 'show', 'store', 'update', 'destroy']);
        Route::delete('/inventory/{vehicle}/media/{media}', [InventoryController::class, 'destroyMedia']);
        Route::put('/inventory/{vehicle}/media/order', [InventoryController::class, 'reorderMedia']);
        Route::post('/inventory/{vehicle}/publish', [InventoryController::class, 'publish']);
        Route::post('/inventory/{vehicle}/capture', [InventoryController::class, 'capture']);
        // A car's itemized expenses, documents (OR/CR, …) and change history
        Route::get('/inventory/{vehicle}/records', [VehicleRecordsController::class, 'show']);
        Route::post('/inventory/{vehicle}/expenses', [VehicleRecordsController::class, 'storeExpense']);
        Route::patch('/inventory/{vehicle}/expenses/{expense}', [VehicleRecordsController::class, 'updateExpense']);
        Route::delete('/inventory/{vehicle}/expenses/{expense}', [VehicleRecordsController::class, 'destroyExpense']);
        Route::post('/inventory/{vehicle}/documents', [VehicleRecordsController::class, 'storeDocument']);
        Route::get('/inventory/{vehicle}/documents/{document}', [VehicleRecordsController::class, 'document']);
        Route::delete('/inventory/{vehicle}/documents/{document}', [VehicleRecordsController::class, 'destroyDocument']);

        Route::get('/overview', [OverviewController::class, 'index']);

        Route::get('/reservations', [ReservationQueueController::class, 'index']);
        Route::post('/reservations/{reservation}/verify', [ReservationQueueController::class, 'verify']);
        Route::post('/reservations/{reservation}/reject', [ReservationQueueController::class, 'reject']);

        Route::get('/test-drives', [AdminTestDriveController::class, 'index']);
        Route::patch('/test-drives/{testDrive}/confirm', [AdminTestDriveController::class, 'confirm']);
        Route::patch('/test-drives/{testDrive}/decline', [AdminTestDriveController::class, 'decline']);
        Route::patch('/test-drives/{testDrive}/complete', [AdminTestDriveController::class, 'complete']);

        Route::get('/financing-applications', [FinancingReviewController::class, 'index']);
        Route::patch('/financing-applications/{application}', [FinancingReviewController::class, 'update']);
        Route::post('/financing-documents/{document}/verify', [FinancingReviewController::class, 'verifyDocument']);
        Route::get('/financing-documents/{document}/download', [FinancingReviewController::class, 'downloadDocument']);

        Route::get('/sales', [SaleController::class, 'index']);
        Route::get('/sales/create-options', [SaleController::class, 'createOptions']);
        Route::post('/sales', [SaleController::class, 'store']);
        Route::post('/sales/{sale}/invoice', [InvoiceController::class, 'store']);
        Route::post('/sales/{sale}/legal-documents', [LegalDocumentController::class, 'store']);

        Route::get('/intended-owners', [AdminIntendedOwnerController::class, 'index']);
        Route::post('/intended-owners', [AdminIntendedOwnerController::class, 'store']);
        Route::put('/intended-owners/{owner}/approve', [AdminIntendedOwnerController::class, 'approve']);
        Route::post('/intended-owners/{owner}/reject', [AdminIntendedOwnerController::class, 'reject']);
        Route::delete('/intended-owners/{owner}', [AdminIntendedOwnerController::class, 'destroy']);
        Route::get('/intended-owners/{owner}/license/{side}', [AdminIntendedOwnerController::class, 'license'])->whereIn('side', ['front', 'back']);

        Route::get('/warranty-claims', [WarrantyClaimReviewController::class, 'index']);
        Route::patch('/warranty-claims/{claim}', [WarrantyClaimReviewController::class, 'update']);
    });

    /*
    |----------------------------------------------------------------------
    | CEO — MFA-gated. Executive dashboard, expansion fund, global margin.
    |----------------------------------------------------------------------
    */
    Route::middleware(['role:ceo', 'mfa'])->prefix('ceo')->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::get('/expansion-fund', [ExpansionFundController::class, 'index']);
        Route::get('/margin-setting', [MarginSettingController::class, 'show']);
        Route::put('/margin-setting', [MarginSettingController::class, 'update']);
        Route::get('/settings', [SettingController::class, 'index']);
        Route::put('/settings', [SettingController::class, 'update']);
        Route::post('/settings/payment-qr', [SettingController::class, 'uploadQr']);
        Route::delete('/settings/payment-qr', [SettingController::class, 'removeQr']);

        Route::get('/activity', [ActivityLogController::class, 'index']);

        Route::get('/staff', [StaffController::class, 'index']);
        Route::post('/staff', [StaffController::class, 'store']);
        Route::patch('/staff/{staff}', [StaffController::class, 'update']);
        Route::patch('/staff/{staff}/deactivate', [StaffController::class, 'deactivate']);
        Route::patch('/staff/{staff}/activate', [StaffController::class, 'activate']);
    });

    /*
    |----------------------------------------------------------------------
    | Shared — Acquisition lead review (Admin + CEO both have access).
    |----------------------------------------------------------------------
    */
    Route::middleware(['role:admin,ceo', 'mfa'])->prefix('shared')->group(function () {
        Route::get('/acquisition-leads', [AcquisitionLeadReviewController::class, 'index']);
        Route::get('/acquisition-leads/{lead}/orcr', [AcquisitionLeadReviewController::class, 'orcr']);
        Route::patch('/acquisition-leads/{lead}', [AcquisitionLeadReviewController::class, 'update']);
        Route::post('/acquisition-leads/{lead}/to-inventory', [AcquisitionLeadReviewController::class, 'addToInventory']);
        Route::get('/margin-setting', [MarginSettingController::class, 'show']); // default margin for new cars

        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);

        // Support inbox ("Talk to a person" chats).
        Route::get('/support', [SupportInboxController::class, 'index']);
        Route::get('/support/{conversation}', [SupportInboxController::class, 'show']);
        Route::post('/support/{conversation}/messages', [SupportInboxController::class, 'reply'])->middleware('throttle:60,1,support-reply');
        Route::patch('/support/{conversation}', [SupportInboxController::class, 'update']);
    });
});
