# Manutenção Google e projeto GBP — 08/12/2026

## Correção preparada

Base: produção e0c9448cd493f173d2a65ec147fa84d085c77489. Worktree isolada `C:/Users/conne/.codex/worktrees/google-maintenance-20261208/ConnectyHub`, branch `codex/google-maintenance-20261208`.

O cartão passa a reconhecer o par Google guardado em YouTube e a mostrar a origem compartilhada, sem copiar/revelar credenciais. A seleção do par dedicado/compartilhado é centralizada e mantém a regra da conexão existente: um Client ID dedicado exige seu próprio Secret. Um Secret órfão não completa um par de outro projeto. A presença é recalculada no formulário após atualização das credenciais.

Developer Token passa a campo opcional legado. O botão de teste carrega `loadGoogleGuidedOAuthConfig`, o mesmo resolvedor do OAuth real, incluindo callback padrão. Sem refresh token técnico, o resultado informa configuração pronta e explicita que não consultou contas nem comprovou aprovação. Com token técnico, mantém a leitura remota OAuth/Ads, sem exigir o cabeçalho legado. Não altera contas, consentimentos, escopos, tokens de clientes ou dados de integração.

Validação local inicial: 24 testes em 6 arquivos passaram, incluindo configuração compartilhada/dedicada, par incompleto, credencial ausente/corrompida, ambiente, atualização da presença, leitura Ads sem Developer Token e bloqueio de não administrador. ESLint dos arquivos alterados aprovado. Build/publicação e conferência visual constarão no fechamento abaixo.

## Projeto aprovado para Perfil da Empresa localizado

O número `87966178425`, indicado pelo suporte no caso `5-4392000041883`, corresponde ao projeto **Vision Business Group**, ID **thinking-window-512520-v0**. Acesso de leitura confirmado com a conta Connecty Hub. O painel exibe tráfego recente Ads, Search Console e Analytics; a lista completa (28 APIs ativadas) não inclui APIs Google Business Profile/My Business.

[Projeto no Google Cloud](https://console.cloud.google.com/home/dashboard?project=thinking-window-512520-v0).

A aprovação referida no e-mail não comprova que as APIs foram ativadas nem que existe conexão GBP operacional. Nenhuma configuração do projeto Vision foi modificada. Não substituir as credenciais Google atuais da ConnectyHub pelas da Vision: o projeto atual da ConnectyHub já serve Ads, Analytics, Search, Merchant, Tag Manager e YouTube.

Pendentes de concluir nesta rodada: inventário OAuth do projeto localizado, caminho recomendado para uso isolado/transferência e confirmação da publicação da correção.
