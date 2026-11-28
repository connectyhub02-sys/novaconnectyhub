# Upload retomável para vídeos sociais

**Estado posterior:** [piloto restrito autorizado, migrations e validação real](piloto-upload-social-2026-11-28.md). As afirmações de ausência de deploy abaixo descrevem a primeira entrega, não o estado atual.

28/11/2026. Continuação na branch `codex/social-insights-20261128`, checkout isolado `ConnectyHub-social-insights`. Código e testes locais; **sem migration aplicada, ativação de flag, deploy ou publicação em rede social**. O teste externo abaixo usou somente dados sintéticos temporários no R2.

## Implementado

- Componente compartilhado admin/cliente: enviar, pausar, selecionar o mesmo arquivo para retomar após reload e acompanhar a validação em segundo plano. O arquivo pronto pode ser escolhido no editor; permanecem identificação automática, compatibilidade e variantes por destino.
- Blocos de 8 MiB identificados por SHA-256. O servidor confere tamanho, hash, empresa, perfil gestor, direito ao módulo e contrato. Repetir uma resposta perdida não duplica bloco, reserva de espaço ou item da biblioteca. Selecionar novamente um arquivo idêntico reutiliza o item validado enquanto ele existir.
- Multipart R2 com SigV4, Content-MD5 por parte, recibos persistidos e finalização reconciliada por HEAD, tamanho e ETag composto. Somente partes confirmadas entram no progresso. Envios abandonados expiram em 48 horas; abort/delete precisam ser confirmados antes de liberar a cota.
- Migration **0233_social_resumable_uploads.sql**: sessões privadas, RLS e RPCs exclusivas do serviço, reserva transacional, três envios ativos por conta pagadora, quota agregada entre empresas da mesma conta e leases que impedem processamento concorrente e respostas atrasadas.
- Transferência pelo endpoint da aplicação na **VPS**, um bloco por requisição. Não requer novo CORS no bucket nem entrega credenciais R2 ao navegador. Adapta o upload direto inicialmente proposto: limita memória/tamanho da requisição e reutiliza a origem autenticada, mas implica tráfego pela VPS. Não presumir compatibilidade com limites padrão de body de outros hosts.
- Worker Inngest com concorrência 1: download em stream para diretório temporário próprio, todos os hashes conferidos, verificação de espaço livre, ffprobe e decodificação completa por ffmpeg. Biblioteca liberada somente após sucesso, sem validação por amostragem. Limpeza e inspeção são steps distintos.
- YouTube lê blocos verificados, inclusive com offset dentro de um bloco. Resposta 308 sem Range não avança progresso. A retomada preserva a sessão remota já criada.

## Limites e preparação

Teto interno candidato: **2 GiB e 60 minutos**, subordinado ao limite por arquivo e ao armazenamento do plano, além das regras de cada rede/conta. Preços e franquias não foram alterados. O teto não significa homologação de todos os arquivos nesse tamanho/duração.

Prazos atuais do worker: download 180 segundos; ffprobe 20 segundos; decodificação completa 900 segundos, uma thread. Lease de inspeção 25 minutos, trava global no banco e resposta Inngest em streaming quando a flag está ativa; orçamento da rota 1200 segundos. O upload interativo legado conserva 120 segundos de decode. Timeout continua recusando o vídeo; a mensagem agora diferencia prazo excedido de integridade inválida. O worker requer tamanho do arquivo mais 1 GiB livre no disco temporário.

A homologação isolada na VPS encontrou timeout no prazo anterior de 120 segundos. Depois da correção, o mesmo MP4 sintético de **2.025.144.457 bytes / 60 minutos / 1080p30** passou em **339,293 segundos**. Isso valida a inspeção desse arquivo no servidor; não substitui navegador → rota autenticada → banco → R2 → worker. [Relatório e limites do ensaio](homologacao-upload-social-2026-11-28.md).

Análise **paga com IA continua até 100 MiB**. O editor explica/desabilita a ação em arquivos maiores e o servidor bloqueia antes de criar o job. Upload, verificação técnica e publicação compatível são independentes dessa análise.

Flag `SOCIAL_LARGE_UPLOADS_ENABLED=false` por padrão. Desligada, permanece o upload legado de 100 MiB/10 minutos; a limpeza de reservas abandonadas continua funcionando após a migration, inclusive em rollback da flag. Antes de ativar: reconciliar branch/release atual; conferir número e aplicar 0233; validar Inngest, disco, duração, quotas dos planos e endpoint autenticado nos dois painéis. O armazenamento interno não depende de aprovação das redes.

