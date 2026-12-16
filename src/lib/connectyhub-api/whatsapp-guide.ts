/** Public integration guide for the ConnectyHub WhatsApp API (served at /admin/documentacao/whatsapp/guide.md). */
export const whatsappApiGuide = `# API de WhatsApp da ConnectyHub: guia de integração

Base: \`https://www.connectyhub.com.br/api/v1\`. Autentique com \`Authorization: Bearer <chave>\` ou \`x-connectyhub-api-key\`.
Especificação completa: /admin/documentacao/openapi.json.

## Níveis de chave

Ao gerar a chave no painel (API > Chaves), escolha o nível:

| Nível | Pode |
| --- | --- |
| Leitura | consultar números, conversas, mensagens e webhooks |
| Envio | o mesmo, e enviar mensagens |
| Gestão | o mesmo, e criar números e webhooks |
| Completa | o mesmo, e usar as rotas avançadas em \`/provider/*\` |

Dê a um parceiro só o nível de que ele precisa.

## Enviar mensagens

- Texto: \`POST /messages/text\`. Mídia: \`POST /messages/media\`.
- Rotas avançadas: \`POST /provider/send/*\` (menu, enquete, contato, localização, evento, Pix) e campanhas em \`/provider/sender/*\`.
- O formato novo \`POST /provider/messages\` e \`/provider/campaigns\` é recusado (403 \`send_route_not_allowed\`):
  todo envio passa pelo registro da ConnectyHub (links rastreados, histórico, descadastro e proteção do número).

## Erros: o que repetir e o que não repetir

| Código | O que fazer |
| --- | --- |
| \`rate_limited\`, \`unavailable\` | Repita depois do \`Retry-After\`, com espera crescente |
| \`new_chat_restricted\` (409) | Não repita. O WhatsApp limitou conversas novas neste número; responda só a quem já escreveu até o prazo |
| \`not_on_whatsapp\` (422) | Não repita. O número não tem WhatsApp |
| \`account_restricted\`, \`new_chat_limit\`, \`reachout_timelock\` | Não repita. Veja \`GET /provider/inbox/limits\` |
| \`missing_scope\` (403) | A chave não tem o nível necessário |
| \`proxy_path_not_allowed\` (403) | Rota reservada à plataforma |

## Como evitar bloqueio do número

1. Antes de campanhas e follow-ups, consulte \`GET /provider/inbox/limits?instanceId=...\`. Se \`can_start_chats\` for \`false\`, pare.
2. Fale primeiro com quem pediu contato. Mensagem fria em massa derruba números.
3. Verifique números só em lotes pequenos (\`POST /provider/numbers/check\` ou \`/provider/chat/check\`). Varrer listas grandes restringe a conta.
4. Espace os envios (\`delayMin\`/\`delayMax\` nas campanhas) e varie o texto.
5. Ofereça sempre um jeito de sair da lista e respeite quem pediu para sair.
6. Mantenha a proteção de conexão do Brasil (\`GET/PATCH /provider/inbox/proxy\`), de preferência no estado da loja.

## Campanhas

\`POST /provider/sender/simple\` (mesma mensagem) e \`/provider/sender/advanced\` (mensagem por contato), com \`scheduled_for\`, \`delayMin\` e \`delayMax\`.
Acompanhe pelo webhook \`sender\` (\`type: campaign.update\`). Se o WhatsApp restringir o número, a ConnectyHub pausa sozinha as campanhas em andamento ou agendadas (nunca apaga). Depois do prazo, retome com \`POST /provider/sender/edit\` e \`action: "continue"\`.

## Webhooks

Cadastre em \`POST /webhooks\`. O segredo \`whsec_...\` aparece uma vez só, na criação.

Cada entrega traz:

- \`event\`: nome antigo (\`messages\`, \`messages_update\`, \`connection\`...). Continua igual.
- \`type\`: nome novo (\`message.received\`, \`message.sent\`, \`message.status\`, \`inbox.status\`, \`call.log\`, \`campaign.update\`...).

### Verificar a assinatura (Standard Webhooks)

Cabeçalhos \`webhook-id\`, \`webhook-timestamp\` e \`webhook-signature\` (\`v1,<base64>\`).
A assinatura é o HMAC-SHA256 de \`<webhook-id>.<webhook-timestamp>.<corpo bruto>\`, com a chave = base64 decodificado do trecho depois de \`whsec_\`.
Recuse entregas com mais de 5 minutos. Qualquer biblioteca \`standardwebhooks\` faz isso:

\`\`\`js
import { Webhook } from "standardwebhooks";
const payload = new Webhook(process.env.CONNECTYHUB_WEBHOOK_SECRET).verify(rawBody, headers);
\`\`\`

O \`webhook-id\` é o mesmo nas novas tentativas: use-o para descartar repetidos.
O cabeçalho antigo \`x-connectyhub-signature: sha256=<hex>\` (HMAC do corpo com o segredo inteiro) continua sendo enviado.

## Migração do formato antigo

Nada quebra: rotas, nomes de evento e cabeçalhos antigos continuam. Para adotar o novo:

1. Leia \`type\` em vez de \`event\` no seu receptor.
2. Troque a verificação \`x-connectyhub-signature\` pela Standard Webhooks.
3. Use as rotas novas em \`/provider/*\`: limites, proteção, perfil comercial, respostas rápidas, bloqueios, agenda do celular e etiquetas.
4. Gere chaves por nível para cada integração.

## MCP

Agentes de IA (Claude, ChatGPT, Cursor, n8n) podem usar a API pelo MCP da ConnectyHub: \`https://www.connectyhub.com.br/api/mcp\`,
com a mesma chave. Sem nível de envio, o MCP só lê.
`;
