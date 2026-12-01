# Aviso de cookies — 01/12/2026

## Problema e correção

O aviso de estatísticas (`z-index: 100`) e o botão para reabrir Cookies (`z-index: 50`) ficavam atrás da barra fixa de atendimento da página inicial (`z-index: 9999`). Texto parcialmente visível, escolhas encobertas no computador e no celular.

Commit `ac668a53b2086b34b689672e97a1af1b2ceebc9a`, sobre a linhagem de produção `f6b45a2a`, no checkout isolado `ConnectyHub-cookie-notice`, branch `codex/cookie-notice-20261201`.

- Aviso e botão Cookies compartilham posicionamento acima da barra de atendimento e camada 10000.
- Margens respeitam as áreas seguras do aparelho; altura limitada à janela com rolagem interna quando necessário.
- Botões podem quebrar linha em telas estreitas.
- Páginas sem a barra continuam com o aviso próximo à borda inferior.
- Nenhuma mudança nas regras de consentimento, carregamento do Analytics, contas ou permissões.

## Verificação antes de publicar

Lint do componente, cinco testes existentes de Analytics e `git diff --check` aprovados. Prévia temporária do CSS em navegador separado, sem interferir na gravação do titular: 1440×900, 390×844 e 320×568. Em todas, Recusar e Aceitar estatísticas ficaram dentro da janela e acima dos elementos sobrepostos (`elementFromPoint` confirmou ambos). Alteração temporária removida recarregando a aba; tamanho do navegador restaurado.

## Publicação confirmada

Ativada às 11h42 BRT de 01/12/2026: `ac668a53b2086b34b689672e97a1af1b2ceebc9a`, slot a/3130. Fallback `f6b45a2a` mantido no b. Build e tipos aprovados, 141 páginas. Sem migration ou alteração de configuração de integrações.

Smoke na candidata e HTTPS público: SHA correto, 30 rotas, 26 assets e Inngest autenticado com 66 funções. UI publicada conferida em navegador separado em 1440×900, 390×844 e 320×568: ambos os botões acima da barra, dentro da janela e recebendo clique. Recusar fechou o aviso; Cookies permaneceu acessível e reabriu as preferências. Na página Privacidade, sem barra, margem inferior voltou a 16 px. Captura visual confirmou o aviso completo no celular. Viewport de teste restaurado. Nenhuma interação com a gravação do titular.