`SOCIAL_LARGE_UPLOAD_ORGANIZATIONS` permite restringir o piloto a uma lista de UUIDs de empresas, separada por vírgulas. Lista vazia significa todas as empresas elegíveis quando a flag global estiver ligada. A conferência usa a empresa autorizada pelo servidor e ocorre antes da leitura dos blocos nos dois painéis. Não foi configurada em produção.

Se CreateMultipartUpload for aceito mas sua resposta se perder antes de registrar o upload ID, poderá sobrar uma sessão **vazia**, sem blocos. Manter limpeza automática de multipart incompleto do R2 (padrão documentado: sete dias). Sessões conhecidas são limpas pela aplicação.

## Evidências

- **145 testes / 28 arquivos**: `SOCIAL_VIDEO_BINARY_TESTS=true npx vitest run tests/social- tests/meta-organic-runner.test.ts --reporter=dot`. SQL real em PGlite, quotas compartilhadas, isolamento, leases, reexecução após conclusão, cleanup, autorização nos dois shells, hashes, Range e retomada YouTube.
- FFmpeg/ffprobe reais: MP4 horizontal de **601 segundos e 101 MiB**, vídeo sintético leve com box `free` de preenchimento. Stream, hashes e decodificação completa passaram. Testa os limites antigos; **não representa alta resolução de 2 GiB/60 minutos**.
- `node scripts/test-social-insights-ui.mjs`: quatro cenários (admin/cliente × 1440/390 px), cinco abas de métricas, cobertura parcial, variante por rede e upload pausado com resposta do primeiro bloco em trânsito. Após reload, só o segundo bloco foi enviado. Zero overflow/erro de JavaScript/console. APIs simuladas; não comprova sessão real de cliente.
- `node scripts/test-social-upload-r2-canary.mjs --execute`: **R2 real**, 8.389.632 bytes sintéticos, duas partes, repetição da primeira, finalização repetida/reconciliada, GET Range assinado e pela URL pública com If-Match. Todos confirmados. Cleanup no `finally`, seguido de HEAD **404**. Nenhum arquivo de cliente/post social utilizado. Recibo temporário só permanece em falha de cleanup.
- TypeScript, ESLint direcionado e build final `next build --webpack` aprovados: **138 páginas**, compilação, tipos e geração estática concluídos. Configuração Supabase para leituras do catálogo público carregada apenas em memória, sem copiar credenciais para arquivos. Bundle final inclui a limpeza independente da flag.
- Capturas e relatório de UI em `tmp/social-insights-ui/`, fora do Git. Canário exige opt-in explícito e não imprime credenciais, configuração, URLs assinadas ou respostas privadas.

## Próximas etapas e redes

1. Homologar browser → rota autenticada → banco → R2 → worker em release candidata, com cliente real autorizado. Testes de storage e testes locais não substituem esse piloto.
2. Vínculo confirmado/desfeito entre posts externos importados. Conteúdos criados aqui já usam identificadores internos; legenda semelhante não prova associação.
3. Avaliar endpoint autorizado para vídeo Facebook convencional/horizontal. Destino atual continua **Facebook Reels**, com limites próprios.
4. Ampliar métricas avançadas conforme os dados liberados pelas APIs; não inventar retenção, audiência ou histórico retroativo.
5. Conferência dos portais de 28/11: Meta `read_insights`/`instagram_manage_insights` **Not submitted**; TikTok Production **In review**, sem `video.list` no pedido atual; aprovação/habilitação e grant de Analytics YouTube não confirmados. Esta continuação não alterou/reenviou solicitações às redes.
6. Publicação piloto nas quatro redes exige conteúdo/destinos autorizados e confirmação dos resultados remotos. Nenhum post enviado nesta etapa.

## Referências

- [Plano e limites por rede](plano-publicacoes-metricas-quatro-redes-2026-11-28.md).
- [Implementação anterior e aprovações](implementacao-social-insights-2026-11-28.md).
- [R2: multipart e ETags](https://developers.cloudflare.com/r2/objects/upload-objects/).
- [R2: compatibilidade S3 e UploadPart](https://developers.cloudflare.com/r2/api/s3/api/).
- [YouTube: protocolo retomável](https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol).
