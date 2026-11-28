# Complemento social — 28/11/2026

Escopo: continuar no mesmo chat e worktree, preparar admin e cliente sem publicar conteúdo nas redes. A autorização de produção anterior foi específica ao piloto de upload de 250 MiB em Buffalo Mass e ConnectyHub Interno. Este complemento não amplia o piloto, OAuth, franquias ou permissões.

## Implementado na candidata faea4464

- Vínculo manual de duas a quatro publicações importadas, uma por rede: selecionar, revisar, confirmar e desfazer. Conteúdos criados na ConnectyHub continuam agrupados pelas entregas internas. Nenhuma associação por semelhança de legenda. Todos os membros precisam estar carregados para apresentar o grupo completo.
- O servidor valida organização, gestor, origem e propriedade atual de cada post na conta conectada. A RPC verifica versões e ativos sob bloqueio, recusa sobreposição de grupos e mantém isolamento entre empresas. Desconexão, troca de conta ou redução de escopos remove o vínculo. A nova tabela guarda referências de posts, sem copiar mídia ou conteúdo de clientes.
- YouTube: retenção ao longo do vídeo, origem das visualizações, países e demografia. Consultas limitadas a um vídeo do canal autorizado, independentes, com período explícito. Falhas opcionais preservam contadores básicos; dados ausentes não viram zero. O cache/expiração já existente abrange esses relatórios.
- Facebook: seleção explícita de Reel ou vídeo convencional da Página, mantendo detecção de orientação, dimensões, duração e codec. Conector convencional preparado atrás de `FACEBOOK_VIDEO_PUBLISHING_ENABLED`, desligado por padrão e bloqueado antes de credenciais/envio. Limite inicial interno: 20 minutos/250 MiB; não representa o máximo nativo da Meta. Envio incerto para para conferência; recibo confirmado é consultado sem outro POST.
- Correção descoberta na conferência visual: desktop e celular agora somam comentários pela mesma regra, utilizando o valor de métricas disponível por rede e, na ausência, o contador da listagem. O exemplo sintético passou a apresentar sete comentários nos dois layouts.

## Testado

- `SOCIAL_VIDEO_BINARY_TESTS=true npx vitest run tests/social- tests/meta-organic-runner.test.ts --reporter=dot`: **173 testes/36 arquivos, todos aprovados**, incluindo FFmpeg real, SQL em PGlite, autorização, versões, troca de conta, zero/null, relatos parciais e retomada sem duplicação.
- ESLint direcionado: saída 0. O resolvedor JSX emitiu aviso conhecido sobre expressão TypeScript não resolvida, sem erro de lint.
- Browser real com **APIs sintéticas locais**: admin e cliente, 1440/390 px; seleção de quatro redes, revisão/agrupamento/desfazer, cinco abas, soma parcial, retenção, país, relatório sem dados e bloqueio do Facebook convencional. Sem overflow medido no detalhe móvel e editor; console observado sem erros. Isso valida componentes e interação, não sessão direta de cliente nem respostas reais das novas APIs.
- Prévia reproduzível: `node scripts/preview-social-remaining.mjs`, em `http://127.0.0.1:8783/?shell=admin` ou `?shell=client`. A prévia aceita apenas agrupamento em memória; outras mutações são recusadas. Não usa credenciais ou APIs de produção. O tamanho de mídia descrito pela fixture não é homologação binária do vídeo da prévia.
- O build local padrão Turbopack não aceita o vínculo de `node_modules` fora do worktree. Não é prova de falha de aplicação. O build de entrega usa o Dockerfile versionado, dependências próprias e `next build --webpack` na VPS.

## Estado de publicação

- TypeScript local final também aprovado (`tsc --noEmit`).
- Código commitado: `faea4464f8fed70d2a3f925c984fe9eb5063aa80`.
- Migração aditiva **0234_social_content_groups.sql** preparada e testada em banco isolado; não aplicada em produção nesta etapa.
- Build de produção aprovado na VPS, incluindo tipos e 139 páginas. Candidata saudável no slot **b/3131**, sem ativação. Smoke: oito acessos protegidos (duas páginas/307 e seis consultas API/401), 20 assets/200 e Inngest assinado autenticado com 64 funções. Flags: Facebook convencional/sync/OAuth adicionais desligados; upload retomável restrito a duas empresas. Evidência: `docs/evidencias/social-upload-20261128/remaining-candidate-smoke.json`. A preparação substituiu o antigo slot inativo, preservando 502a7469 no slot ativo a; imagem/release anteriores permanecem no servidor.
- Versão atendendo usuários reconfirmada: **502a7469db2f237c02e40fef62782a59feeff43c**. Piloto de upload anterior permanece com as duas empresas e 250 MiB. Teste adicional sintético de 71,04 MiB/20 min/4K concluído na operação interna, com processamento HTTP longo e limpeza confirmada. Sem posts sociais.

