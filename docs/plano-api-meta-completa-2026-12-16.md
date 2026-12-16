# API e MCP Meta completos — plano

Data: 16/12/2026. Status: **planejamento**. Nada abaixo está implementado além do que a seção 2 marca como existente.

Pedido do titular: oferecer aos clientes, pela API e pelo MCP da ConnectyHub, toda a integração que temos com a Meta. O cliente ganha tempo e dinheiro porque usa o aplicativo já revisado da ConnectyHub, sem montar e homologar um aplicativo Meta próprio.

Este plano amplia o [plano de 07/12](plano-api-oficial-qr-mcp-2026-12-07.md) e se apoia no [inventário de permissões](meta-api-permissoes-e-revisao-2026-12-07.md) e no [contrato proposto](contrato-api-oficial-mcp-proposta-2026-12-07.md). Esses documentos continuam válidos. Aqui ficam o escopo completo, a ordem e os critérios de cada fase.

## 1. Condição que vem antes de tudo: enquadramento com a Meta

A ConnectyHub é **Tech Provider** verificado. Os termos atuais de Tech Provider (seções 5 e 9) **restringem revenda, cobrança pelo uso da plataforma e acesso de terceiros** fora do modelo permitido. Um acordo de parceria (Solution Partner / Technology Partner com Reseller add-on) pode liberar direitos específicos.

Consequências para este plano:

1. **Pode ser construído já:** software próprio em que cada cliente conecta os **próprios ativos** (WABA, página, Instagram, conta de anúncios, catálogo) ao aplicativo ConnectyHub Connect e opera esses ativos pela nossa API. Esse modelo é o mesmo que o painel já usa.
2. **Depende de resposta da Meta antes de vender:** (a) software houses revendendo a API para clientes finais delas; (b) cobrar tarifa Meta com margem pela nossa linha de crédito; (c) anunciar a oferta como "API da Meta". Enviar o chamado já redigido na seção 3.D do inventário de permissões, que hoje está parado.
3. **Nunca:** emprestar ativos, tokens ou números da ConnectyHub ao cliente; proxy Graph genérico; usar a API para contornar recusa, restrição ou revisão de outra empresa.

A proposta comercial deve dizer "integração pronta com Meta pela ConnectyHub", não "acesso à API da Meta".

## 2. O que já existe

| Área | Já existe | Público hoje? |
|---|---|---|
| API QR (UAZAPI/Orkesio) | 29 rotas nativas, 155 caminhos `/provider`, webhooks, uso | Sim, documentada |
| WhatsApp Oficial | `/api/v1/whatsapp`: conexões, modelos (ler/criar), mídia, mensagens, OTP, status, uso | Sim, 8 operações |
| Coexistência | `/instances/{id}/meta-coexistence`, piloto Vision | Não, só por cliente habilitado |
| MCP ConnectyHub | `/api/mcp` (15/12), 7 ferramentas da API QR, controle admin e registro de chamadas | Sim, só QR |
| Painel Meta | Campanhas oficiais com fila, agenda, personalização e listas; Flows, listas e botões; saúde e qualidade do número; caixa de entrada Messenger/Instagram; comentários e automações; publicação orgânica com calendário; Lead Ads; análise de anúncios; Pixel/Conversões; atribuição de cliques; estúdio de criativos; cliente do MCP de anúncios hospedado pela Meta | Não, só pelo painel |

Escopos de chave hoje: `whatsapp:*` (5), `instances:*`, `messages:send`, `webhooks:*`, `provider:proxy`. Não existe escopo para Instagram, Facebook, anúncios, leads, Pixel ou catálogo.

## 3. Catálogo-alvo por família

Prefixo `/api/v1/meta` para os recursos novos. `/api/v1/whatsapp` continua como está, para não quebrar quem já integra. A situação Meta vem do inventário de 07/12 e precisa ser reconferida no painel do desenvolvedor antes de cada fase.

