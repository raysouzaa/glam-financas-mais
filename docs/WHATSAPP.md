# Integração com o WhatsApp

O GlamFinanças não fala direto com a Meta. Quem recebe os webhooks do WhatsApp (Cloud API) e envia as respostas é a **API de integração**, um serviço à parte. Para cada mensagem de texto recebida, ela chama o endpoint abaixo e manda ao usuário o texto que vier em `resposta`.

```
Usuário no WhatsApp ──► Meta (Cloud API) ──webhook──► API de integração ──POST──► GlamFinanças
                    ◄──────────── envia "resposta" ◄──────────────────────────── (JSON)
```

## Configuração

No `.env` do GlamFinanças (depois, `docker compose up -d --force-recreate app worker scheduler`):

```
WHATSAPP_INTEGRACAO_TOKEN=<openssl rand -hex 32>
WHATSAPP_NUMERO_BOT=5591999999999
```

- `WHATSAPP_INTEGRACAO_TOKEN`: segredo compartilhado com a API de integração. Sem ele, o endpoint responde `503` e o perfil mostra "Em breve".
- `WHATSAPP_NUMERO_BOT`: número do bot, só dígitos e com DDI. É usado no botão "Enviar pelo WhatsApp" do perfil (`https://wa.me/<número>?text=vincular <código>`).

## Endpoint

`POST https://glamfinancas.com.br/api/whatsapp/mensagens`

Cabeçalhos:

```
Authorization: Bearer <WHATSAPP_INTEGRACAO_TOKEN>
Content-Type: application/json
```

Corpo:

| Campo | Obrigatório | O que é |
|---|---|---|
| `telefone` | sim | Número de quem mandou, com DDI. Use o `from` (ou `wa_id`) do webhook, ex.: `5591985166633`. Celular brasileiro sem o nono dígito (`559185166633`) também é aceito: o app acrescenta o 9. |
| `texto` | não | Texto da mensagem (`messages[].text.body`). Vazio ou ausente = mensagem que não é texto. Até 1000 caracteres. |
| `mensagem_id` | sim | ID da mensagem na Meta (`messages[].id`, o `wamid...`). Garante que a mesma mensagem não lance duas vezes. |

Resposta `200`:

```json
{
  "resposta": "✅ Despesa lançada: *R$ 45,90*\nMercado · Supermercado\nPix · 11/2026\n\nErrou? Mande *desfazer*.",
  "acao": "lancado",
  "lancamento_id": "9f3c...-uuid"
}
```

- `resposta`: texto para enviar ao usuário como está. Usa a formatação do WhatsApp (`*negrito*`) e quebras de linha.
- `acao`: o que aconteceu, para log e métricas na API de integração.
- `lancamento_id`: UUID do lançamento criado ou desfeito, ou `null`.

| `acao` | Quando |
|---|---|
| `lancado` | Criou o lançamento. |
| `pendente` | Faltou algo (valor, cartão ou tipo de receita). A resposta diz o que mandar de novo. |
| `desfeito` | O usuário mandou "desfazer" e o último lançamento feito pelo WhatsApp (nas últimas 24 h) foi excluído. |
| `desfazer_vazio`, `desfazer_bloqueado` | Nada para desfazer, ou o lançamento já tem parcela paga. |
| `vinculado` | O número foi conectado à conta dona do código. |
| `vincular_invalido`, `vincular_bloqueado` | Código errado ou vencido; depois de 5 erros em 10 min o número espera. |
| `nao_vinculado` | O número não está conectado a nenhuma conta. A resposta explica como conectar. |
| `ajuda` | "oi", "ajuda", "menu"... |
| `sem_texto` | Mensagem sem texto (áudio, foto, figurinha). |
| `repetida` | **Esse `mensagem_id` já foi processado.** Devolve a mesma resposta de antes: **não envie de novo** ao usuário. |

Erros:

| Status | Quando |
|---|---|
| `401` | Token ausente ou errado. |
| `422` | Campos inválidos (`{"message": ..., "errors": {...}}`). |
| `429` | Mais de 600 chamadas por minuto. |
| `503` | Integração desligada (sem `WHATSAPP_INTEGRACAO_TOKEN`). |
| `5xx` | Erro inesperado. O `mensagem_id` é liberado, então dá para tentar de novo. |

## O que a API de integração precisa fazer

1. Validar a assinatura do webhook da Meta (`X-Hub-Signature-256`) antes de qualquer coisa.
2. Responder `200` para a Meta rápido. Se o GlamFinanças demorar, processar em fila, porque a Meta reenvia o webhook quando não recebe resposta.
3. Para cada mensagem recebida (`entry[].changes[].value.messages[]`), chamar o endpoint com `from`, `text.body` e `id`.
4. Se `acao` não for `repetida`, enviar `resposta` ao usuário pela Cloud API como mensagem de texto. Ela vai dentro da janela de atendimento de 24 h, então não precisa de template.
5. Ignorar os eventos de status (`statuses[]`: entregue, lido...), que não são mensagens.

## Como o usuário conecta o número

1. No app, **Meu perfil → WhatsApp → Conectar meu WhatsApp**. Aparece um código de 6 dígitos, válido por 15 minutos (o banco guarda só o hash).
2. O botão "Enviar pelo WhatsApp" abre a conversa com o bot com o texto `vincular 123456` já preenchido.
3. O bot recebe, confere o código e conecta o número que mandou. Se esse número estava em outra conta, sai de lá. A tela do perfil atualiza sozinha.
4. Para desconectar: **Meu perfil → WhatsApp → Desconectar**.

## Testar sem o WhatsApp

```bash
curl -s https://glamfinancas.com.br/api/whatsapp/mensagens \
  -H "Authorization: Bearer $WHATSAPP_INTEGRACAO_TOKEN" -H 'Content-Type: application/json' \
  -d '{"telefone":"5591985166633","texto":"mercado 45,90","mensagem_id":"teste-1"}'
```

Cada teste precisa de um `mensagem_id` novo; repetir o mesmo devolve `acao: "repetida"`.

## Dados guardados

- `users.whatsapp`, `whatsapp_vinculado_em`, `whatsapp_codigo` (hash SHA-256) e `whatsapp_codigo_expira_em`.
- `whatsapp_mensagens`: cada mensagem (ID, telefone, conta, lançamento, ação e resposta). Apagada depois de 90 dias por uma tarefa diária do scheduler, como diz a Política de Privacidade.
- Os lançamentos criados pelo bot ficam com `origin = whatsapp`, e a auditoria também.
