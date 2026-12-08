# Manutenção Google e projeto GBP — 08/12/2026

## Correção publicada e conferida

Base: produção e0c9448cd493f173d2a65ec147fa84d085c77489. Worktree isolada `C:/Users/conne/.codex/worktrees/google-maintenance-20261208/ConnectyHub`, branch `codex/google-maintenance-20261208`.

O cartão passa a reconhecer o par Google guardado em YouTube e a mostrar a origem compartilhada, sem copiar/revelar credenciais. A seleção do par dedicado/compartilhado é centralizada e mantém a regra da conexão existente: um Client ID dedicado exige seu próprio Secret. Um Secret órfão não completa um par de outro projeto. A presença é recalculada no formulário após atualização das credenciais.

Developer Token passa a campo opcional legado. O botão de teste carrega `loadGoogleGuidedOAuthConfig`, o mesmo resolvedor do OAuth real, incluindo callback padrão. Sem refresh token técnico, o resultado informa configuração pronta e explicita que não consultou contas nem comprovou aprovação. Com token técnico, mantém a leitura remota OAuth/Ads, sem exigir o cabeçalho legado. Não altera contas, consentimentos, escopos, tokens de clientes ou dados de integração.

Validação: 24 testes em 6 arquivos passaram, incluindo configuração compartilhada/dedicada, par incompleto, credencial ausente/corrompida, ambiente, atualização da presença, leitura Ads sem Developer Token e bloqueio de não administrador. ESLint dos arquivos alterados, build webpack e TypeScript de produção aprovados.

## Projeto aprovado para Perfil da Empresa localizado

O número `87966178425`, indicado pelo suporte no caso `5-4392000041883`, corresponde ao projeto **Vision Business Group**, ID **thinking-window-512520-v0**. Acesso de leitura confirmado com a conta Connecty Hub. O painel exibe tráfego recente Ads, Search Console e Analytics; a lista completa (28 APIs ativadas) não inclui APIs Google Business Profile/My Business.

[Projeto no Google Cloud](https://console.cloud.google.com/home/dashboard?project=thinking-window-512520-v0).

A aprovação referida no e-mail não comprova que as APIs foram ativadas nem que existe conexão GBP operacional. Nenhuma configuração do projeto Vision foi modificada. Não substituir as credenciais Google atuais da ConnectyHub pelas da Vision: o projeto atual da ConnectyHub já serve Ads, Analytics, Search, Merchant, Tag Manager e YouTube.

O inventário OAuth tem três clientes Web: Vision Select — integração do painel (04/11/2026), Vision Comex — integração do painel (03/11/2026) e Vision Home — integração do painel (23/10/2026). Não há cliente específico ConnectyHub/GBP na lista. A visão geral informa app verificado, mas as três tabelas de escopos em Acesso a dados estão vazias; isso não comprova autorização de `business.manage`.

A consulta de cotas de My Business Business Information API redirecionou à biblioteca, onde a API apresenta **Ativar**. Portanto, a aprovação consta da resposta do suporte, mas a cota efetiva não pôde ser confirmada sem ativar a API. Nenhuma API ou credencial foi alterada.

## Como aproveitar a aprovação

O projeto Google atual da ConnectyHub é `gen-lang-client-0089240657`, número `989076448907`. O suporte associou o site connectyhub.com.br ao projeto aprovado `87966178425`, que na prática tem nome e clientes OAuth da Vision. Essa divergência deve ser esclarecida no caso existente `5-4392000041883`, pelo caminho General API Question indicado na resposta, antes de migrar credenciais ou abrir outra solicitação duplicada.

Se o Google confirmar o uso do projeto aprovado para ConnectyHub, o caminho técnico é habilitar as APIs GBP necessárias, conferir a cota, criar um cliente OAuth dedicado à conexão GBP da ConnectyHub, configurar consentimento/callback e `business.manage`, implementar credenciais e tokens isolados desse conector e testar leitura de contas/locais com um perfil próprio autorizado. A configuração Google atual atende vários serviços e não deve ser substituída pelo par da Vision. A base atual contém alias de `business.manage` e tipo de ativo `google_business_profile`, mas não foi encontrado conector operacional GBP: há implementação adicional antes de anunciar esse serviço como pronto.

Se a aprovação estiver associada ao projeto errado, pedir ao suporte orientação para reassociação ao projeto da ConnectyHub. A existência do e-mail não garante transferência automática.

Conforme a [documentação de pré-requisitos](https://developers.google.com/my-business/content/prereqs), cota zero indica acesso ainda não aprovado e 300 QPM indica projeto aprovado. A [configuração oficial](https://developers.google.com/my-business/content/basic-setup) exige ativação das APIs e autorização OAuth após a aprovação. Esses passos são distintos da verificação OAuth do app.

### Minuta para suporte (não enviada)

Referente ao caso 5-4392000041883: vocês informaram que o projeto 87966178425 já está aprovado para o site connectyhub.com.br. Localizamos esse número no projeto Vision Business Group (thinking-window-512520-v0), que atualmente atende os aplicativos Vision Home, Vision Select e Vision Comex. O projeto da ConnectyHub é gen-lang-client-0089240657 (989076448907). Podem confirmar qual projeto deve operar a integração GBP da ConnectyHub e orientar a correção da associação, se necessária? Desejamos preservar as integrações atuais e evitar solicitações duplicadas.

## Publicação

Release de código `5d33f9bb51142449df544fbe975154b8716e462d` publicada em 08/12/2026 no slot **a**, porta 3130. Base e retorno preservados no slot **b**: `e0c9448cd493f173d2a65ec147fa84d085c77489`. Branch enviada ao origin. Não houve migration ou alteração de configuração externa.

Antes da ativação, a candidata passou health/SHA, login, 21 assets, redirecionamento de três páginas protegidas, 401 no teste Google sem autenticação e GET Inngest assinado (71 funções). A mesma bateria passou no domínio HTTPS após `release.sh activate a`. Caddy validado; IndexNow aceito pelo fluxo normal da release.

Conferência autenticada em produção: cartão App ConnectyHub Google mostra **Pronta · 2/2**. Os campos ID/Secret mostram **Compartilhada do YouTube**. O botão de teste encerrou Online com **Configuração Google pronta para conexão. Confira a autorização e o acesso às contas na Central Google.** Os detalhes explicam que, sem token técnico, o teste não consulta contas nem comprova aprovação de permissões.

Central Google após a publicação, às **19:16:02 BRT**: leitura de Ads (conta anunciante ativa/acessível), Analytics (129 visualizações em 30 dias), Search Console (acesso e sitemap sem erros) confirmada. Merchant e Tag Manager continuaram mostrando suas contas e preparação existentes. Isso confirma o funcionamento das conexões atuais; não representa nova autorização de cliente, homologação de GBP ou aprovação dos demais provedores.
