<?php

namespace App\Http\Controllers;

use Inertia\Inertia;

/** Termos de Uso e Política de Privacidade: páginas públicas, abertas com ou sem login. */
class LegalController
{
    public function termos()
    {
        return Inertia::render('Termos', ['legal' => config('legal')]);
    }

    public function privacidade()
    {
        return Inertia::render('Privacidade', [
            'legal' => config('legal'),
            'analytics' => (bool) config('services.google_analytics.id'),
        ]);
    }
}
