# LinkedIn Standard — envio confirmado em 11/12/2026

## Resultado externo

Formulário Community Management API Standard Tier submetido no Qualtrics oficial em 11/12/2026, aproximadamente 14:06 BRT. Tela final: **Thank you for submitting the Community Management API standard tier access form**, progresso 100%. App **265201065 / ConnectyHub Connect**. Não é aprovação Standard: aguarda verificação empresarial e análise do LinkedIn.

A confirmação informa envio de verificação por **Microsoft Vetting Services** ao e-mail empresarial e possível solicitação de documentação. A busca na caixa de encaminhamento não identificou nova verificação Microsoft nesta conferência. Resposta e aprovação continuam pendentes; não há automação de monitoramento criada.

## Demonstração e teste real

Gravação original indicada pelo titular: `C:/Users/conne/Videos/Gravações de Tela/Gravação de Tela 2026-12-11 134441.mp4`, 336,6 s, 1080x1020. Conferidos quadros do fluxo e trecho inicial de login; senha permaneceu mascarada. Cópia enviada preserva sequência e duração, sem áudio, H.264, 6.444.770 bytes, SHA256 `e1a0f7e3c86816e3c4ade4a9ea88b678c01763a4288adf20cefe0246033986ad`. Fonte original preservada. Link R2 não listado e estável, validado HTTP 200/video/mp4, informado no formulário; não contém credenciais de acesso à plataforma.

A demonstração mostra renovação OAuth, seleção da página ConnectyHub, upload de vídeo de seis segundos, legenda, revisão, aprovação explícita, acompanhamento da fila e publicação real. Página `urn:li:organization:145550136`. Segundo post: [Demonstração LinkedIn Standard](https://www.linkedin.com/feed/update/urn%3Ali%3AugcPost%3A7537195253171236864/), confirmado no painel e no LinkedIn. Primeiro piloto: `urn:li:ugcPost:7537184940719755264`.

Escopos consentidos: `rw_organization_admin`, `w_organization_social`, `r_organization_social`. Formulário solicita Page Management e Page Analytics. Não declara perfis pessoais, employee advocacy ou parceria oficial com outras plataformas. B2B até 50% e responsável de privacidade Eliane Pereira Dias confirmados pelo titular; dados legais conferidos no PDF empresarial.

## Correções e acesso de avaliação

Produção **4f65d129fad2993ce28ab1408648d71de6d0e6cc**, slot a/3130, publicada em 11/12 aproximadamente 14:04 BRT. Retorno preservado b/3131, **22d950ba4cb0d03ebf5305fbfac1b399ef08b3aa**. Base anterior concorrente 428ab548 incorporada, sem publicar a árvore principal suja. Sem migration.

- Correção da consulta LinkedIn: preserva delimitadores REST.li `List(...)` e codifica somente URNs. Consulta direta correta recebeu HTTP 200 com `elements: []`. Interface em produção mostra que a rede ainda não retornou estatísticas. Não há comprovação de métricas numéricas para os posts novos, nem promessa de retenção/demografia por conteúdo. Esse limite foi informado no formulário.
- Conta temporária `linkedin-review@connectyhub.com.br`, usuário `3ed658e5-247e-4e9a-a259-f166d4ca8c55`, somente organização isolada `7a3a6e91-61d2-4686-8981-8130fd6daab2`, sem admin global e sem dados de clientes. Grant confiável em Auth app_metadata expira em `2027-01-10T23:59:59Z`.
- Senha aleatória guardada criptografada no cofre, campos `LINKEDIN_REVIEW_LOGIN_EMAIL` / `LINKEDIN_REVIEW_LOGIN_PASSWORD`. Credenciais compartilhadas somente com o formulário oficial após autorização específica do titular. Nenhuma senha foi gravada neste relatório ou no Git.
- Rotas/métodos limitados à avaliação social LinkedIn; ações de outras redes e análise paga bloqueadas. Layout evita exigir CPF/telefone fictícios. Uma unidade de crédito interno de homologação, sem cobrança externa. Nenhum token social de produção copiado; avaliador recebe instruções para autorizar sua própria página via OAuth. Conta de avaliação não estava previamente conectada ao LinkedIn.
- Allowlists OAuth/Insights incluem somente operação interna e empresa de avaliação; liberação global a clientes continua desligada até aprovação. X permanece exclusivo do administrativo.

## Verificações

57 testes em 11 arquivos, ESLint e TypeScript passaram antes da publicação. Build de produção passou. Smoke antes/depois da ativação: SHA correto, login 200, 26 assets, rotas protegidas redirecionando, APIs sem sessão 401 e Inngest autenticado com 71 funções.

Login real da conta de revisão testado por HTTP contra candidata e produção: página de publicações e overview 200; admin, conta, cobrança, rotas não permitidas, análise paga, múltiplas redes e shell admin bloqueados 403; tentativa de outra organização bloqueada 400. A senha e os tokens não constam dos recibos dos testes. Não foi realizada publicação autenticada como revisor; a publicação real foi feita pela operação interna, conforme vídeo e declaração do formulário.

## Outras aprovações no mesmo atendimento

- **Threads:** assistente oficial de IA da Meta informou que a revisão ativa impede uma nova submissão simultânea. É orientação do assistente, não parecer humano de suporte. Preservada revisão `read_insights` e `instagram_manage_insights`; Threads ainda NÃO submetido. Core tests Completed. Próximo passo depende de terminar a revisão existente para incluir Threads; nenhum pedido foi retirado.
- **Google GBP:** correção enviada, protocolo `3-3927000041827`. Resposta oficial de 11/12 às 13:33 manteve associação ao projeto Vision `87966178425` e ofereceu transferência da allowlist, desativando a allowlist antiga. Solicita IDs/números antigo e novo e e-mails administradores. **Transferência não autorizada nem executada**, pois o projeto Vision atende operação separada. Não confundir desativação da allowlist GBP com exclusão do projeto ou de todas as APIs. Pendente esclarecer a associação e o impacto antes de autorizar alteração no projeto Vision. Projeto ConnectyHub correto: `gen-lang-client-0089240657` / `989076448907`.
