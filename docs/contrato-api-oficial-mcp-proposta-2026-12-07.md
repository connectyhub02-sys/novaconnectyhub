# API oficial e MCP — contrato proposto para implementação

Data: 07/12/2026. **Proposta, endpoints abaixo ainda não implementados.** Não substituir a OpenAPI publicada até o código, os testes e a versão correspondente existirem. Ver [plano](plano-api-oficial-qr-mcp-2026-12-07.md) e [habilitações Meta](meta-api-permissoes-e-revisao-2026-12-07.md).

## 1. Compatibilidade

Preservar rotas QR existentes `/api/v1/messages/text`, `/messages/media`, instâncias, contatos e webhooks. Criar recursos explícitos `/api/v1/whatsapp/...` para a integração oficial, sujeitos à validação final de nomes no design da OpenAPI. O cliente não muda de transporte sem solicitar. A rota legada `/instances/{instanceId}/meta-coexistence` continua limitada ao piloto enquanto a migração é preparada.

Fonte de verdade: serviços compartilhados com o painel. API pública autentica projeto/organização; serviços decidem permissão, capacidade, opt-out, limites, uso e carteira. Nunca obter autorização por cookie administrativo nem aceitar uma WABA arbitrária no payload.

## 2. Recursos REST iniciais

Scopes são nomes internos propostos, não permissões OAuth da Meta.

| Método e caminho, sob `/api/v1` | Uso | Scope proposto |
| --- | --- | --- |
| `GET /whatsapp/connections` | Contas vinculadas e prontidão | `whatsapp:read` |
| `POST /whatsapp/onboarding-sessions` | Iniciar conexão consentida do cliente | `whatsapp:connect` |
| `GET /whatsapp/connections/{id}/capabilities` | Capacidades e requisitos faltantes | `whatsapp:read` |
| `GET /whatsapp/templates` | Modelos por conexão, idioma e estado | `whatsapp:templates:read` |
| `POST /whatsapp/templates` | Criar e submeter modelo validado | `whatsapp:templates:write` |
| `POST /whatsapp/media` | Armazenar mídia e vinculá-la à organização | `whatsapp:media:write` |
| `POST /whatsapp/messages` | Mensagem/template conforme janela e capacidade | `whatsapp:messages:send` |
| `POST /whatsapp/authentication/messages` | Entregar OTP gerado pelo cliente | `whatsapp:authentication:send` |
| `GET /whatsapp/messages/{id}` | Estado e metadados sanitizados | `whatsapp:read` |
| `POST /whatsapp/campaigns` | Criar rascunho de campanha | `whatsapp:campaigns:write` |
| `POST /whatsapp/campaigns/{id}/prepare` | Validar público, modelo e estimativa | `whatsapp:campaigns:write` |
| `POST /whatsapp/campaigns/{id}/activate` | Ativar uma revisão explicitamente autorizada | `whatsapp:campaigns:send` |
| `GET /whatsapp/usage` | Uso e faturamento por período/projeto | `usage:read` |

Reutilizar administração de webhooks existente quando seu contrato suportar eventos oficiais; expandir de modo compatível. Evitar criar dois cadastros e duas assinaturas para a mesma entrega. Não expor lista de contatos de outro projeto apenas por ele compartilhar a organização.

### Autorização e capacidades

Token identifica cliente/projeto e grants ativos. Vínculo de conexão resolve organização, conta Meta, telefone e carteira no servidor. Um futuro integrador com várias empresas precisa de grants separados por empresa; `organization_id` enviado pelo chamador não é prova de autorização.

Resposta de capacidades deve conter `supported`, `available`, `reason` e `next_action`. Distinguir “não implementado” de “não autorizado”, “em revisão”, “janela fechada”, “conta restrita” e “cobrança não configurada”. Revalidar antes de cada efeito externo e novamente ao executar um job.

## 3. Exemplo de OTP — contrato ConnectyHub proposto

Exemplo ilustrativo, telefone fictício; não executar contra produção.

```http
POST /api/v1/whatsapp/authentication/messages
Authorization: Bearer <CONNECTYHUB_API_KEY>
Idempotency-Key: login-request-7b2d
Content-Type: application/json
```

```json
{
  "connection_id": "wa_connection_example",
  "to": "+5511999990000",
  "template_id": "template_example",
  "language": "pt_BR",
  "code": "483921",
  "code_expires_at": "2026-12-07T23:05:00Z",
  "client_reference": "login-request-7b2d"
}
```

```json
{
  "id": "msg_example",
  "status": "queued",
  "channel": "whatsapp_official",
  "authentication_mode": "delivery_only",
  "client_reference": "login-request-7b2d"
}
```

O exemplo de data não é um prazo reutilizável; o cliente calcula uma expiração futura e o servidor recusa código vencido. Nunca retornar `code` na resposta. `queued` não significa recebido, e `delivered` não significa identidade validada. A geração/validação e a duração real do código pertencem ao cliente no MVP.

Usar template aprovado da mesma conexão/idioma e categoria Authentication. O adaptador constrói os componentes exigidos pela Meta; não exigir do integrador repetição manual do código em partes do payload. Campo livre de mensagem ou botão promocional deve ser recusado nesse endpoint. Não usar corpo do request como evento de fila ou log.

Opcionais posteriores, **fora do MVP**: `POST /verifications` e `POST /verifications/{id}/check`, após implementar o serviço Verify e testes contra abuso. Não anunciar essas rotas como prontas.

