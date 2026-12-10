# UAZAPI 3.1.2: documentação atualizada e plano de serviços (09/12/2026)

Princípio do titular: **a ConnectyHub é para os seus clientes o que a UAZAPI é para nós.** Cada capacidade nova do provedor deve virar serviço da ConnectyHub, no painel e na API, com a nossa camada de produto (chave própria, isolamento por cliente, cobrança, auditoria, webhooks por cliente e sanitização).

Fonte: `uazapiGO 3.1.2` fornecida pelo titular (150 caminhos, 14 eventos de webhook), comparada à cópia anterior do repositório (**2.1.1**, de 03/07/2026, 132 caminhos), à spec pública e ao código.

## 1. Feito nesta etapa (branch `claude/meta-chat-fidelity-20261209`, ainda não publicado)

- `uazapi-openapi-spec.yaml` substituída pela 3.1.2; `npm run api:docs` e `npm run api:audit` regenerados. **Cobertura: 150 caminhos, 141 no proxy `/api/v1/provider`, 9 bloqueados com motivo, 0 lacunas, 0 diferenças de método.** A spec pública passa de 142 para 176 endpoints e cita a UAZAPI 3.1.2.
- **Correção de segurança:** o proxy é lista de bloqueio, então os endpoints novos já estavam acessíveis. `POST /instance/token/rotate` deixaria a ConnectyHub com o token cifrado morto e desconectaria a instância; agora bloqueado (junto com `GET /status`, infraestrutura do provedor). Teste `tests/connectyhub-api-proxy-paths.test.ts`.
- **PATCH no proxy:** a 3.1.2 usa PATCH para editar respostas rápidas e coleções do catálogo; o proxy só aceitava GET/POST/PUT/DELETE e responderia 405.
- **Webhooks:** `blocks` não existe na 3.1.2 e saiu da lista assinável, da assinatura das instâncias API e dos consoles; entrou `status_posts` ("Status (stories)"). Como no provedor, `status_posts` só é entregue a endpoints que o nomeiam (lista vazia ou `*` não incluem). Instâncias do painel passam a assinar `status_posts` (a ingestão já desvia `status@broadcast` para `lead-status-watch`, sem criar conversa).
- Auditor corrigido: ao chegar na seção `webhooks:` atribuía o `post:` dos eventos ao último caminho (falso "POST /quick-replies/{id}").
- Validação: TypeScript, ESLint, 31 arquivos/250 testes de API, gateway e webhooks, mais o teste novo.

**Limite:** a mudança de assinatura vale quando o webhook da instância é configurado (criação/reconfiguração). Instâncias existentes continuam com a assinatura antiga até serem reconfiguradas; essa migração é uma etapa própria.

## 2. Serviços para os clientes

Legenda de entrega: **API** = já disponível via `/api/v1/provider/*` após publicar esta etapa; **API nativa** = promover a contrato ConnectyHub estável (`/v1/...`) com validação, cobrança e exemplos; **Painel** = funcionalidade no sistema ConnectyHub.

| Prioridade | Serviço | Provedor | Painel ConnectyHub | API ConnectyHub |
|---|---|---|---|---|
| P1 | **Interação com Status dos leads** (ver, reagir, comentar) | evento `status_posts`, `/send/status` (+`group`) | Religar a rotina desligada em 27/09 "até o provedor entregar os status", após confirmar eventos reais | Evento `status_posts` nos webhooks do cliente (feito) |
| P1 | **Modelos e carrossel no Atendimento** | `TemplateMessage`/`InteractiveMessage` em `messages`; `/message/find` (+`messageType`), `/message/download` | Balão fiel, como no Chat Meta oficial | Documentar os tipos e o `content` cru |
| P1 | **Mensagens que não abriram** | `/message/reload`, `messageType: error` | Botão "Recuperar mensagem" e reprocesso automático | API |
| P1 | **Fotos dos contatos** | `/chat/avatar` | Corrigir "Foto indisponível" no Atendimento/CRM | API, depois nativa em `/chats` |
| P2 | **Catálogo publicado no WhatsApp** | `/business/catalog/save`, coleções | Publicar/editar produtos e categorias a partir de Catálogo e pedidos (hoje só listar/mostrar/ocultar/apagar) | API; nativa `catalog-write` |
| P2 | **CRM sincronizado com o app** | `/lead/resolve`, `/lead/tags`, `/lead/tags/edit`, `/chat/find` (+`lead_awaitingReply`, `lead_tag`) | Resolver/etiquetar no painel reflete no WhatsApp; filas "aguardando você" | API; nativa `crm-leads` |
| P2 | **Respostas rápidas** | `/quick-replies` (CRUD) | Sincronizar atalhos do atendimento com o WhatsApp Business do cliente | API (com PATCH) |
| P2 | **Contadores de conversas** | `/chat/totalcount` | Badges de não lidas sem varrer chats | API |
| P2 | **Métricas de campanhas** | `/sender/stats`, evento `sender` | Relatório das campanhas UAZAPI no painel | API e evento `sender` |
| P2 | **Conexão com histórico controlado** | `/instance/connect` (+`history_days`), `/instance/history-sync/status` | Escolher dias de histórico e mostrar progresso real | Documentado; nativa em `/instances/{id}/connect` |
| P3 | **Convite de evento** | `/send/event` | Agenda: convite nativo ao confirmar horário | API; nativa `commerce-events` |
| P3 | **Pedido e pagamento na conversa** | `/message/payment/status`, `/send/request-payment` (+`orderMessageId`) | Atualizar "pago/enviado" na conversa quando o pedido muda | API, com regras de cobrança |
| P3 | **Campanhas avançadas** | `/sender/simple` (+`viewOnce`, `forward`, `groupStatus`, PIX, fonte/cor), `/sender/edit` (+`scheduled_for`) | Opções no disparo em massa | API |
| P3 | **Grupos e canais** | `/group/invitelink/{groupJID}`, `/group/list` (+`noParticipants`), `/newsletter/messages/edit` (+`caption`, `mediahandle`) | Link de convite e gestão de grupos | API |
| — | Proxy gerenciado | `/proxy-managed/countries`, `/instance/create`/`proxy` (+país/estado/cidade) | Uso interno da plataforma | API (países) |

## 3. Próximos passos sugeridos

1. Publicar esta etapa (documentação 3.1.2, bloqueio do token, PATCH, eventos).
2. Reconfigurar os webhooks das instâncias existentes (painel e API) para incluir `status_posts` e remover `blocks`, com relatório por instância.
3. Confirmar com eventos reais o formato de `status_posts` e de `TemplateMessage` (payload da mensagem da Vilma, 09/12 ~20:03) e então: religar a interação com Status; renderizar modelos/carrossel no Atendimento.
4. Promover para API nativa os grupos `crm-leads` e `catalog-write` (roteiro já registrado no gerador e na doc de cobertura), começando por avatar, contadores e tags.
5. Painel: catálogo publicado no WhatsApp e respostas rápidas sincronizadas.