| Família | Recursos REST principais | Permissões Meta | Situação Meta | Escopos novos |
|---|---|---|---|---|
| Conexão de ativos | `POST /meta/onboarding-sessions` (link hospedado de Embedded Signup / Login do Facebook), `GET /meta/connections`, `GET /meta/connections/{id}/capabilities`, `DELETE` (revogar) | `business_management`, `pages_show_list`, `instagram_basic` | Aprovado/renovado | `meta:connect`, `meta:read` |
| WhatsApp completo | Atual + perfil comercial, números e qualidade, limites, campanhas (rascunho → preparar → ativar → pausar), listas de contatos, Flows/pesquisas, descadastros, relatórios | `whatsapp_business_management`, `whatsapp_business_messaging` | Aprovado | `whatsapp:campaigns:write`, `whatsapp:campaigns:send`, `whatsapp:flows:write` |
| Coexistência | Generalizar o piloto: início, conclusão, retomada e estado, sem proxy Graph | Mesmas do WhatsApp | Aprovado | `whatsapp:coexistence` |
| Caixa de entrada | `GET /meta/conversations`, mensagens, `POST` resposta (Messenger e Instagram Direct), respeitando janela e tags | `pages_messaging`, `instagram_manage_messages`, `pages_manage_metadata` | Renovado | `meta:inbox:read`, `meta:inbox:send` |
| Comentários | Listar, responder, ocultar, excluir, resposta privada; regras de automação | `pages_read_user_content`, `pages_manage_engagement`, `instagram_manage_comments` | Aprovado (nov.) | `meta:comments:read`, `meta:comments:write` |
| Publicação | Posts, fotos, vídeos, Reels e carrossel no Facebook e Instagram, agendamento, calendário, estado da publicação | `pages_manage_posts`, `instagram_content_publish` | Aprovado (nov.) | `meta:publish` |
| Métricas orgânicas | Insights de página, perfil e post | `read_insights`, `instagram_manage_insights` | **Em análise** (pedido 1123065153928058) | `meta:insights:read` |
| Lead Ads | Formulários, leads, entrega por webhook, reenvio | `leads_retrieval`, `pages_manage_metadata` | Renovado | `meta:leads:read` |
| Anúncios (leitura) | Contas, campanhas, conjuntos, anúncios e relatórios | `ads_read` | Renovado | `meta:ads:read` |
| Anúncios (gestão) | Criar, editar, pausar; orçamento com teto por chave | `ads_management`, `pages_manage_ads` | Renovado | `meta:ads:write` (aprovação extra) |
| Pixel e Conversões | Eventos server-side com deduplicação, diagnóstico; eventos de conversão do WhatsApp | Pixel/CAPI; `whatsapp_business_manage_events` | Pixel ok; eventos WhatsApp **não pedido** | `meta:events:write` |
| Atribuição | Cliques de anúncio para WhatsApp ligados ao lead | Leitura de Ads e WhatsApp | Ok | `meta:ads:read` |
| Catálogo | Catálogos, itens, conjuntos, visibilidade | `catalog_management` | **Só em teste** | `meta:catalog:write` |

Fora da oferta, por decisão já registrada: X (exclusivo da operação admin), disparo em massa pelo canal QR, qualquer fallback do oficial para o QR, regras de Revisão de produtos (cabem só ao titular).

## 4. Base comum (fase 0)

Tudo o que vem depois depende disto:

1. **Conexão hospedada:** o cliente (ou o cliente do cliente, quando a Meta liberar) recebe um link nosso, autoriza no Facebook e escolhe os ativos. O token fica cifrado conosco, vinculado a organização, projeto e ativo. A chave nunca escolhe `organization_id`, WABA, página ou conta de anúncios fora desse vínculo.
2. **Capacidades por conexão:** resposta com `supported`, `available`, `reason` e `next_action`, seguindo o diagnóstico em 6 passos do inventário: implementado → aprovado no app → consentido no token → papel no ativo → elegível → plano ConnectyHub. É o que torna a API vendável: o cliente sabe por que algo não funciona.
3. **Escopos e chaves:** os escopos novos da seção 3, chave por projeto, rotação e revogação. Operações com dinheiro (orçamento de anúncio, campanhas pagas) exigem escopo próprio e teto configurado.
4. **Webhooks unificados:** reaproveitar `/api/v1/webhooks` com eventos Meta novos (`meta.message`, `meta.comment`, `meta.lead`, `meta.publish.status`, `whatsapp.status`, `ads.status`), com assinatura, retentativa e fila de falhas. O webhook central da Meta já valida a assinatura e separa por ativo.
5. **Uso, cobrança e limites:** cada operação gera um evento de uso, e REST e MCP contam uma vez só. Limites por projeto alinhados aos limites da Meta, para um cliente não derrubar a cota do aplicativo inteiro. Este é o maior risco técnico: **todos os clientes compartilham os limites do nosso aplicativo**.
6. **Auditoria e revogação:** registro de quem fez o quê em qual ativo; revogar a conexão interrompe jobs e eventos pendentes.
7. **Serviço de domínio único:** rotas públicas e MCP chamam os mesmos serviços do painel, nunca as rotas do painel e nunca um proxy Graph aberto.

