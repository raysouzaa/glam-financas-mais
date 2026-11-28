<?php
return [
 // Google Analytics 4 (G-XXXXXXX). Só é carregado depois que o visitante aceita os cookies de análise.
 // Integração com o WhatsApp: token que a API de integração manda em "Authorization: Bearer" e o número do bot
 // (só dígitos, com DDI), usado no link "Abrir o WhatsApp" do perfil. Sem token, a integração fica desligada.
 'whatsapp'=>['token'=>env('WHATSAPP_INTEGRACAO_TOKEN'),'numero'=>preg_replace('/\D/','',(string)env('WHATSAPP_NUMERO_BOT',''))],
 'google_analytics'=>['id'=>env('GOOGLE_ANALYTICS_ID')],
 'google_sheets'=>['spreadsheet_id'=>env('GOOGLE_SHEETS_ID'),'credentials'=>env('GOOGLE_APPLICATION_CREDENTIALS','/var/www/html/storage/app/google-service-account.json'),'tab'=>env('GOOGLE_SHEETS_TAB','FinancaPlus_Lancamentos'),'owner_email'=>env('GOOGLE_SHEETS_OWNER_EMAIL'),'sync_enabled'=>filter_var(env('GOOGLE_SHEETS_SYNC_ENABLED',false),FILTER_VALIDATE_BOOL)]];
