# TikTok sem seleção redundante — 01/12/2026

## Pedido e alteração

Titular pediu retirar o seletor de conta TikTok agora, separadamente da futura escolha global de empresa. Modal mostra identidade conectada, verificar conexão, reconectar/trocar e desconectar; remove seletor e Salvar escolha apenas do TikTok. YouTube mantém seleção de canal. Aviso de retorno OAuth deixa de pedir confirmação redundante.

Migration 0239 vincula atomicamente o perfil único validado pela autorização TikTok no insert/update de accounts/selected_account_id. Trigger também cobre reconexão e verificação. Rejeita perfil vazio ou ambíguo, preserva a transação OAuth e não modifica escopos ou credenciais. Backfill limitado a conexões TikTok conectadas com perfil único e seleção ausente; não reativa conexões expiradas. Publicação continua exigindo escolha de privacidade, consentimento e aprovação final.

## Verificações

26 testes passaram em social-connections-storage, social-publishers e social-publishing-storage; lint e diff check aprovados. Cobertura inclui autorização, substituição de perfil, preservação de seleção YouTube, rejeição atômica de ambiguidade e backfill sem restaurar conexão expirada.

Leitura de produção antes da mudança: três conexões TikTok conectadas, uma sem seleção; três YouTube sem pendência. Nenhum TikTok ambíguo. Backup privado das tabelas social_connections/social_oauth_attempts em /var/backups/connectyhub/manual/tiktok-single-account-20261201/social-connections.sql. Ensaio transacional da migration alterou uma linha, zerou pendência e foi revertido.

## Publicação

Código c612a6d002ac601115975001bee904fa64f526b6, branch codex/video-publishing-flow-20261201, checkout ConnectyHub-video-flow. Publicado às 13h00 BRT, slot a/3130, fallback 9c69985e no b/3131. Migration 0239 aplicada após backup e ensaio com rollback; uma seleção pendente preenchida. Consulta final: nenhuma conexão TikTok conectada sem seleção; conexão com status reconnect preservada. Build/TypeScript e 141 páginas aprovados; smoke candidata e público com 30 rotas, 26 assets e 66 funções Inngest autenticadas.

Conferência autenticada em produção na Buffalo Mass: cartão e modal mostram Conectada · vestebrasilshop.com.br, zero seletores e zero botões Salvar escolha no modal; disponíveis Verificar conexão, Reconectar ou trocar conta e Desconectar. Nenhuma dessas ações foi executada na conferência, nenhum post enviado. OAuth novo testado no banco simulado, não reautorizado no fornecedor. Aba temporária encerrada, aba original preservada.
