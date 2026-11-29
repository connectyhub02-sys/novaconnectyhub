# Complemento social — 28/11/2026

Escopo: continuar no mesmo chat e worktree, preparar admin e cliente sem publicar conteúdo nas redes. A autorização de produção anterior foi específica ao piloto de upload de 250 MiB em Buffalo Mass e ConnectyHub Interno. Este complemento não amplia o piloto, OAuth, franquias ou permissões.

## Entrega atual — ativação autorizada e verificada, 28/11/2026, 21h12 BRT

O proprietário autorizou expressamente aplicar 0234 e ativar esta versão nos dois painéis, mantendo o piloto restrito. **Concluído:** migração aplicada e registrada, código **faea4464** ativo no slot **b/3131**; anterior **502a7469** preservado no slot a. As seções de preparação abaixo documentam a etapa anterior, não o estado atual.

- Backup privado em `/opt/connectyhub/app/backups/social-0234-20261128`: schema completo (1.953.694 bytes) e dump das tabelas afetadas (56.314 bytes), permissões 600. Catálogo do dump validado; restauração integral não executada. SQL da release comparado ao commit após normalizar CRLF; SHA-256 LF `49c8844b9ef638aa0a95a3afb0db5ab284fb34dc0e84a27871b4b5e5080829ba`.
- Ensaio da migração com rollback aprovado; tabela continuou ausente após ensaio. Aplicação definitiva com `ON_ERROR_STOP`, lock timeout de 5 s e statement timeout de 30 s concluiu COMMIT. Registro 0234 no histórico e reload do schema PostgREST confirmados. RLS e privilégios tabela/RPC verificados em produção, sem acesso direto para anon/authenticated.
- Ativação por `release.sh activate b` concluída aproximadamente às 21h01 BRT. Health final `ok` com SHA exato, dois containers saudáveis, dois redirects de login, seis APIs/401, 20 assets/200 e Inngest assinado/64 funções. Worker às 21h08/21h09 concluiu com fila vazia, sem erro funcional. Rollback de aplicação continua possível sem remover a tabela aditiva.
- Admin ConnectyHub Interno: os dois posts **O segredo de vender na internet tem nome: DADOS**, correspondentes aos exemplos do proprietário, foram selecionados e revisados. Agrupamento persistiu após reload, mostrou **367 visualizações = 115 Instagram + 252 Facebook**, **8 curtidas + comentários**, **2 comentários**, compartilhamentos parciais (2, somente Instagram) e detalhes individuais. Alcance/interações próprias ficaram por rede, sem soma enganosa. Ao terminar, vínculo desfeito pela UI e tabela confirmou zero grupos; posts nas redes preservados.
- Cliente **Buffalo Mass, conta Luna**, pelo fluxo oficial de acesso assistido: somente três conteúdos da empresa na lista; YouTube com **2 visualizações, 0 curtidas e 0 comentários**. Quatro relatórios avançados informaram necessidade de autorização Analytics, sem métricas inventadas. Esse teste não equivale a login direto do cliente.
- Editors admin/Buffalo Mass mostraram retomável de **250 MB** (250 MiB efetivos). Facebook convencional exibiu “Formato em preparação” e homologação pendente. Nenhum rascunho foi salvo, destino publicado ou arquivo enviado nesta rodada.
- Controle **Pizzaria Macedo&Dias**, fora da allowlist: editor padrão **100 MB/10 minutos**, sem ativação indevida do retomável. Configuração do container confirmou exatamente os dois UUIDs autorizados; flags Facebook convencional, sync de insights e OAuth adicionais desligadas.
- Conferência móvel real em 390×844: detalhe YouTube e editor cliente/listagem admin sem overflow horizontal. Viewport restaurado, acesso assistido encerrado e admin restabelecido. Console do módulo não acusou erros até a primeira troca de sessão; dois React #418 apareceram às 21h07min45s e 21h08min27s durante a navegação assistida. A recarga final de publicações não acrescentou erro. Causa não isolada; fica como observação não bloqueante, sem alegar console integralmente limpo.
- Consultas finais: **zero posts novos e zero entregas sociais novas desde 21h01**, fila social vazia, zero grupos de teste. Nenhum custo incremental de R2/IA nesta rodada. Não repetimos upload binário porque a ativação não alterou seu código; evidências reais de 241,44 MiB nos dois painéis e 304,321 s por HTTP continuam descritas abaixo.

Evidências sanitizadas: [smoke público](evidencias/social-upload-20261128/public-faea4464.json) e [banco, UI e worker](evidencias/social-upload-20261128/activation-0234-faea4464.json). Não incluem credenciais, dados financeiros ou dumps.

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

## Preparação anterior à autorização de ativação (histórico)

- TypeScript local final também aprovado (`tsc --noEmit`).
- Código commitado: `faea4464f8fed70d2a3f925c984fe9eb5063aa80`.
- Migração aditiva **0234_social_content_groups.sql** preparada e testada em banco isolado; não aplicada em produção nesta etapa.
- Build de produção aprovado na VPS, incluindo tipos e 139 páginas. Candidata saudável no slot **b/3131**, sem ativação. Smoke: oito acessos protegidos (duas páginas/307 e seis consultas API/401), 20 assets/200 e Inngest assinado autenticado com 64 funções. Flags: Facebook convencional/sync/OAuth adicionais desligados; upload retomável restrito a duas empresas. Evidência: `docs/evidencias/social-upload-20261128/remaining-candidate-smoke.json`. A preparação substituiu o antigo slot inativo, preservando 502a7469 no slot ativo a; imagem/release anteriores permanecem no servidor.
- Versão atendendo usuários reconfirmada: **502a7469db2f237c02e40fef62782a59feeff43c**. Piloto de upload anterior permanece com as duas empresas e 250 MiB. Teste adicional sintético de 71,04 MiB/20 min/4K concluído na operação interna, com processamento HTTP longo e limpeza confirmada. Sem posts sociais.

## Dependências e limites

1. **Ativação deste complemento: resolvida.** Proprietário autorizou 0234 e ativação; migração/release e verificações reais concluídas conforme seção atual. Facebook convencional, sync de insights e OAuth adicionais permanecem desligados. Rollback de aplicação para 502a7469 preserva a tabela aditiva; não exige apagar dados.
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
