<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/**
 * Protege a API usada pela integração do WhatsApp: só passa quem manda
 * "Authorization: Bearer <WHATSAPP_INTEGRACAO_TOKEN>". Sem o token configurado, a integração fica desligada.
 */
class TokenIntegracaoWhatsapp
{
    public function handle(Request $request, Closure $next)
    {
        $token = (string) config('services.whatsapp.token');
        if ($token === '') {
            return response()->json(['erro' => 'Integração com o WhatsApp desligada.'], 503);
        }
        if (! hash_equals($token, (string) $request->bearerToken())) {
            return response()->json(['erro' => 'Token inválido.'], 401);
        }

        return $next($request);
    }
}