## 5. Fases

Cada fase termina com: código e testes; OpenAPI e guia atualizados pelo gerador; ferramentas MCP correspondentes; homologação com uma conta de cliente **sem papel no aplicativo**, com recibos reais. Teste simulado não marca nada como operacional.

| Fase | Entrega | Pré-requisito Meta | Critério de saída |
|---|---|---|---|
| **0** | Enquadramento (chamado da seção 1) + base comum da seção 4 | Nenhum para construir | Conexão hospedada, capacidades e escopos funcionando com conta externa |
| **1** | WhatsApp completo + coexistência generalizada | Aprovado | Campanha criada, preparada e ativada pela API com recibos reais; pausa e descadastro respeitados |
| **2** | Caixa de entrada Messenger/Instagram + comentários e automações | Aprovado | Receber e responder DM e comentário pela API, com janela respeitada |
| **3** | Publicação orgânica + calendário; métricas assim que aprovadas | Insights em análise | Post agendado e publicado nas duas redes; métricas só depois da aprovação |
| **4** | Lead Ads + Pixel/Conversões + atribuição | Aprovado; eventos WhatsApp: pedir com demonstração | Lead entregue por webhook em menos de 1 min; evento deduplicado |
| **5** | Anúncios: primeiro leitura, depois gestão com tetos | Aprovado | Relatório batendo com o Gerenciador; edição de orçamento limitada pelo teto |
| **6** | Catálogo | Pedir `catalog_management` com demonstração | Item criado e alterado pela API em catálogo de cliente externo |
| **7** | Portal Desenvolvedores, preços, MCP com OAuth para assistentes de terceiros | Resposta da Meta sobre revenda | Cadastro self-service, teste e consumo visíveis; preço validado no piloto |

Ordem pensada para entregar valor cedo (WhatsApp é o que mais vende) e deixar por último o que ainda depende de aprovação da Meta.

**Publicação:** pela regra do titular, todas as fases ficam locais e vão à VPS uma única vez, depois da última. Ponto a decidir: a homologação real de cada fase com a Meta exige URL pública (webhooks, link de conexão e roteiro do revisor). Proposta: publicar cada fase em produção **desligada por padrão**, liberada só para a conta piloto. Sem essa exceção, as fases 1 a 6 só podem ser homologadas juntas, no fim.

## 6. MCP

- Estender o `/api/mcp` atual (hoje só QR) com ferramentas por família e o mesmo controle admin (chave geral, bloqueio por cliente, registro de chamadas).
- Uma ferramenta MCP para cada recurso REST estável, nunca antes do REST. Ferramentas de leitura primeiro.
- Ferramentas com efeito (enviar, publicar, ativar campanha, mudar orçamento) com prévia e confirmação; ferramentas de dinheiro e exclusão em massa ficam fora do primeiro conjunto.
- Autenticação: chave de API agora; OAuth na fase 7, para conectar o MCP a assistentes de terceiros sem colar chave.
- O MCP de anúncios **hospedado pela Meta** (`ads_mcp_management`) é outro produto: o nosso pode usá-lo por dentro, mas não o repassa.

## 7. Preço (proposta, sem valores)

- Assinatura por projeto/ativo conectado, com franquia de operações; excedente medido.
- Tarifa da Meta (mensagens WhatsApp, anúncios) cobrada **diretamente da Meta ao cliente** (`customer_meta`) até a linha de crédito própria ser aprovada; depois, a regra de 26/11 (saldo em reais separado de IA).
- Fixar valores só com custo medido no piloto (p50/p95 de uso, suporte, armazenamento de mídia).

## 8. Decisões pendentes do titular

1. Enviar agora o chamado de enquadramento/revenda à Meta (seção 3.D do inventário)?
2. Exceção à regra "publicar só no fim" para homologar fase a fase, desligado por padrão?
3. Primeiro cliente piloto (a Vision, que já usa coexistência, é candidata natural)?
4. Pedir `catalog_management` e `whatsapp_business_manage_events` assim que as demonstrações das fases 4 e 6 existirem?

## 9. Andamento

