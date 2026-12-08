# API oficial e autenticação — implementação e publicação de 07/12/2026

Implementação no checkout `meta-visual-editor-20261207`, branch `codex/meta-visual-editor-20261207`. **Publicada na VPS, migration 0254 aplicada; nenhum OTP ou modelo enviado à Meta nesta rodada.** Technology Partner e treinamento continuam adiados. Esta entrega usa as conexões e os serviços oficiais existentes; não concede novas permissões da Meta.

## Produto implementado

- Painel do cliente `/dashboard/api-oficial`: habilitar projeto, autorizar números da própria empresa, gerar chave com escopos oficiais (leitura ou integração completa), mostrar segredo uma única vez, revogar e cadastrar webhook HTTPS.
- Administrativo `/admin/api-oficial`: selecionar empresa/projeto, liberar/pausar API, controlar cota mensal e operações por minuto, números, chaves, webhooks e atividade.
- Menu API oficial Meta nos dois painéis, padrão azul, disposição responsiva. Categoria Autenticação no editor compartilhado de modelos, com prazo de validade e aviso de segurança. Prévia com código ilustrativo e botão Copiar código.
- Documentação pública `/docs/api#oficial`, com guia e OpenAPI 3.1 para download em `/docs/api/oficial/guide.md` e `/docs/api/oficial/openapi.json`.

## Contrato entregue

Base `/api/v1/whatsapp`. GET connections, templates, usage e messages/{id}; POST templates, media, messages e authentication/messages. O contrato fonte está em `src/lib/connectyhub-api/official-documentation.ts`.

Reutiliza clientes, chaves, acesso ao produto `connectyhub_api`, histórico de webhooks e serviços Meta existentes. Escopos `whatsapp:*` explícitos por operação; chaves QR antigas não ganham acesso oficial. Os ativos precisam de autorização explícita por projeto, além de pertencerem à empresa autenticada. IDs de organização fornecidos pelo chamador não definem o acesso.

Envios comuns usam as validações existentes de consentimento, opt-out, janela de conversa, pagamento, saldo quando aplicável e vínculo das mídias. Texto, mídia, listas, botões e modelos seguem o adaptador já existente. Não há fallback para a API QR.

Autenticação usa modelo Meta AUTHENTICATION/COPY_CODE aprovado. O cliente gera e valida o OTP; a API apenas entrega. Validade futura até 90 minutos, código alfanumérico de 4–15 caracteres e limite de cinco solicitações por destinatário/projeto em dez minutos. O código não é persistido na operação, no histórico ou nos recibos; fingerprints usam HMAC. Expiração e autorização são revalidadas antes do transporte. Autenticação não aparece como modelo disponível para campanhas em massa.

POST exige Idempotency-Key. Migration 0254 serializa as reservas por projeto, aplica cotas e deduplica operações; reutilizar a chave com outro corpo é conflito. Respostas incertas não são reenviadas automaticamente. Quota mensal é por solicitações de envio novas, incluindo falhas, mês UTC; não equivale ao faturamento da Meta. Leituras e upload/criação de modelos não consomem a cota de mensagens, mas operações POST entram no limite por minuto.

## Webhooks e persistência

Migration 0254 cria projetos, autorizações e operações com RLS e acesso apenas pelo servidor. Triggers enfileiram recibos mínimos de saída e eventos de entrada para projetos autorizados, na mesma transação da mensagem. Recibos nunca incluem OTP. Evento recebido inclui remetente, tipo e texto, destinado apenas ao projeto autorizado.

Worker Inngest por minuto, até seis tentativas, assinatura HMAC v1 e transporte HTTPS com resolução pública e IP fixado por tentativa. Revalida empresa, projeto, chave, número e autorização antes de entregar. Histórico reaproveita os webhooks existentes; entregar fora de ordem é possível, consumidor deve deduplicar event_id e preservar estados finais.

## Verificações locais

- 80 testes em 12 arquivos: políticas e transporte de autenticação, ausência de OTP persistido, isolamento/revogação, replay, cotas, concorrência, permissões SQL, recibos e eventos de entrada; regressões selecionadas dos serviços Meta existentes.
- SQL executado em PGlite com estrutura mínima compatível. Provider e conexões simulados: esses testes não comprovam entrega real da Meta.
- TypeScript e ESLint dos arquivos novos e serviços/editores alterados, sem erros. Build completo Next/webpack passou, com 150 páginas geradas. A configuração existente foi carregada em memória para o sitemap, sem copiar credenciais para o checkout. Turbopack deste checkout com node_modules externo não resolveu a raiz; webpack foi o caminho validado.
- CUA em desktop e larguras 390/320: painel do usuário/admin, chave fictícia, limite/pausa, editor de autenticação e prévia móvel, sem overflow horizontal. Prévia com componentes reais e shell/dados simulados.
- Guia e OpenAPI locais retornaram HTTP 200; OpenAPI contém sete caminhos e oito operações.

## Prévia, publicação e homologação restante

`node scripts/preview-official-api/server.cjs` serve `http://127.0.0.1:8792`, com identificação permanente de dados fictícios. Nenhuma chamada do preview acessa produção.

Publicação autorizada e concluída: release `bfb75abaae94849bfae3d71480a3d6894fd3e02b` em b/3131; fallback `b7799a29cbb8527526d97d7fdbd42816ce3741f7` saudável em a/3130. Migration 0254 passou por ensaio transacional e foi aplicada/registrada atomicamente. RLS/privilégios/trigger conferidos, PostgREST recarregado. Build VPS gerou 150 páginas. Candidata e domínio público passaram pelos smokes da API/documentação, controle de acesso e vinte assets. Inngest assinado apresentou 68 funções; PUT confirmou Successfully registered/modified=true. IndexNow aceito.

CUA em produção: painel do Ivan carregou projeto e configuração inicial; menu oficial presente. Tentativa de acessar admin com a mesma sessão retornou ao painel do cliente, conforme o papel. Documentação pública da aba oficial e links de download conferidos. Os controles autenticados de administrador permanecem com validação local, sem sessão administrativa usada nesta conferência.

Para homologação de negócio: configurar projeto e autorizar número de teste elegível, criar/aprovar modelo AUTHENTICATION e enviar OTP solicitado pelo titular. Testar recebimento e assinatura num webhook de teste e revogação real; verificar custos/conta Meta do cliente. Nenhuma dessas operações de negócio foi executada como parte do deploy; publicação não comprova entrega real de OTP.

Não inclui servidor MCP, endpoint Verify, geração/validação de OTP, plano de preços novo, autorização comercial de revenda/linha de crédito nem todos os recursos futuros do contrato proposto. Os planos existentes continuam separados; a API oficial usa o controle de acesso `connectyhub_api` atual e a cobrança oficial por modo existente. Homologar antes de oferecer como operacional.

Referência Meta de criação dos componentes de autenticação: [message templates](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/upsert_message_templates/). O sistema continua sujeito a aprovação do modelo, elegibilidade do número e permissões efetivas da conexão.
