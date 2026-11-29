# Facebook, Instagram e TikTok — preparação das métricas, 29/11/2026

## Escopo e estado da entrega

Pedido: conferir o que falta para liberar métricas nos painéis admin e cliente, preparar o necessário e encaminhar autorizações ao proprietário. Nenhuma publicação social, campanha, mudança OAuth, seleção de ativos de cliente, nova submissão ou retirada de revisão foi executada. Piloto de duas empresas/250 MiB preservado. Produção permanece em `614d39f4` (slot b); o ajuste de tempo assistido do Facebook descrito abaixo está na candidata **d31c464c8fff8b95c6254e2e56f72cf17e56d414**, preparada e saudável no slot a/3130, **não ativada no domínio público**.

## Evidência externa atual

| Rede | Verificação atual | Pendência |
|---|---|---|
| Meta/Facebook | App ConnectyHub Connect `1002348522666389` publicado; revisão de 21/11 aprovada para publicação/comentários. A nova submissão `1123065153928058` mostra `read_insights` em **Not submitted**. | Concluir revisão de uso, renovação de acessos existentes, tratamento de dados e instruções ao revisor; autorização do proprietário para envio; aprovação Meta para clientes sem papel no app. |
| Meta/Instagram | A mesma submissão mostra `instagram_manage_insights` em **Not submitted**. Nos dois formulários já existem descrição, link de screencast e chamada de teste **Completed**. | Mesma revisão Meta. A existência do screencast não comprova que esteja atualizado; conteúdo integral dos vídeos não foi revalidado nesta rodada. |
| TikTok | App `7702129647836678196`, Production **In review**. Produtos Login Kit e Content Posting API; escopos `user.info.basic`, `video.publish`, `video.upload`. | Display API / `video.list` **não fazem parte da revisão atual**. Preparar inclusão após conclusão da análise, ou somente retirar/reabrir a análise por decisão explícita do proprietário. Aprovação de publicação sozinha não libera métricas. |

Meta: botão final de envio desabilitado; Allowed usage incompleto, Data handling e Reviewer instructions precisam de revisão. Abri e cancelei os formulários sem salvar mudanças. Não aceitei novos termos. TikTok: Recall não acionado; configurações preservadas.

## Contas verificadas e leitura real

- **ConnectyHub Interno:** Página e Instagram selecionados; grant inclui `read_insights`, `instagram_manage_insights`, `pages_manage_engagement`. TikTok não conectado nesta operação.
- **Buffalo Mass:** Página selecionada, Instagram não selecionado. Grant Meta atual: `ads_management`, `ads_read`, `business_management`, `pages_read_engagement`, `pages_show_list`; faltam insights. TikTok conectado com `user.info.basic` e `video.publish`, sem `video.list`. Não alterei a conta nem os ativos.
- `TIKTOK_INSIGHTS_OAUTH_ENABLED` continua desligada. A aprovação do produto/escopo no app e a autorização da conta são duas condições distintas.

Consultas somente leitura pelo servidor, tokens apenas em memória, propriedade do conteúdo conferida:

| Conteúdo da operação interna | Resultado real |
|---|---|
| Instagram `18385871131236882` | 116 visualizações, alcance 65, 11 interações, 2 compartilhamentos, 0 salvamentos, 2.034,557 s assistidos e média 22,357 s. As sete consultas responderam HTTP 200. |
| Facebook post `293615710491088_122268062246259000`, vídeo `1618623602924595` | Endpoint `video_insights`: 2.003,968 s assistidos, média 8,527 s. Alcance `post_impressions_unique` retornou lista vazia: permanece desconhecido, não zero. |
| Buffalo Mass | Leitura da publicação da Página respondeu HTTP 200, mas o primeiro item é foto e não há grant de insights; tempo de vídeo permanece null. |

A Meta também retornou seguidores/curva de retenção no diagnóstico do Reel. Esses relatórios adicionais **não foram integrados nesta alteração**; o gráfico de evolução existente é histórico de coletas, não curva de retenção do Facebook. Não prometer cópia integral do Business Suite.