- **16/12, fase 0, entrega 1 (local, não publicada):** `GET /api/v1/meta/capabilities` (`src/lib/connectyhub-api/meta-capabilities.ts` e a rota), escopo `meta:read` (chaves com `whatsapp:read` também leem), documentado no OpenAPI e no guia da API oficial. Usa as permissões realmente concedidas que o painel já guarda em `organization_integrations` (`meta-ads`) e os vínculos de número da API oficial. O estado de revisão Meta de cada área está fixo no código, conforme o inventário de 07/12; atualizar `appReview` quando a Meta decidir. Branch `claude/docs-whatsapp-post-20261216`, commit `b84880f4`.
- Limite atual: os ativos de página/Instagram/anúncios são da empresa, não do projeto API. Hoje cada empresa tem um único cliente API, então serve; um vínculo por projeto (como o dos números) entra quando houver mais de um projeto por empresa.
- **16/12, fase 0, entrega 2 (local):** migration `0297_meta_api_operations.sql` (não aplicada) e `src/lib/connectyhub-api/meta-guard.ts`. Toda rota Meta nova chama `guardMetaOperation`: escopo, capacidade da área, conta pertencente à empresa, limite por minuto **compartilhado com a API oficial do WhatsApp** (mesmo projeto, mesmo `per_minute`), cota mensal só de escritas, idempotência obrigatória nas escritas e registro da operação; `finishMetaOperation` grava o resultado (`uncertain` nunca é repetido automaticamente). Área aprovada mas sem rota pública responde 501 `coming_soon`; área bloqueada na Meta ou no cliente responde 409 com motivo e próximo passo. Testes SQL em PGlite (`tests/meta-api-operations-sql.test.ts`) precisam de `--testTimeout=30000` nesta máquina.
- **16/12, fase 6 antecipada (local, commits `181b879e` e `83d7fddc`):** eventos de conversão do WhatsApp e catálogo Meta prontos para pedir `whatsapp_business_manage_events` e `catalog_management` juntas.
  - Migration `0298_meta_whatsapp_events_catalog.sql` (não aplicada).
  - Cliques de anúncio guardados pelo webhook oficial (30 dias).
  - Fila de conversões com `event_id` único: a Meta não remove duplicados. Um envio incerto nunca é repetido.
  - Catálogo via `items_batch`.
  - Rotas `/api/v1/meta/whatsapp/conversion-events` e `/api/v1/meta/catalogs/...`, escopos `meta:events:write` e `meta:catalog:write`.
  - Aba Chat Meta › Medição e catálogo; ferramentas `meta_*` no MCP. Agora o MCP aceita qualquer chave com ao menos uma ferramenta.
  - As duas áreas continuam fechadas em `/capabilities` até a aprovação.
  - Roteiro e textos da revisão: `docs/meta-revisao-eventos-catalogo-2026-12-16.md`.
- **16/12, fases 0 a 5 e 7 (commits `bfe4dbb9`, `6902f19d` e `37340d66`):** todas as áreas aprovadas têm rota, ferramenta MCP e documentação.
  - Fase 0: migration `0299_meta_api_control_events.sql`, `GET /connections`, links de conexão (`/onboarding-sessions`, página `/conectar/meta/{token}`, válidos por 7 dias) e eventos `meta.message.received`, `meta.comment.received`, `meta.lead.received`, `meta.publish.published` e `meta.publish.failed`, gerados por gatilhos e entregues pela fila de webhooks (Inngest `connectyhub-meta-api-webhooks`).
  - Fase 1: campanhas do WhatsApp (rascunho; início só com `cost_accepted` e `version`), listas de contatos, descadastros e saúde do número.
  - Fase 2: conversas do Messenger e do Instagram Direct, respostas, comentários (responder, ocultar e excluir).
  - Fase 3: publicações com calendário, aprovação, publicação imediata, arquivamento e envio de mídia (até 100 MB), com as travas de plano e cobrança do painel.
  - Fase 4: formulários e leads de Lead Ads, eventos do site pela API de Conversões (exige `consent: true`; e-mail e telefone vão com hash) e cliques em anúncios para WhatsApp.
  - Fase 5: relatório e campanhas de anúncios. Pausar sempre funciona; ativar e mudar o orçamento diário exigem o teto que a administração define por projeto. Só conta de anúncios em reais.
  - Fase 7: aba **Recursos Meta** em API oficial Meta (cliente e administrativo). O cliente vê o mapa de áreas, as operações, os links e cadastra o webhook Meta. O administrativo também desliga áreas por projeto, define o teto de anúncios e tem a chave geral, com registro em `maintenance_audit_logs`.
  - A API age em nome de quem criou a chave, enquanto essa pessoa for proprietária ou administradora da empresa. Chave criada pelo administrativo da plataforma não serve para a API Meta.
  - Ficam com o titular: preço por operação Meta e OAuth do MCP; métricas orgânicas esperam a Meta.
