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

API **ativada**. Código **614d39f42ee9f707b3178b0a6a04fa408dad4f34 ativo no domínio, slot b/3131, desde 07h13min42s BRT**, depois da autorização expressa **“Autorizar ativação da correção”**. Sem nova migration. Release `9cab97fd8be545d8505ec6694d1313bab5cc9b7d`, slot a, preservada para retorno.

- **167 testes aprovados**, 37 arquivos; dois testes de binários grandes não executados nesta rodada (38 arquivos encontrados, um arquivo inteiro condicionado à flag). Cobertura de grant existente, grant de publicação insuficiente, TikTok independente, cache legado, troca de conta durante consulta, vídeo estrangeiro, colunas reordenadas, zeros reais e relatórios independentes. TypeScript e ESLint direcionado aprovados.
- **Quatro cenários UI aprovados** (`node scripts/test-social-insights-ui.mjs`): admin/cliente × 1440/390 px. APIs sintéticas, total de 600/3 redes, cinco abas, tempo e média assistidos, retenção, origens, países, demografia vazia, ausência do falso aviso OAuth; zero erros de console e zero overflow. Fluxos sintéticos de variante de vídeo e pausa/retomada após reload preservados. O teste antigo buscava o rótulo “Facebook Reels”, já substituído por “Facebook” no editor; seletor atualizado e execução completa aprovada.
- Evidências visuais e relatório local: `tmp/social-insights-ui/*-youtube-retention.png`, `*-youtube-audience.png`, `report.json`. Inspeção visual de admin móvel e cliente desktop realizada. Esses testes são de componentes com APIs controladas; as chamadas reais ao Google foram verificadas separadamente conforme acima. Não equivale a end-to-end autenticado da candidata em produção.
- Build Docker/VPS concluído com TypeScript e **139 páginas**. Smoke candidata aprovado: SHA exato, duas páginas protegidas/307, seis APIs sem sessão/401, 20 assets/200, Inngest autenticado/64 funções. Evidência sanitizada `tmp/youtube-analytics-smoke-614d39f4.json`. Build em `/opt/connectyhub/app/releases/614d39f42ee9f707b3178b0a6a04fa408dad4f34/build.log`.
- Flags confirmadas na candidata: upload retomável habilitado com duas organizações; Facebook convencional, sincronização e escopos OAuth adicionais desligados. Banco preservou **30 grupos / 68 membros**. A preparação não trocou o upstream público.

## Conferência após ativação autorizada

- Smoke público aprovado com os mesmos resultados da candidata; evidência `tmp/youtube-analytics-smoke-public-614d39f4.json`. Health público final confirmou `ok` e SHA **614d39f4**. O script normal de ativação enviou a notificação IndexNow; nenhuma publicação social foi executada.
- Admin autenticado: vídeo `OgWDua-Qv4k` mostrou 27 visualizações, 3 curtidas, 0 comentários, 0 compartilhamentos, 0 inscritos ganhos, **0,1 h** assistida (arredondamento de 300 segundos), **27 s** de média. Série diária e retenção renderizadas. Origens: Feed de Shorts 21, Pesquisa do YouTube 3, `NOTIFICATION` 3 (rótulo do provedor ainda sem tradução), Direto ou desconhecido 0. Países/demografia explicitamente sem dados. Nenhum aviso de autorização adicional nesse vídeo.
- Buffalo Mass/Luna, **acesso administrativo assistido oficial**: os mesmos resultados reais do canal autorizado, incluindo retenção e origens. Após a primeira listagem informar verificação concorrente da conexão, reload carregou **28 entradas**. Cliente móvel 390×844: modal 359 px, overflow horizontal zero e aviso OAuth ausente. Sessão assistida encerrada por “Voltar ao Admin OS” e viewport restaurado. Não foi ensaiado login direto de cliente comum.
- Admin restaurado e publicação original DADOS reconferida: uma linha com três redes; total **369 = Instagram 116 + Facebook 252 + YouTube 1**, 9 curtidas + comentários, 2 comentários. Aba YouTube informa zeros efetivamente retornados para tempo/inscritos/compartilhamentos, origens disponíveis e retenção vazia. O aviso incorreto desapareceu sem reconexão. Compartilhamentos do total ficam “Períodos diferentes”, preservando a regra de não somar relatório de período com acumulado.
- Persistência verificada no banco: caches `youtubeAnalyticsVersion=1`, `missingPermissions=[]`, 300 segundos/27 segundos/100 pontos para o vídeo de 27 views nas duas empresas; grupo DADOS interno renovado com zeros retornados. **30 grupos / 68 membros**, zero posts e entregas criados desde a ativação.
- Console real teve um **React #418 às 10:16:16 UTC**, durante o retorno do acesso assistido, padrão já documentado na versão anterior. Não impediu a navegação nem o resultado final; causa permanece separada, sem declaração de console real limpo. Na suíte UI isolada, zero erros nos quatro cenários.

Não há nova autorização pendente para a correção entregue. Revisão Google continua em análise; aprovação geral do aplicativo e dados suprimidos/ausentes não são substituídos por esta homologação. As consultas comprovadas não exigiram ampliar OAuth ou reenviar revisão.

Google Console: marca verificada, acesso a dados em análise; não houve reenvio. Meta e TikTok não foram reconsultados nesta rodada; pendências registradas permanecem. Nenhum post/entrega social foi criado, nenhum upload ou campanha executado.
