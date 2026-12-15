# uazapi agora é Orkesio — o que mudou e o que a ConnectyHub aproveita (15/12/2026)

A uazapi, provedor do WhatsApp da ConnectyHub, mudou o nome para **Orkesio** e lançou uma API nova (documentação em `orkesio.com/docs`, OpenAPI em `orkesio.com/docs/openapi-bundled.json`). A ConnectyHub está para os clientes dela como a Orkesio está para a ConnectyHub: a API pública `/api/v1` da ConnectyHub hoje é montada a partir da especificação antiga da uazapi (`scripts/generate-connectyhub-openapi.mjs`, rotas `/provider/*`).

## Situação verificada no nosso servidor

- O servidor que usamos (`***.uazapi.com`) já roda a versão **3.1.5 (build de 14/12/2026)** e já responde às rotas novas (`GET /access/me` responde 401 sem token, em vez de 404). Ou seja: **os recursos novos já estão disponíveis para nós sem trocar de servidor nem de contrato.**
- A documentação diz que as rotas antigas (`/instance/*`, `/send/*`, `/message/*`, `/sender/*`) **continuam funcionando** e não dá data de desligamento. O token atual continua valendo; a diferença é o cabeçalho `inboxid`, obrigatório nas rotas novas.
- Nada quebra hoje. A migração pode ser gradual.

## O que mudou na API (resumo)

| Antes (uazapi) | Agora (Orkesio) |
|---|---|
| "instância" (`/instance/*`) | "inbox" (`/inbox/*`), com `inboxid` no cabeçalho |
| uma rota por tipo (`/send/text`, `/send/media`, `/send/menu`...) | uma rota só: `POST /messages` com `type` |
| `POST /message/find` | `GET /messages` com filtros e cursor |
| `/sender/*` | `/campaigns` (agendar, pausar, retomar, cancelar) |
| eventos `messages`, `messages_update`, `connection`... | eventos `message.received`, `message.status`, `inbox.status`... (26 tipos) |
| webhook sem assinatura, sem nova tentativa | webhook assinado (Standard Webhooks, HMAC-SHA256), até 3 novas tentativas (10 s, 1 min, 5 min), lista de falhas e reenvio |
| erro `{"error": "texto"}` | erro `{"error": "codigo", "message": "texto"}` com códigos estáveis |
| timestamps em milissegundos, `camelCase` | ISO 8601, `snake_case` |

## Recursos novos ou melhores que interessam

1. **Webhook assinado com nova tentativa e reenvio de falhas.** Hoje, se o app estiver reiniciando no instante em que chega uma mensagem, o evento pode se perder. Com a Orkesio, a entrega tenta de novo e as falhas ficam listadas para reenvio. É a melhoria de maior valor para o atendimento.
2. **Motivo da desconexão.** `inbox.status` traz `reason`: `logged_out`, `banned` (com `banned_until`), `plan_limit`, `token_expired`. Hoje não tratamos "banido" em lugar nenhum do código.
3. **Erros de conta que param o envio.** `account_restricted` e `new_chat_limit` (403) dizem que o número está restringido ou passou da cota de conversas novas. A doc manda **não repetir**. As campanhas se pausam sozinhas nesses casos.
4. **Origem de anúncio na mensagem.** `GET /messages` filtra por `referral` e `referral_source_id`, e envio aceita `track_source`/`track_id`. Liga a mensagem ao anúncio Click-to-WhatsApp: completa o arquivo do lead e a origem dos Visitantes da loja.
5. **Reações e ligações como eventos próprios.** `message.reaction` (o 👍 do cliente) e `call.updated`/`call.log` (ligação perdida, recusada, atendida).
6. **Recibo por mensagem.** `GET /messages/{id}/receipts`: quem recebeu e quem leu. Útil para confirmar que o cliente viu o aviso do pedido.
7. **Campanhas mais seguras.** Agendamento até 365 dias, pausa/retomada, intervalo aleatório entre envios, contagem de enviados e falhas por campanha, pausa automática quando a conta é restringida.
8. **Histórico na conexão.** `history_days` (0 a 365) no `connect`, com eventos `history.batch` e `history.completed`. Alimenta o "Aprender com meu histórico".
9. **Proxy regional por número.** País, estado e cidade (`/proxy-regions/*`). Conectar o número do cliente por um IP da cidade dele reduz o risco de bloqueio.
10. **Acessos com token próprio por nível** (até 50 por inbox). Permite dar a um parceiro ou integrador um token que só faz o necessário.
11. **CRM nativo** (leads, `field01`–`field20`, tags como colunas de kanban). A ConnectyHub já tem CRM próprio, mais completo; não vale trocar.
12. **Servidor MCP** (13 ferramentas), **SDK TypeScript**, `llms.txt` e `llms-full.txt` para agentes de IA lerem a documentação.

