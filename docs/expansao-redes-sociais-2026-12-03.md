# Expansão social — 03/12/2026

## Plano e limite da entrega

1. Preservar Facebook, Instagram, YouTube, TikTok e WhatsApp existentes.
2. Acrescentar **Threads** (chamado de Trends no pedido), X e LinkedIn ao fluxo de conexão, seleção de contas, revisão, fila, conteúdo e métricas.
3. Configurar cofre/callbacks e publicar com disponibilidade condicionada à aprovação e configuração; realizar pilotos reais com contas autorizadas antes da liberação pública.
4. Concluir análises externas com evidências reais. Ampliar comentários, respostas e métricas por conta quando houver funcionalidades demonstráveis e permissões concedidas.
5. Avaliar Pinterest, Bluesky e Mastodon como próxima expansão; não são conectores desta entrega.

Ter aplicativo, credenciais, solicitação enviada e publicação confirmada são estados distintos. Esta entrega não implementa mensagens privadas, pesquisa de tendências, todas as métricas de todas as redes ou publicação em perfis pessoais LinkedIn.

## Implementação

- Threads: OAuth, token longo/renovação, perfil, vídeo, conteúdo e métricas de publicação com `threads_manage_insights`.
- X: OAuth 2.0 confidencial/PKCE S256, renovação, perfil, vídeo segmentado, posts e métricas públicas. Uso pago tem habilitação separada.
- LinkedIn Community Management: Páginas administradas, vídeo segmentado, posts e estatísticas organizacionais.
- Checkpoints de upload; recibo salvo antes de consultas adicionais; resultado final incerto não é reenviado automaticamente.
- Desautorização Threads com HMAC e prazo, restrita ao usuário assinado.
- Migration 0248 amplia provedores/entregas/métricas e agrupamentos até sete redes, preservando isolamento, revogação e exclusão dos dados recebidos das APIs.
- Novas redes aparecem nos painéis admin/cliente e no cofre. Sem aprovação/configuração, conectar e enviar permanecem bloqueados.

## Situação externa

| Serviço | Evidência e pendência |
| --- | --- |
| Facebook / Instagram | Publicação integrada. `read_insights` e `instagram_manage_insights` constavam em análise em 03/12; solicitação não equivale a concessão. Após aprovação, renovar consentimento dos clientes. |
| Threads | Caso de uso no app Meta 1002348522666389; Threads ID 1729144405570750. Permissões prontas para teste. Mostrar segredo exigiu reautenticação da titular. Faltam credencial, piloto e revisão. |
| X | App 33706082, OAuth web confidencial. Credenciais salvas/verificadas no cofre. Último saldo observado US$ 0; nenhuma compra, recarga ou uso pago habilitado. Faltam orçamento/saldo e piloto real. |
| LinkedIn | App 265201065, Página 145550136 verificada. Community Management `Review in progress`, reconfirmado nesta tarefa. Credenciais salvas/verificadas. Faltam aprovação, consentimento e piloto. |
| TikTok | Conector existente. Produção dependia de aprovação; precisa gravação humana do fluxo real com URL/interface para revisão. |
| YouTube | Upload/leitura aprovados, integração existente. Canal ConnectyHub mantido na Buffalo/Pizzaria para testes por decisão do titular. Cada cliente autoriza o próprio canal. |
| WhatsApp | Status, grupos e canais já implementados via UAZAPI. Não confundir com funcionalidade equivalente da API WhatsApp Cloud. |
| Google | Marca/acesso a dados `Verified` revalidados no Google Auth Platform. Projeto gen-lang-client-0089240657, número 989076448907. Ads Basic previamente observado com 15 mil operações/dia. GA4, Search Console, Ads, Merchant, GTM e PageSpeed têm fluxos existentes. OAuth não libera todos os produtos Google. |
| Google Business Profile | **Pedido recebido, protocolo 5-4392000041883**, após confirmação expressa do titular de verificação superior a 60 dias. Google informou aproximadamente 7 a 10 dias úteis. Conector `business.manage` ainda precisa implementação e verificação do escopo após acesso às APIs. Não enviar pedido duplicado. |

## Credenciais, configuração e evidências

X/LinkedIn guardados em `integration_credentials`, escopo plataforma, AES-256-GCM e auditoria `social.app_credentials.imported`. Cópias locais DPAPI CurrentUser preservadas. Nenhum segredo neste documento/Git.

Flags novas desligadas por padrão: `THREADS_OAUTH_ENABLED`, `X_OAUTH_ENABLED`, `LINKEDIN_OAUTH_ENABLED`. Pilotos usam lista exata `<PROVIDER>_OAUTH_ORGANIZATIONS`. X também exige `X_API_CONSUMPTION_ENABLED=true`. Flags não substituem aprovação ou teste real.

Callbacks: `https://www.connectyhub.com.br/api/dashboard/social/{threads|x|linkedin}/callback`. Desautorização Threads: `/api/social/threads/deauthorize`. Exclusão: `/api/social/threads/deletion`, com recibo HMAC sem identificação do usuário e consulta por 30 dias. Instruções: `/privacidade`.

- Base preservada: produção 1059d39bd1b091a44e63c660826ce17230bc16ea; checkout isolado `ConnectyHub-social-expansion`, branch `codex/social-expansion-20261203`.
- 243 testes sociais passaram no conjunto mais reexecuções dos casos alterados; dois preexistentes ignorados. Cobrem assinatura, isolamento, exclusão, PKCE, concessões parciais, resultado incerto e recibos.
- TypeScript aprovado. ESLint sem erros/avisos; biblioteca do lint emitiu diagnóstico interno TSNonNullExpression.
- Backup privado: `/var/backups/connectyhub/manual/social-expansion-20261203/`, schema e dump de tabelas sociais/credenciais cifradas. SHA-256 do dump `eb13d6082fb3497a3fc400707bf71b5ff2a0617bf35b1a40fecc0d61a1eab2ad`.
- Ensaio 0248 com rollback aprovado; aplicação/registro confirmados. `anon` sem execução do agrupamento.
- Deploy/smoke serão registrados após confirmação. Nenhuma publicação externa real enviada nesta implementação.
