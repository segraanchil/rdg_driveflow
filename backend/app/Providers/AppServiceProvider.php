<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Email typography = the website's fonts (frontend tailwind.config.js), with system fallbacks
        // for mail apps that don't load web fonts. Shared with every email view as inline-style values.
        \Illuminate\Support\Facades\View::composer('emails.*', function ($view) {
            $view->with([
                'fontBody' => "'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                'fontDisplay' => "'Barlow Condensed', 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif",
            ]);
        });
    }
}