Evidência sanitizada local: `tmp/meta-readiness-results-20261129.jsonl`. O probe inclui só IDs, estado, escopos e métricas; não armazena tokens nem legendas privadas. A função nova, transpilada do código-fonte, foi executada contra a API real no servidor e retornou os tempos acima.

## Código preparado para ambos os painéis

`src/lib/meta/video-watch-metrics.ts`, chamado pelo leitor compartilhado de insights:

- Resolve o vídeo a partir do anexo do post; também aceita ID de vídeo retornado pela publicação.
- Confirma separadamente a Página do post e do vídeo. Rejeita outra empresa, foto e múltiplos anexos sem representar só o primeiro vídeo.
- Requer os grants de leitura apropriados, usa apenas GET, consulta período lifetime e converte milissegundos em segundos.
- Busca tempo total/médio de Reel; usa métricas de vídeo convencional quando as primeiras não estão disponíveis. Uma falha não apaga os contadores básicos ou a outra métrica. Zero informado permanece zero; ausente permanece null.
- Ambos os painéis já renderizam esses campos no mesmo componente de detalhes. Sem migration, alteração de OAuth ou flags. Cache existente pode conservar resultado anterior por até uma hora após eventual ativação.

TikTok já possui listagem, consulta em lotes de até 20 IDs, conferência pelo endpoint da titularidade dos vídeos, totais comparáveis e aba individual. Testes confirmam bloqueio sem `video.list`, ausência de números inventados e rejeição de IDs adicionais retornados pela API. **Ainda não existe homologação real de métricas TikTok**, pois falta o grant.

## Material de revisão preparado — sem envio

Os textos abaixo substituem a descrição antiga limitada à tabela, após autorização para editar o rascunho externo.

### Meta — read_insights

ConnectyHub lets a business owner inspect the performance of content published by their own selected Facebook Page. After Facebook Login for Business and Page selection, the owner opens Redes sociais > Publicações and selects an existing publication. The application shows available lifetime views and engagement, and uses read_insights to retrieve Page post insights and video watch-time metrics for an owned video. It resolves the video's attachment and verifies Page ownership before querying video_insights. A unified publication contains separate Facebook, Instagram, TikTok and YouTube destinations only when they have been associated with the same content. The overview sums available comparable counters and labels partial coverage; reach, averages and platform-specific interactions remain separate. Results are restricted to authorized members of the owning organization. The same shared functionality serves customer and internal administration panels. Missing or unsupported metrics are shown as unavailable. This permission is used for reading performance, not for publishing content.

### Meta — instagram_manage_insights

ConnectyHub lets the owner inspect insights for media belonging to their connected Instagram professional account. After Facebook Login for Business and account selection, the owner opens Redes sociais > Publicações and selects existing media. The application verifies media ownership before requesting views, reach, total interactions, shares, saved counts and, for supported Reels, total and average watch time. The publication detail shows an overview of available comparable counters and individual network tabs. Unsupported data is not replaced with zero, and unique reach is not summed across networks. Only authorized members of the owning organization can view these results. The customer and internal administration panels use the same authorized reading flow. The application does not use this permission to inspect unrelated businesses or publish content.

### TikTok — Display API / video.list

ConnectyHub requests video.list to let an authorized TikTok account owner list their own public videos and inspect their performance inside Redes sociais > Publicações. The application uses /v2/video/list/ and /v2/video/query/ to obtain video metadata and available view_count, like_count, comment_count and share_count. A publication can contain associated destinations on multiple networks; owners can inspect an overview and select the TikTok tab for its individual counters. Reads are scoped to the currently authorized account and organization. Without video.list, the application makes no video-list or video-query request and explains that additional authorization is required. This read permission is independent of our Content Posting API integration; no video is published to demonstrate analytics.

### Roteiro de conferência do revisor

