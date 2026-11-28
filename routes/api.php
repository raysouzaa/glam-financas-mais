<?php

use App\Http\Controllers\WhatsappController;
use App\Http\Middleware\TokenIntegracaoWhatsapp;
use Illuminate\Support\Facades\Route;

// Integração com o WhatsApp: a API de integração repassa cada mensagem recebida (contrato em docs/WHATSAPP.md).
Route::post('/whatsapp/mensagens', [WhatsappController::class, 'mensagem'])
    ->middleware([TokenIntegracaoWhatsapp::class, 'throttle:whatsapp'])
    ->name('whatsapp.mensagem');
