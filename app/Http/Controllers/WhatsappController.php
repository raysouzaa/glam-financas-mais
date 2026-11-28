<?php

namespace App\Http\Controllers;

use App\Services\WhatsappBot;
use Illuminate\Http\Request;

/**
 * API da integração com o WhatsApp (contrato em docs/WHATSAPP.md).
 * Quem chama é a API de integração, que recebe os webhooks da Meta, repassa o texto para cá
 * e envia ao usuário a "resposta" devolvida.
 */
class WhatsappController
{
    public function mensagem(Request $request, WhatsappBot $bot)
    {
        $dados = $request->validate([
            'telefone' => ['required', 'string', 'regex:/^\+?\d[\d\s().-]{8,20}$/'],
            'texto' => ['nullable', 'string', 'max:1000'],
            'mensagem_id' => ['required', 'string', 'max:191'],
        ], [
            'telefone.required' => 'Informe o telefone de quem mandou a mensagem.',
            'telefone.regex' => 'Telefone inválido: mande só os dígitos, com DDI (ex.: 5591999999999).',
            'mensagem_id.required' => 'Informe o ID da mensagem (o wamid da Meta).',
            'texto.max' => 'O texto pode ter no máximo 1000 caracteres.',
        ]);

        return response()->json($bot->processar($dados['telefone'], (string) ($dados['texto'] ?? ''), $dados['mensagem_id']));
    }
}