## Dependências e limites

1. **Ativação deste complemento:** aplicar 0234 após backup/ensaio e ativar o slot candidato requer decisão do proprietário; a autorização anterior citava somente 0232/0233 e o piloto. Manter Facebook convencional, sync de insights e OAuth adicionais desligados. Rollback de aplicação para 502a7469 preserva a tabela aditiva; não exige apagar dados.
2. **Meta:** última conferência registrada em 28/11: `read_insights`/`instagram_manage_insights` ainda **Not submitted**. Preparar demonstração e submissão pelo proprietário. Não afirmar que já está em análise.
3. **TikTok:** última conferência registrada: Production **In review**; solicitação atual não inclui `video.list`. Listagem/métricas de clientes dependem de escopo aprovado e novo consentimento apropriado. Nenhum recall ou reenvio realizado.
4. **YouTube:** Analytics depende de aprovação aplicável e consentimento `yt-analytics.readonly`; relatório pode continuar indisponível por privacidade/amostra mesmo depois do grant. A situação externa não foi alterada por este código.
5. **Facebook convencional:** falta homologação remota autorizada de upload, processamento e publicação. A existência do conector não comprova sucesso externo nem nova aprovação Meta. O bloqueio deve permanecer até esse ensaio.
6. **Publicação nas quatro redes:** E2E remoto não executado porque o proprietário proibiu publicar. Os testes de timeout/retomada usam respostas simuladas; não há autorização para postar conteúdo de cliente.
7. **Upload:** o E2E real anterior de 241,44 MiB/20 min passou nas duas empresas via admin/acesso assistido Buffalo Mass. O ensaio isolado de 1,89 GiB passou em 339,293 s. O teste adicional abaixo fecha o caminho HTTP acima de 120 s para o cenário exercitado. Continua pendente login direto do cliente; não foi feito E2E completo de 2 GiB/60 min e o limite comercial segue 250 MiB.

## Teste real adicional — HTTP longo concluído

- Em produção **502a7469**, operação **ConnectyHub Interno**, arquivo sintético `connectyhub-sintetico-http-longo-4k.mp4`: **74.490.801 bytes / 71,04 MiB / 1.200 s / 3840×2160 / 30 fps / H.264 / sem áudio**. Nove partes R2; nenhum destino marcado, nenhuma análise com IA ou rascunho salvo.
- Recibo `b0267237-a828-4a7b-9718-399611ebe1fd`. Inngest `01M8J8PMFQMPCXR0XSD2YQ2FEQ`: 20h44min00,415s → 20h49min04,736s BRT, **304,321 segundos**, status 300/RunComplete e `validation.ready=true`. Confirma o resultado do agendador/HTTP/worker depois de ultrapassar 120 s, não apenas um processo FFmpeg isolado.
- UI real manteve acompanhamento em segundo plano e terminou com “Vídeo validado e selecionado”, orientação horizontal/resolução/duração corretas e incompatibilidades do Instagram/Facebook Reels. R2 HEAD 200, tamanho, ETag multipart e SHA-256 iguais ao arquivo local.
- Limpeza: DELETE R2 204/HEAD posterior 404. Transação removeu somente o item sintético pelo UUID/organização/hash, conferiu ausência de referência em posts/jobs, liberou **74.490.801 bytes/1 arquivo** pela RPC e preservou recibo cancelado com `capacity_released=true`. Zero mídias sintéticas restantes e zero posts novos durante esse teste.
- Estimativa conservadora cumulativa dos testes R2 anteriores + este: **inferior a US$ 0,02**, dentro de US$ 0,10 autorizado. Não é medição da fatura final. Nenhuma campanha, alteração OAuth, chamada de IA ou publicação social.
- Evidências: `long-http-upload.json`, `long-http-worker.json`, `long-http-cleanup.json` em `docs/evidencias/social-upload-20261128/`.

## Referências

- [Relatórios Analytics de canal e vídeo](https://developers.google.com/youtube/analytics/channel_reports).
- [Publicação de vídeo em Página](https://developers.facebook.com/docs/graph-api/reference/page/videos) e [estado de processamento](https://developers.facebook.com/docs/graph-api/reference/video-status).
- [Piloto real anterior](piloto-upload-social-2026-11-28.md), [plano integral](plano-publicacoes-metricas-quatro-redes-2026-11-28.md) e [última revisão documentada dos apps](aprovacoes-apps-2026-11-27.md).