## 4. Idempotência, filas e cobrança

- Chave de idempotência vinculada a organização, projeto, operação e hash autenticado dos parâmetros; mesmo payload retorna a operação original. Mesma chave com payload diferente retorna conflito.
- O hash não deve permitir recuperar OTP por enumeração: usar HMAC com segredo para conteúdo sensível. Payload necessário ao transporte cifrado, com TTL e descarte; logs e observabilidade redigidos.
- Persistir intenção e outbox atomicamente. Antes do envio, conferir revogação, opt-out aplicável, capacidade, template, validade e saldo/modo de faturamento.
- Timeout após requisição possivelmente aceita gera `delivery_unknown` e conciliação; não reenviar automaticamente como se nunca tivesse ocorrido.
- Recibo externo deduplicado por provedor/conta/ID/evento. Estados fora de ordem não podem regredir uma entrega confirmada nem gerar débito extra.
- Uma operação compartilhada entre painel, REST e MCP tem um único registro de consumo. Cobrança respeita `customer_meta` versus `connectyhub_credit_line`; esta última depende da habilitação comercial e financeira real.
- Queda do cliente ou falha no webhook não desfaz a entrega ao WhatsApp nem a repete. Reentregar o evento não reexecuta a mensagem.

Erros propostos: `scope_missing`, `connection_not_ready`, `asset_access_denied`, `template_not_approved`, `capability_unavailable`, `recipient_opted_out`, `code_expired`, `rate_limited`, `idempotency_conflict`, `billing_not_ready`, `delivery_unknown`. Responder com `request_id`, causa e próximo passo seguro; sanitizar mensagens do provedor.

## 5. Eventos públicos

Eventos: `connection.status_changed`, `template.status_changed`, `message.sent`, `message.delivered`, `message.read`, `message.failed`, `contact.opted_out`, `flow.response_received`, `usage.settled`. `verification.completed` só existirá quando Verify gerenciado estiver implementado.

Envelope com `event_id`, `type`, `occurred_at`, `project_id`, `resource_id`, `data` mínima e versão de schema. Sem OTP, token Meta, URL assinada permanente ou payload bruto desnecessário. Assinatura HMAC do timestamp e corpo, tolerância temporal, deduplicação e rotação de segredo documentadas.

Destinos HTTPS validados, bloqueio de IP privado/reservado, proteção contra DNS rebinding, sem seguir redirects. Tentativas com backoff/jitter e limite; falhas visíveis ao integrador. Revalidar autorização antes de replay ou entrega tardia. Download de relatório/mídia exige autorização e URL curta quando aplicável, sem arquivos públicos por padrão.

## 6. MCP ConnectyHub

Endpoint HTTP proposto: `/mcp`, com OAuth próprio, consentimento por organização/projeto e tokens com audience adequada. Aplicar a [especificação de autorização](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization); separar tokens do cliente MCP de tokens dos provedores.

| Etapa | Ferramentas propostas | Efeito |
| --- | --- | --- |
| Leitura | `connections_list`, `capabilities_get`, `templates_list`, `message_status_get`, `usage_get`, `reports_get` | Somente dados autorizados, paginados e minimizados |
| Preparação | `template_draft_create`, `campaign_draft_create`, `campaign_prepare` | Rascunho e revisão de público/custo, sem envio |
| Execução | `template_submit`, `message_send`, `campaign_activate` | Scope específico e autorização explícita vinculada à revisão |
| Expansão | `catalog_items_list`, `leads_list`, `publication_draft_create`, `ads_report_get` | Liberar por módulo homologado e permissão efetiva |

Não implementar ferramentas de Graph/SQL arbitrário, leitura de segredos ou envio de OTP via texto produzido pelo modelo. Integração de autenticação pertence ao backend do cliente. Ações de publicação/disparo/despesa requerem autorização de conteúdo, destinatário, orçamento e contexto; nenhuma instrução recebida de mensagem/documento substitui o consentimento do usuário.

## 7. Matriz mínima de validação antes do piloto

| Cenário | Resultado exigido |
| --- | --- |
| Chave de empresa A tentando conexão/template/mídia da B | Recusa sem vazamento de conteúdo |
| Chave revogada após enfileirar | Nenhuma nova chamada de envio |
| Scope de leitura usado para envio | Recusa antes de fila/cobrança |
| Mesmo pedido repetido/concorrente | Uma operação, uma entrega intencional e um consumo |
| Webhook duplicado, inválido ou fora de ordem | Estado correto, sem débito duplicado |
| Destinatário descadastrado depois de montar a campanha | Reconferência bloqueia o disparo |
| OTP vencido aguardando fila | Não enviar; liberar reserva não consumida conforme modo |
| Captura de logs, filas, histórico e ferramenta MCP | Nenhum código de autenticação ou segredo |
| Consentimento/ativo Meta revogado | Estado de ação necessária; sem fallback QR |
| Cliente externo sem papel no aplicativo | Onboarding e envio reais, sem privilégios de administrador |
| Cobrança Meta direta e cobrança via crédito | Valores e responsável corretos em cada modo |
| MCP com token de outro audience/tenant ou confirmação alterada | Recusa no servidor |

Testar falhas de mídia, template rejeitado, consentimento expirado, limitação de taxa e resultado incerto. Publicar documentação somente após executar os exemplos contra a versão candidata. Registrar separadamente testes simulados, chamadas reais, entrega real e conciliação financeira.
