# Manutenção Google e projeto GBP — 08/12/2026

## Correção publicada e conferida

Base: produção e0c9448cd493f173d2a65ec147fa84d085c77489. Worktree isolada `C:/Users/conne/.codex/worktrees/google-maintenance-20261208/ConnectyHub`, branch `codex/google-maintenance-20261208`.

O cartão passa a reconhecer o par Google guardado em YouTube e a mostrar a origem compartilhada, sem copiar/revelar credenciais. A seleção do par dedicado/compartilhado é centralizada e mantém a regra da conexão existente: um Client ID dedicado exige seu próprio Secret. Um Secret órfão não completa um par de outro projeto. A presença é recalculada no formulário após atualização das credenciais.

Developer Token passa a campo opcional legado. O botão de teste carrega `loadGoogleGuidedOAuthConfig`, o mesmo resolvedor do OAuth real, incluindo callback padrão. Sem refresh token técnico, o resultado informa configuração pronta e explicita que não consultou contas nem comprovou aprovação. Com token técnico, mantém a leitura remota OAuth/Ads, sem exigir o cabeçalho legado. Não altera contas, consentimentos, escopos, tokens de clientes ou dados de integração.

Validação: 24 testes em 6 arquivos passaram, incluindo configuração compartilhada/dedicada, par incompleto, credencial ausente/corrompida, ambiente, atualização da presença, leitura Ads sem Developer Token e bloqueio de não administrador. ESLint dos arquivos alterados, build webpack e TypeScript de produção aprovados.

## Perfil da Empresa — somente o projeto ConnectyHub

O projeto próprio da ConnectyHub é **gen-lang-client-0089240657**, número **989076448907**. A verificação das credenciais em produção confirmou que esse é o projeto do par OAuth em uso.

A resposta do suporte no caso `5-4392000041883` apontou um projeto externo. Essa resposta não comprova aprovação GBP do projeto próprio. A recomendação anterior de reaproveitar o projeto externo foi retirada após o esclarecimento do titular: aqui se administra somente ConnectyHub; consumidores API têm suas plataformas independentes.

Não usar credenciais ou aprovações de outro projeto. Próximo passo: solicitar no caso existente a correção da associação e análise do projeto **989076448907**. Nenhuma mensagem enviada e nenhuma alteração feita no projeto externo.

[Projeto ConnectyHub no Google Cloud](https://console.cloud.google.com/home/dashboard?project=gen-lang-client-0089240657). A aprovação GBP desse projeto continua não confirmada. Ativação de APIs, consentimento OAuth e funcionamento da conexão são etapas separadas, conforme [pré-requisitos oficiais](https://developers.google.com/my-business/content/prereqs).

A revisão de isolamento e remoções verificadas está em [ConnectyHub e consumidores API](connectyhub-isolamento-api-2026-12-08.md).

## Minuta corrigida para suporte (não enviada)

Referente ao caso 5-4392000041883: o projeto da ConnectyHub é gen-lang-client-0089240657, número 989076448907, associado a https://www.connectyhub.com.br/. A resposta anterior indicou um projeto que não pertence ao escopo da plataforma ConnectyHub. Solicitamos corrigir essa associação e informar o estado do acesso GBP do projeto 989076448907 e os passos necessários para sua análise. Não desejamos reutilizar o projeto de outra empresa nem abrir solicitações duplicadas.

## Publicação

Release de código `5d33f9bb51142449df544fbe975154b8716e462d` publicada em 08/12/2026 no slot **a**, porta 3130. Base e retorno preservados no slot **b**: `e0c9448cd493f173d2a65ec147fa84d085c77489`. Branch enviada ao origin. Não houve migration ou alteração de configuração externa.

Antes da ativação, a candidata passou health/SHA, login, 21 assets, redirecionamento de três páginas protegidas, 401 no teste Google sem autenticação e GET Inngest assinado (71 funções). A mesma bateria passou no domínio HTTPS após `release.sh activate a`. Caddy validado; IndexNow aceito pelo fluxo normal da release.

Conferência autenticada em produção: cartão App ConnectyHub Google mostra **Pronta · 2/2**. Os campos ID/Secret mostram **Compartilhada do YouTube**. O botão de teste encerrou Online com **Configuração Google pronta para conexão. Confira a autorização e o acesso às contas na Central Google.** Os detalhes explicam que, sem token técnico, o teste não consulta contas nem comprova aprovação de permissões.

Central Google após a publicação, às **19:16:02 BRT**: leitura de Ads (conta anunciante ativa/acessível), Analytics (129 visualizações em 30 dias), Search Console (acesso e sitemap sem erros) confirmada. Merchant e Tag Manager continuaram mostrando suas contas e preparação existentes. Isso confirma o funcionamento das conexões atuais; não representa nova autorização de cliente, homologação de GBP ou aprovação dos demais provedores.