Já existiam e já usamos: Pix e cobrança, evento de calendário, transcrição de áudio pelo provedor, presença (digitando/gravando), limites de conversa (`wa_messages_limits`), newsletters, Status.

## O que fazer na ConnectyHub

### 1. Para os nossos agentes (melhora o atendimento)

| Prioridade | O quê | Ganho |
|---|---|---|
| Alta | Webhook novo assinado (`POST /webhooks` com `secret`, `retries: 3`) em paralelo ao atual, com verificação HMAC na nossa rota | Mensagem não se perde em reinício ou deploy; segurança melhor que o segredo fixo atual |
| Alta | Tratar `banned`, `logged_out`, `account_restricted` e `new_chat_limit`: parar o agente, avisar o cliente no painel e por push | O agente para de insistir num número restringido, o que piora o bloqueio |
| Alta | Ligação perdida (`call.log` com resultado "perdida"): o agente manda "vi que você ligou, posso ajudar por aqui?" | Atendimento humano, nenhuma ligação sem resposta |
| Média | Reação do cliente (`message.reaction`) entra no contexto do agente: 👍 depois do resumo do pedido vale como "confirmo" | Menos perguntas repetidas |
| Média | Origem de anúncio (`referral`) gravada no arquivo do lead | Saber qual anúncio trouxe a venda |
| Média | `POST /numbers/check` antes de follow-up e campanha | Menos falha e menos risco de bloqueio |
| Média | Proxy regional na conexão de cada número, pela cidade da loja | Menos bloqueio |
| Baixa | Recibo de leitura dos avisos de pedido | Saber se o cliente viu |
| Baixa | Histórico com `history_days` na conexão | Aprendizado com o histórico mais completo |

### 2. Para a nossa API pública e documentação (somos a "Orkesio" dos nossos clientes)

1. **Lançar o formato novo na nossa API, sem quebrar o atual.** Manter `/api/v1` e `/api/v1/provider/*` como estão e criar o formato novo (rota única de envio com `type`, `GET /messages` com cursor, `/campaigns`, eventos `message.received` etc.), sempre com a nossa chave e as nossas regras de cliente.
2. **Webhooks da ConnectyHub assinados** no padrão Standard Webhooks (mesmos cabeçalhos `Webhook-Id`, `Webhook-Timestamp`, `Webhook-Signature`), com nova tentativa e reenvio. Já temos `/webhooks/deliveries` e retry manual; falta a assinatura padrão e os nomes novos dos eventos.
3. **Gerar a nossa especificação a partir da OpenAPI da Orkesio.** O script `generate-connectyhub-openapi.mjs` hoje lê o YAML antigo da uazapi. Trocar a fonte, reaplicar as rotas bloqueadas (admin, global, token) e regenerar `docs/connectyhub-openapi-spec.yaml`.
4. **Páginas novas na documentação:** códigos de erro (com o que repetir e o que não repetir), guia anti-bloqueio (checar números, limites, intervalos), campanhas, verificação de assinatura do webhook, e `llms.txt` para os agentes de IA dos clientes lerem a nossa documentação.
5. **Servidor MCP da ConnectyHub** para os clientes ligarem os próprios agentes de IA na nossa API (enviar mensagem, listar leads, atualizar lead).
6. **Campanhas pela API** (`/campaigns`) com a pausa automática em conta restringida. A regra registrada continua: no painel, disparo em massa só pelo oficial da Meta; pela API pública o `/sender` (agora campanhas) é liberado.

### 3. O que não fazer agora

- Não trocar o nosso CRM pelo CRM da Orkesio.
- Não reescrever tudo para as rotas novas de uma vez. As antigas continuam funcionando; migrar por partes, começando pelo webhook.

## Pontos a confirmar com a Orkesio

- Data de desligamento das rotas e eventos antigos (a documentação não diz).
- Se o domínio da API muda de `uazapi.com` para `{subdominio}.orkesio.dev` e quando.
- Se o plano atual inclui o proxy regional e o webhook assinado sem custo extra.
- Limite de requisições por segundo (a doc só cita `429` com `Retry-After`).
