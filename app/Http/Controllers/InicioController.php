<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * Endereço principal (/): quem está logado vê o painel, como sempre;
 * visitante vê a página de apresentação do produto, com "Entrar" e "Criar conta".
 */
class InicioController
{
    public function __invoke(Request $request)
    {
        if (Auth::check()) {
            return app(FinanceController::class)->dashboard($request);
        }

        return Inertia::render('Inicio');
    }
}
