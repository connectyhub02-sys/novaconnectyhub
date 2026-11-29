# YouTube Analytics — liberação e preparação, 29/11/2026

## Causa e autorização

O aviso de autorização adicional combinava dois problemas: a API estava desativada no projeto Google `gen-lang-client-0089240657`, e o código exigia exclusivamente `yt-analytics.readonly`. As conexões existentes já têm `youtube.readonly`, aceito para relatórios não monetários por `reports.query` segundo a [documentação oficial](https://developers.google.com/youtube/reporting/guides/authorization).

O proprietário respondeu **“Autorizar somente a API”**. Ativação realizada no Google Cloud e estado **Ativado** observado. Nenhuma permissão OAuth adicionada, reconexão, submissão de revisão, publicação de vídeo ou contratação. Flag `YOUTUBE_INSIGHTS_OAUTH_ENABLED` permanece desligada. A ativação da API não equivale a aprovação do aplicativo.

## Evidência real, sem alteração de dados sociais

Contas: ConnectyHub Interno e Buffalo Mass, ambas usando o canal ConnectyHub já selecionado. Antes das consultas, `channels.mine` confirmou que o canal está autorizado. Tokens ficaram no processo servidor, sem logs ou arquivos locais. Refresh normal feito somente em memória no diagnóstico.

Nas duas conexões, HTTP 200 em resumo, série diária, retenção, origens, países e demografia. Chamadas limitadas ao vídeo selecionado e canal autorizado. Diagnóstico inicial: 01/11 a 28/11/2026; execução posterior da fonte corrigida usa publicação até data atual no calendário do Pacífico.

| Vídeo | Visualizações | Tempo assistido | Média assistida | Retenção | Origens | Países/demografia |
|---|---:|---:|---:|---|---|---|
| `jiFEewgUGZU` | 1 | 0 segundos informado | 0 segundos informado | Sem linhas | 2 linhas | Sem linhas |
| `OgWDua-Qv4k` | 27 | 300 segundos | 27 segundos | 100 pontos | 4 linhas | Sem linhas |

Resultados iguais nas duas empresas para esse canal. Isso comprova leitura autorizada de Analytics nessas conexões, não login de cliente nem acesso de qualquer organização. Zero é dado retornado; relatório vazio pode refletir volume insuficiente, privacidade ou ausência de eventos, sem causa individual presumida. Os últimos dias podem estar incompletos. Não há promessa de relatórios monetários, tempo real ou paridade integral com o Studio.

Evidências locais sanitizadas: `tmp/youtube-analytics-results-20261129.jsonl` (12 respostas resumidas), `tmp/youtube-source-results-20261129.jsonl` (fonte corrigida, dois vídeos por empresa). Arquivos não versionados, sem credenciais.

## Correção compartilhada

- `missingSocialInsightScopes` reconhece `youtube.readonly` além do grant Analytics anterior, sem alterar a lista de escopos solicitados. O cartão de contas e o leitor de métricas usam a mesma regra.
- Cache detalhado YouTube tem versão explícita. Entradas legadas são renovadas na próxima leitura, preservando autorização antes/depois, isolamento de empresa/conta, grupos e observações existentes.
- Resumo e dias interpretados pelos nomes das colunas; ausência/número inválido permanece indisponível. Tempo em minutos convertido para segundos. Contadores acumulados da Data API permanecem separados dos relatórios do período.
- Falha de resumo não impede série diária/relatórios independentes. Vídeo de outro canal continua rejeitado antes do Analytics.
- Interface compartilhada mantém total e abas. Teste visual ampliado para resumo, retenção, origens, países, demografia vazia e ausência do falso aviso OAuth nos dois painéis.

## Estado da entrega

API **ativada**. Código **614d39f42ee9f707b3178b0a6a04fa408dad4f34 preparado e saudável no slot b/3131**, ainda sem ativação no domínio. Sem nova migration. Produção permanece na release `9cab97fd8be545d8505ec6694d1313bab5cc9b7d`, slot a, disponível para retorno após eventual troca.

- **167 testes aprovados**, 37 arquivos; dois testes de binários grandes não executados nesta rodada (38 arquivos encontrados, um arquivo inteiro condicionado à flag). Cobertura de grant existente, grant de publicação insuficiente, TikTok independente, cache legado, troca de conta durante consulta, vídeo estrangeiro, colunas reordenadas, zeros reais e relatórios independentes. TypeScript e ESLint direcionado aprovados.
- **Quatro cenários UI aprovados** (`node scripts/test-social-insights-ui.mjs`): admin/cliente × 1440/390 px. APIs sintéticas, total de 600/3 redes, cinco abas, tempo e média assistidos, retenção, origens, países, demografia vazia, ausência do falso aviso OAuth; zero erros de console e zero overflow. Fluxos sintéticos de variante de vídeo e pausa/retomada após reload preservados. O teste antigo buscava o rótulo “Facebook Reels”, já substituído por “Facebook” no editor; seletor atualizado e execução completa aprovada.
- Evidências visuais e relatório local: `tmp/social-insights-ui/*-youtube-retention.png`, `*-youtube-audience.png`, `report.json`. Inspeção visual de admin móvel e cliente desktop realizada. Esses testes são de componentes com APIs controladas; as chamadas reais ao Google foram verificadas separadamente conforme acima. Não equivale a end-to-end autenticado da candidata em produção.
- Build Docker/VPS concluído com TypeScript e **139 páginas**. Smoke candidata aprovado: SHA exato, duas páginas protegidas/307, seis APIs sem sessão/401, 20 assets/200, Inngest autenticado/64 funções. Evidência sanitizada `tmp/youtube-analytics-smoke-614d39f4.json`. Build em `/opt/connectyhub/app/releases/614d39f42ee9f707b3178b0a6a04fa408dad4f34/build.log`.
- Flags confirmadas na candidata: upload retomável habilitado com duas organizações; Facebook convencional, sincronização e escopos OAuth adicionais desligados. Banco preservou **30 grupos / 68 membros**. A preparação não trocou o upstream público.

## Próximo passo que exige decisão

Ativar a release **614d39f4** no domínio e conferir, com a sessão autorizada, os painéis admin e cliente/Buffalo Mass após a renovação normal do cache. O pedido desta etapa autorizou expressamente **somente a API**, por isso a troca de aplicação aguarda aceite específico. Não há nova migration, reconexão, ampliação de OAuth ou submissão Google necessária para as consultas já comprovadas. Nenhuma publicação de conteúdo será usada para homologar.

Google Console: marca verificada, acesso a dados em análise; não houve reenvio. Meta e TikTok não foram reconsultados nesta rodada; pendências registradas permanecem. Nenhum post/entrega social foi criado, nenhum upload ou campanha executado.