1. Usar conta de teste controlada pelo proprietário, com somente conteúdos seguros; não compartilhar acesso de administrador de produção ou credenciais reais de clientes.
2. Mostrar URL completa da ConnectyHub e o login normal; demonstrar conexão/consentimento somente após autorização do titular. Gravar tokens/senhas fora da tela.
3. Selecionar os ativos próprios já autorizados; abrir Publicações e um conteúdo existente, sem publicar novo conteúdo.
4. Mostrar linha agrupada, visão geral, indicação de total parcial e abas individuais.
5. Facebook: mostrar visualizações e tempo assistido do vídeo pertencente à Página. Instagram: alcance/interações/salvamentos e tempo assistido quando retornados.
6. TikTok: realizar demonstração com escopo aprovado/conta de teste habilitada. Não apresentar números sintéticos como resposta real da rede. A gravação de publicação que já está em análise não comprova `video.list`.
7. Conferir instruções de acesso e tratamento de dados com o proprietário antes de transmitir o pacote à rede. As gravações Meta existentes precisam ser revisadas contra este fluxo atual antes de envio.

### Ordem de liberação

1. Autorizar e ativar o pequeno ajuste de leitura Facebook; validar a tela autenticada após atualização natural do cache. Sem migration e preservando o piloto.
2. Concluir/verificar o pacote Meta e obter autorização para sua submissão. A revisão poderá reavaliar também permissões existentes, conforme o formulário Meta.
3. Após aprovação Meta, autorizar reconexão de cada cliente com os escopos necessários e selecionar Instagram da empresa. Não copiar a conta interna para a Buffalo Mass.
4. Preservar a análise TikTok atual. Após conclusão, solicitar Display API / video.list em nova revisão, com autorização do proprietário. Somente depois habilitar o pedido OAuth adicional e solicitar consentimento da conta.
5. Homologar leitura real TikTok nos dois contextos de organização. A API Display consultada fornece contadores de vídeo; não prometer tempo assistido, retenção ou demografia iguais ao TikTok Studio.

## Validação

- 174 testes aprovados / 38 arquivos; 2 testes opt-in de binários grandes não executados (1 arquivo). TypeScript e ESLint direcionado aprovados.
- Build local compilou e passou TypeScript, mas parou na coleta do sitemap por falta da configuração Supabase de serviço neste checkout. Não foram copiadas credenciais de produção para o computador. **Build VPS aprovado**, com TypeScript e 139 páginas, usando o ambiente servidor já configurado.
- Candidata d31c464c preparada no slot a/3130: health ok/SHA exato, duas páginas protegidas com 307, seis APIs sem sessão com 401, vinte assets com 200 e Inngest autenticado com 64 funções. Flags conferidas: duas empresas no piloto, upload retomável ligado; Facebook convencional, sincronização de insights e pedidos OAuth adicionais desligados. Evidência local `tmp/meta-tiktok-smoke-d31c464c.json`; log servidor em `/opt/connectyhub/app/releases/d31c464c8fff8b95c6254e2e56f72cf17e56d414/build.log`. Health público reconferido: continua 614d39f4, slot b. A preparação substituiu apenas o container inativo; releases e imagens anteriores permanecem disponíveis.
- Interface local com APIs sintéticas, admin e cliente: linha única com 4 redes, 650 visualizações e 20 curtidas + comentários; Facebook mostra 0,6 h e 8,5 s; TikTok com grant mostra 50 visualizações. Sem grant no modal: total parcial 600 / 3 de 4 redes, TikTok sem números e aviso de autorização. Essa fixture testa apresentação; não é aprovação ou leitura real do TikTok.
- Cliente e admin em viewport de 390 px: overflow horizontal zero; cinco abas acessíveis. Console da fixture sem erros. A leitura real da API foi testada separadamente; a candidata ainda não foi ativada/testada em telas autenticadas de produção.

## Referências oficiais consultadas

- [Meta Video Insights: endpoints, permissões e unidades](https://developers.facebook.com/docs/graph-api/reference/video/video_insights/).
- [Meta: endpoints de insights por produto](https://developers.facebook.com/docs/insights/references/).
- [TikTok: Query Videos, escopo e limite de 20 IDs](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-query).
- [TikTok: Display API](https://developers.tiktok.com/docs/en/display-api-get-started).
