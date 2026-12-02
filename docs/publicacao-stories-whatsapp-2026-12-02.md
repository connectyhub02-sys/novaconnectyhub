# Relatório de entrega — Stories, WhatsApp em Publicações e Paridade no Admin Automações (02/12/2026)

## Resumo do deploy em produção
- **Commit ativo em produção:** `fb83a50c547992ff72317c33ed0d107279e73086`
- **Branch / Checkout:** `feat/stories-and-whatsapp-publishing-20261202` (`ConnectyHub-video-flow`)
- **Slot ativo:** `a` (porta local `3130`, ativado às 19h37 BRT)
- **Fallback preservado:** `b04ec13993b07f0f901991e041c838b2bd56a6ca` no slot `b` (porta local `3131`, `healthy`)
- **Migration aplicada:** `0241_social_stories_and_whatsapp_targets.sql` (registrada em `supabase_migrations.schema_migrations`)
- **Backup pré-migração:** `/var/backups/connectyhub/manual/stories-whatsapp-20261202/social_tables_pre_0241.dump`

## Escopo entregue (Fases 1 a 4)
1. **Fase 1 — Paridade no Admin Automações (`/admin/automacoes`):**
   - `src/app/admin/automacoes/page.tsx` agora carrega `getPlatformWhatsappAgentsWorkspace()` e `getAdminPlatformProductCatalog()`, montando `AdminWhatsappCampaignsWorkspace`.
   - `src/components/connectyhub-os/platform-automations-center.tsx` expõe a aba **Grupos, canais e status** com `AdminWhatsappCampaignsConsole`.
2. **Fase 2 — Instagram Stories e Facebook Stories no Estúdio de Vídeo:**
   - Novos destinos `instagram_story` e `facebook_story` na política (`publishing-policy.ts`), validações técnicas (`video-capabilities.ts`), fila (`publishers.ts` + `publishing.ts`), banco (`0241`) e UI (`social-video-studio-composer.tsx`, `social-video-phone-preview.tsx`).
   - TikTok mantido exclusivamente em feed, sem botão falso para Stories (limitação oficial da TikTok Content Posting API v2).
3. **Fase 3 — WhatsApp (Status, Grupos e Canais) no Estúdio de Vídeo:**
   - Novo conector `src/lib/social/whatsapp-delivery.ts` usando `fetchWhatsappOutbound` (`/send/status` e `/send/media`), com checkpoint por grupo/canal (`sentTargetIds`) e trava de estado incerto (`phase === 'sending'`).
   - Cartão **WhatsApp** em **Onde publicar** e bloco de configuração dedicado com instância automática/selecionável, Status e busca/multi-seleção de Grupos e Canais.
   - Retenção automática de 24h (`social_media_retention_due`) integrada: o arquivo permanece protegido até confirmação de todos os destinos (incluindo Stories e WhatsApp).
4. **Fase 4 — WhatsApp em Fotos, Carrosséis e Stories (`MetaOrganicConsole`):**
   - Nova rota `src/app/api/dashboard/social/whatsapp-share/route.ts` (`GET`/`POST`) com guarda de origem, rate limit e acesso contratual.
   - Bloco opcional **Também publicar no WhatsApp** adicionado em `src/components/connectyhub-os/meta-organic-console.tsx` com envio explícito.

## Evidências de verificação
- **Testes automatizados (Vitest):** `47 passed | 1 skipped (48)` — `230 passed | 2 skipped (232)`, incluindo:
  - `tests/social-stories-whatsapp.test.ts` (8 testes cobrindo validação, limites técnicos, `instagram_story`, `facebook_story`, `whatsapp_status` e `whatsapp_groups` com checkpoint/incerteza).
  - `tests/social-stories-whatsapp-migration.test.ts` (PGlite com `0220`–`0241` validando 8 entregas em `approve_social_post` e retenção de 24h).
- **Tipagem e Lint:** `npx tsc --noEmit` (0 erros) e `npx eslint --max-warnings=0` nos 22 arquivos alterados/criados (0 erros, 0 avisos).
- **Banco (VPS `supabase-db`):** ensaio com `BEGIN; ... ROLLBACK;` aprovado, aplicação confirmada e `social_deliveries_target_check` verificado com os 8 destinos.
- **Smoke candidata (`127.0.0.1:3130`) e público (`https://www.connectyhub.com.br`):**
  - `/api/health`: `{"status":"ok","version":"fb83a50c547992ff72317c33ed0d107279e73086"}`
  - Rotas públicas (`/`, `/login`, `/privacidade`, `/termos`): HTTP `200`
  - Rotas protegidas (`/admin/automacoes`, `/admin/redes-sociais/publicacoes`, `/dashboard/redes-sociais/publicacoes`, `/dashboard/automacoes`): HTTP `307`
  - APIs protegidas (`/api/dashboard/social/publishing`, `/api/dashboard/social/whatsapp-share`): HTTP `401`
  - Inngest autenticado: HTTP `200`, `function_count=66`, `mode=cloud`

## Pendências explícitas
- Nenhuma publicação real foi disparada para contas externas de Instagram Stories, Facebook Stories ou WhatsApp (Status/Grupos/Canais) durante o deploy; o teste ao vivo com mídia real fica pendente de conferência do titular.
