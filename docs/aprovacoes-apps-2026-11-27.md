# Aprovações de aplicativos — 27/11/2026

Consulta somente leitura nos portais autenticados, a pedido de Magno. Nenhuma solicitação enviada, configuração alterada, publicação ou anúncio criado. Esta consulta verifica aprovação e nível de acesso; não homologa os fluxos de produção da ConnectyHub.

## Meta

App ConnectyHub Connect `1002348522666389`: Published, zero Required actions.

- A nova solicitação está em **Not submitted**, com `read_insights` e `instagram_manage_insights`. Não está na fila de análise. O documento `ConnectyHub-manutencao/docs/meta-revisao-insights-2026-11-24.md` identifica o rascunho como `1123065153928058` e contém descrições e roteiro; o identificador não foi reconferido na tela de detalhes nesta consulta.
- A submissão anterior, listada como enviada em 21/11/2026 às 15:17 BRT, está **Submission approved**: cinco pedidos aprovados (`pages_read_user_content`, `pages_manage_posts`, `pages_manage_engagement`, `instagram_manage_comments`, `instagram_content_publish`) e 15 acessos renovados, inclusive Ads, mensagens e WhatsApp.
- Próximo passo: concluir a demonstração/requisitos do rascunho de Insights e efetuar sua submissão. Esta consulta não abriu nem alterou os campos do rascunho, portanto não enumera todas as etapas ainda incompletas.

Fonte: https://developers.facebook.com/apps/1002348522666389/app-review/?business_id=293619797157346

## TikTok

App `7702129647836678196`: **Production / In review**. O portal avisa sobre demora por alto volume de pedidos. A descrição da revisão identifica o reenvio de 16/11 e a lista de anexos inclui `connectyhub-tiktok-URL-completa-20261116.mp4`, além dos dois vídeos anteriores. Produtos Login Kit e Content Posting API; escopos `user.info.basic`, `video.publish`, `video.upload`.

Ainda sem aprovação de produção. Aguardar decisão; não foi feito recall, reenvio ou novo teste.

Fonte: https://developers.tiktok.com/app/7702129647836678196/pending

## Google / YouTube / Analytics / Ads

Projeto `gen-lang-client-0089240657`, conta ConnectyHub:

- Central de verificação: **marca verificada e acesso aos dados verificado**.
- Acesso a dados: `youtube.readonly`, `youtube.upload`, `analytics.readonly` e `adwords` com o indicador individual **Este escopo foi verificado**.
- `webmasters.readonly` está listado entre os escopos não confidenciais, para leitura do Search Console dos sites verificados.
- Público-alvo: **Em produção / Externo**. A própria tela esclarece que o contador de usuários não verificados não se aplica quando são solicitados apenas escopos sensíveis/restritos aprovados.
- Google Ads API: **Ativado**, acesso atual **Exploração**, 2.880 operações/dia em contas de produção e 15.000 em contas de teste; o portal informa suporte à maioria dos recursos, inclusive campanhas e relatórios. O formulário de upgrade para Básico continua oferecendo **Inscrever-se para receber acesso**; não mostra solicitação em andamento.
- A pendência de revisão OAuth de Analytics/Ads registrada em 23–24/11 está superada. A data exata da decisão não foi obtida; e-mails não foram consultados.
- Nível Básico é uma ampliação de capacidade, não condição para qualquer uso de produção: o nível atual já permite produção dentro de seus limites. Nenhum pedido de upgrade foi enviado.
- Acesso a dados e quotas não comprovam criação de campanhas, vinculação de contas, medição de conversões ou sincronização de cada empresa. Esses percursos não foram retestados nesta consulta. Analytics/Search Console atendem leitura e análise do tráfego, não uma aprovação universal de todos os produtos Google.

Fontes:

- https://console.cloud.google.com/auth/verification?project=gen-lang-client-0089240657
- https://console.cloud.google.com/auth/scopes?project=gen-lang-client-0089240657
- https://console.cloud.google.com/auth/audience?project=gen-lang-client-0089240657
- https://console.cloud.google.com/google/ads-apis/overview?project=gen-lang-client-0089240657

## Divergência documental relevante

O checkout principal contém referências antigas a `GOOGLE_ADS_DEVELOPER_TOKEN`. O estado operacional de `ConnectyHub-manutencao`, em 20/11, registra a retirada dessa exigência e correções posteriores da conexão Google. Não usar o checkout principal antigo para concluir que essa exigência ainda bloqueia produção; a release atual não foi auditada nesta consulta.
