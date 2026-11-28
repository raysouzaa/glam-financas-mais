<?php

/**
 * Termos de Uso e Política de Privacidade.
 * Ao mudar o texto de um dos documentos, suba a "versao" e a "atualizado_em":
 * a versão aceita por cada conta fica gravada em users.terms_version.
 */
return [
    'versao' => '2026-11-28',
    'atualizado_em' => '28 de novembro de 2026',
    // Controladora dos dados (LGPD). Se abrir CNPJ, preencha 'documento'.
    'responsavel' => env('LEGAL_RESPONSAVEL', 'Raiany Souza (RS Solutions)'),
    'documento' => env('LEGAL_DOCUMENTO', ''),
    'cidade' => 'Belém, PA',
    // Canal para dúvidas e pedidos sobre dados pessoais (encarregado/DPO).
    'email' => env('LEGAL_EMAIL', 'raydesouza52@gmail.com'),
];
