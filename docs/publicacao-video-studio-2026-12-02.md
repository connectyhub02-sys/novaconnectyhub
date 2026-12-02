# Estúdio de publicação de vídeos em 3 etapas e limite de 2 GB — 02/12/2026

## Escopo e alteração

Reformulação do fluxo de criação de publicação de vídeos (compartilhado entre painéis cliente e admin) inspirada no TikTok Studio e alinhada à paleta oficial (marinho `#0F1B33`, fundo `#F3F5F9`, destaque `#2F5BEA`):

- **3 etapas reais (stepper horizontal em linha única no celular, exibindo apenas o título do passo atual em telas pequenas):**
  1. **Vídeo:** área limpa para arrastar/selecionar MP4 + 4 especificações curtas; removidos biblioteca, lista de envios recentes, escolha de armazenamento e textos técnicos redundantes do fluxo de criação (aba **Biblioteca de mídias** e análise editorial com IA preservadas separadamente).
  2. **Detalhes e redes:** abre imediatamente após escolher o arquivo com prévia local (`blob:`) no celular 9:16 fixo à direita e barra fina de progresso/validação no topo (`MB / MB`, `%`, resolução, duração, Pausar e Trocar vídeo). Exibe cartões das 4 redes com identidade conectada, descrição com `# Hashtags` e contador real, seletor visual de quadro de capa, configurações apenas das redes marcadas (obrigatórios visíveis; secundários em expansões) e seletor `Agora` / `Agendar`.
  3. **Revisar e publicar:** resumo das contas confirmadas pelo servidor, configurações selecionadas, aviso de exclusão automática em 24h, consentimento legal do TikTok (quando selecionado), confirmação final explícita e prévia em celular alternável por rede.
- **Correções de upload e seleção:** estado único sem mensagens contraditórias, limpeza de avisos antigos ao iniciar novo upload, proteção contra respostas fora de ordem (`uploadAttemptRef` e `refreshSeq`), persistência do upload pendente em `sessionStorage` por `shell + companyId` para sobreviver a reload, e retentativa automática quando o `refresh` falha após validação.
- **Novos controles de ponta a ponta (UI + validação + persistência + conector):**
  - **TikTok:** `is_aigc` e `video_cover_timestamp_ms`, preservando privacidade dinâmica sem pré-seleção, comentários/Dueto/Costurar, divulgação comercial e consentimentos.
  - **YouTube:** `paidProductPlacementDetails.hasPaidProductPlacement` e `snippet.categoryId`, preservando privacidade, audiência infantil, mídia sintética e tags separadas das hashtags.
  - **Instagram Reels:** `share_to_feed` configurável e `thumb_offset`.
  - **Facebook Reels:** `is_ai_generated` na fase `finish` e verificação de limite de 2 GB.
- **Retenção 24h e limite temporário de 2 GB (Migration `0240`):**
  - Novos vídeos enviados pelo fluxo de criação usam `delete_after_publish` automaticamente, sem converter retroativamente arquivos marcados como `keep`.
  - Previsão de exclusão (`due_at` = última entrega confirmada + 24h) calculada e exibida nos detalhes apenas quando todos os destinos estão publicados (preservando rascunhos, agendamentos, pendências, falhas e resultados incertos).
  - Migration `0240_social_temporary_video_2gb_limit.sql` libera até **2 GB** para vídeos temporários (`delete_after_publish`) em qualquer plano ativo (até 3 envios simultâneos, teto transitório de 4 GB), mantendo `storage_video_max_bytes` para arquivos permanentes (`keep`) e bloqueando a troca de arquivos temporários grandes para `keep` quando excederem o plano.

## Verificações

- **Testes automatizados:** `73/73` aprovados em 14 arquivos Vitest, incluindo testes PostgreSQL/PGlite da migration `0240` (`social-temporary-2gb-limit.test.ts`), `social-uploads-storage.test.ts`, `social-publishing-policy.test.ts`, `social-publishers.test.ts`, `social-retention-schedule.test.ts`, `social-upload-session.test.ts` e `social-retention-loading.test.ts`.
- **Qualidade de código:** `eslint --max-warnings=0` (0 erros, 0 warnings), `tsc --noEmit` (0 erros) e `git diff --check` aprovados.
- **Prévia visual local:** revisada pelo titular em desktop e celular (incluindo ajuste do stepper em linha única no celular); rota temporária removida da árvore antes do commit e não incluída no Git.
- **Banco em produção (`supabase-db`):**
  - Backup privado salvo em `/var/backups/connectyhub/manual/video-studio-2gb-20261202/` (`schema.sql` sha256 `9eaa10e1...`, `functions-before.sql` sha256 `ac7baf90...`).
  - Ensaio transacional com `ROLLBACK` aprovado antes da aplicação.
  - Migration `0240` aplicada e registrada em `supabase_migrations.schema_migrations`; privilégios conferidos (`anon=false`, `authenticated=false`, `service_role=true`).

## Publicação e limites

- **Produção atual:** commit `b04ec13993b07f0f901991e041c838b2bd56a6ca` (balões `(i)` azuis com texto branco explícito, contraste branco restaurado no celular/abas sem conflito com `.text-white` legado de `globals.css`, remoção do fallback "Conta de anúncios" em Facebook/Instagram e rótulo claro `Exibir também no feed do perfil`), ativado em **02/12/2026 às 16h17 BRT** no **slot b / porta 3131**; fallback `082872f49b4e8e9e1d7cb54abb72236a743ae643` (15h54 BRT) preservado e saudável no **slot a / porta 3130**. Branch `feat/video-publishing-studio-20261202`, checkout isolado `ConnectyHub-video-flow`.
- **Build Docker na VPS:** compilação Next.js 16.3.2 (`--webpack`), TypeScript e `141/141` páginas aprovadas.
- **Smoke checks:**
  - Candidata (`127.0.0.1:3131`): `/api/health` 200 com SHA exato, 6 rotas públicas 200, 30 assets estáticos 200, 4 rotas protegidas 307, 2 APIs sociais 401/403, Inngest sem assinatura 401 e GET autenticado 200 com **66 funções**.
  - HTTPS público (`https://www.connectyhub.com.br`): `/api/health` 200 com SHA exato, 6 rotas públicas 200, 30 assets 200, proteção de rotas/APIs e Inngest 401 sem assinatura confirmados; IndexNow aceito.
- **Pendente / limites:**
  - Nenhum vídeo foi publicado em contas reais nem permissões externas foram alteradas durante esta entrega.
  - Publicação real nas 4 redes com os novos parâmetros, upload real em produção de arquivo > 250 MB (até 2 GB) e revisão externa do app TikTok (gravação manual) continuam sujeitos à validação operacional pelo titular.
  - Upload de imagem externa de capa (YouTube `thumbnails.set` / Instagram `cover_url`) e localização/marcações/colaboradores Meta ficaram planejados para Fase 2 opcional.
