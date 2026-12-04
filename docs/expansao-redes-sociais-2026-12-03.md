# Expansão social — 03/12/2026

## Plano e limite da entrega

1. Preservar Facebook, Instagram, YouTube, TikTok e WhatsApp existentes.
2. Acrescentar **Threads** (chamado de Trends no pedido), X e LinkedIn ao fluxo de conexão, seleção de contas, revisão, fila, conteúdo e métricas. **Decisão posterior do titular: X exclusivo do admin próprio, sem oferta a clientes.**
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
- Threads/LinkedIn aparecem nos painéis admin/cliente e no cofre. Sem aprovação/configuração, aparecem como Em breve e conectar/enviar permanecem bloqueados. X aparece apenas no painel administrativo e exige organização interna no servidor.

## Situação externa

| Serviço | Evidência e pendência |
| --- | --- |
| Facebook / Instagram | Publicação integrada. `read_insights` e `instagram_manage_insights` constavam em análise em 03/12; solicitação não equivale a concessão. Após aprovação, renovar consentimento dos clientes. |
| Threads | Caso de uso no app Meta 1002348522666389; Threads ID 1729144405570750. Permissões prontas para teste. Reautenticação concluída; ID/segredo salvos e verificados como cifrados no cofre. Piloto de publicação/métricas habilitado só na ConnectyHub Interno. Consentimento de @connectyhub.ai e vídeo de teste autorizados. Correção de precisão do identificador publicada. Falha de troca por token longo resolvida após cadastrar e aceitar @connectyhub.ai como Threads Tester. OAuth concluído, três permissões concedidas e tokens cifrados; **vídeo publicado e métricas confirmadas**. Piloto homologado da própria conta. Falta revisão para acesso de clientes sem papel no app. |
| X | App 33706082, OAuth web confidencial. Credenciais salvas/verificadas no cofre. Pagamento concluído manualmente pelo titular e saldo US$ 5 confirmado no console; teto mensal US$ 5, recarga automática desligada. Liberação restrita à organização ConnectyHub Interno para testes; OAuth da @ConnectyHub autorizado, conexão e concessões confirmadas; **vídeo publicado e métricas públicas validadas**. Liberação comercial de outras empresas ainda não realizada. O orçamento autorizado é somente para testes. |
| LinkedIn | App 265201065, Página 145550136 verificada. Community Management `Review in progress`, reconfirmado nesta tarefa. Credenciais salvas/verificadas. Faltam aprovação, consentimento e piloto. |
| TikTok | Conector existente. Produção dependia de aprovação; precisa gravação humana do fluxo real com URL/interface para revisão. |
| YouTube | Upload/leitura aprovados, integração existente. Canal ConnectyHub mantido na Buffalo/Pizzaria para testes por decisão do titular. Cada cliente autoriza o próprio canal. |
| WhatsApp | Status, grupos e canais já implementados via UAZAPI. Não confundir com funcionalidade equivalente da API WhatsApp Cloud. |
| Google | Marca/acesso a dados `Verified` revalidados no Google Auth Platform. Projeto gen-lang-client-0089240657, número 989076448907. Ads Basic previamente observado com 15 mil operações/dia. GA4, Search Console, Ads, Merchant, GTM e PageSpeed têm fluxos existentes. OAuth não libera todos os produtos Google. |
| Google Business Profile | **Pedido recebido, protocolo 5-4392000041883**, após confirmação expressa do titular de verificação superior a 60 dias. Google informou aproximadamente 7 a 10 dias úteis. Conector `business.manage` ainda precisa implementação e verificação do escopo após acesso às APIs. Não enviar pedido duplicado. |

## Credenciais, configuração e evidências

X/LinkedIn guardados em `integration_credentials`, escopo plataforma, AES-256-GCM e auditoria `social.app_credentials.imported`. Cópias locais DPAPI CurrentUser preservadas. Nenhum segredo neste documento/Git.

Flags desligadas por padrão: `THREADS_OAUTH_ENABLED`, `TIKTOK_OAUTH_ENABLED`, `X_OAUTH_ENABLED`, `LINKEDIN_OAUTH_ENABLED`. Pilotos usam lista exata `<PROVIDER>_OAUTH_ORGANIZATIONS`. X também exige `X_API_CONSUMPTION_ENABLED=true` e correspondência exata com `X_ADMIN_ORGANIZATION_ID`; não pode ser habilitado para clientes por flag global. TikTok mantém somente Interno/Buffalo como pilotos. Flags não substituem aprovação ou teste real. Release 7813f763 publicou essa regra às 23h22 BRT; 94 testes, build e sessão real Luna conferidos.

Callbacks: `https://www.connectyhub.com.br/api/dashboard/social/{threads|x|linkedin}/callback`. Desautorização Threads: `/api/social/threads/deauthorize`. Exclusão: `/api/social/threads/deletion`, com recibo HMAC sem identificação do usuário e consulta por 30 dias. Instruções: `/privacidade`.

- Base preservada: produção 1059d39bd1b091a44e63c660826ce17230bc16ea; checkout isolado `ConnectyHub-social-expansion`, branch `codex/social-expansion-20261203`.
- 244 testes sociais passaram na execução integral; dois preexistentes ignorados (49 arquivos aprovados, um ignorado). Cobrem assinatura, isolamento, exclusão, PKCE, concessões parciais, resultado incerto e recibos.
- TypeScript aprovado. ESLint sem erros/avisos; biblioteca do lint emitiu diagnóstico interno TSNonNullExpression.
- Backup privado: `/var/backups/connectyhub/manual/social-expansion-20261203/`, schema e dump de tabelas sociais/credenciais cifradas. SHA-256 do dump `eb13d6082fb3497a3fc400707bf71b5ff2a0617bf35b1a40fecc0d61a1eab2ad`.
- Ensaio 0248 com rollback aprovado; aplicação/registro confirmados. `anon` sem execução do agrupamento.
- Release `1dd96a7607aa109408a00bc65daa6f16e9e63e40` ativa em b/3131, SHA confirmado no HTTPS público; fallback `6bb5e66a702154a8893563b1de684a833e3cc178` em a/3130. Páginas 200, rotas privadas 307/401; Inngest assinado autenticado com 66 funções.
- Interface administrativa conferida em desktop e 390 px, sem erro JS ou transbordamento horizontal observado. Isso não substitui homologação com usuário cliente.
- Vídeo técnico de cinco segundos preparado e envio público ao X expressamente autorizado pelo titular. OAuth concluído e tokens cifrados. Teste 816d66f0-0876-414c-8dc8-81e3eba05b83 aprovado exclusivamente para X; entrega 21023b93-c475-4bf7-873c-1f2beab3a96d publicada em 03/12/2026 às 21h35 BRT, em dois ciclos da fila de cinco minutos. Recibo 2128649251144061262; reprodução visual confirmada no X.
- Post de teste: https://x.com/ConnectyHub/status/2128649251144061262. Métricas recebidas e persistidas às 21h35min49s BRT: visualizações, curtidas, comentários, compartilhamentos e salvamentos (zero no primeiro retorno); alcance, tempo assistido e inscritos não fornecidos, preservados como ausentes.
- O console ainda não havia consolidado o consumo após o teste; não afirmar custo zero. Sem nova recarga nem expansão do orçamento de testes.

## Continuação Threads — 03/12/2026

- Consentimento expresso do titular para perfil, publicação e métricas da @connectyhub.ai e para vídeo técnico público de cinco segundos, legenda “Teste técnico de publicação de vídeo pela ConnectyHub.”. Não repetir pergunta se destinatário, conteúdo e permissões permanecerem iguais.
- Credenciais THREADS_CLIENT_ID e THREADS_CLIENT_SECRET salvas pelo painel de manutenção; envelopes v1 cifrados confirmados no banco. Nenhum segredo em Git/documentação.
- Piloto por organização: THREADS_OAUTH_ORGANIZATIONS e THREADS_INSIGHTS_OAUTH_ORGANIZATIONS = ConnectyHub Interno; ambas flags globais false. Backup privado production-before-threads-pilot.env preservado. Endpoint público de exclusão rejeitou assinatura inválida com HTTP 400, sem apagar dados.
- OAuth inicial consumiu a tentativa, mas retornou connection=error e não gravou conexão. Identificadores numéricos Threads excedem a precisão segura do JavaScript. Correção preserva o texto original do user_id e mantém comparação de identidade; diagnóstico registra apenas etapas e códigos numéricos, nunca tokens/URLs/payloads. Endpoint atualizado para graph.threads.com.
- Referências oficiais: [troca OAuth](https://developers.facebook.com/documentation/threads/get-started/get-access-tokens-and-permissions), [inspeção de token](https://developers.facebook.com/documentation/threads/troubleshooting/debug-access-token), [perfil](https://developers.facebook.com/documentation/threads/threads-profiles). Correção coberta por regressão com identificador 17 dígitos e rejeição de outra identidade; teste no Node 24 da VPS confirmou preservação.
- 319 testes sociais passaram, dois ignorados (61 arquivos aprovados, um ignorado); TypeScript e ESLint aprovados após ajuste da tipagem opcional do reviver. Build aprovado e release 3eaba714761ad1b9617e2fa5036ea1803b291cf7 ativada em b/3131 às 22h04 BRT; fallback 1dd96a76 em a/3130. Smoke da candidata aprovado (200/307/401, exclusão inválida 400, Inngest autenticado/66 funções, flags restritas ao piloto); SHA HTTPS público confirmado.
- Meta App Review 1123065153928058 permanece Review in progress para read_insights e instagram_manage_insights; solicitações existentes aprovadas/renovadas separadas. Threads consta Ready for testing; Add to App Review desabilitado. Testes podem levar até 24h para aparecer e valem 30 dias, segundo o painel. Não afirmar que Threads foi submetido.

### Material para a revisão Threads

Escopo do pedido: empresas autorizam sua própria conta, enviam um vídeo, revisam a legenda e os destinos e aprovam a publicação. O sistema registra o recibo e consulta as métricas do conteúdo autorizado. Solicitar apenas `threads_basic`, `threads_content_publish` e `threads_manage_insights` nesta fase; permissões de respostas, pesquisa, menções e descoberta dependem de funcionalidades futuras demonstráveis.

Roteiro da demonstração real: entrar no painel da empresa → Redes sociais / Contas conectadas → Threads → autorizar perfil/publicação/métricas → conferir a conta → Publicações → enviar vídeo → selecionar apenas Threads → revisar legenda e conta → aprovar → aguardar a fila → abrir o link publicado → consultar métricas → mostrar o controle de desconexão sem remover o piloto. A gravação deve mostrar URL e interface reais, sem exibir credenciais, tokens ou dados de outras empresas.

Pré-condições para envio: piloto externo confirmado, testes contabilizados pela Meta e botão de revisão disponível. Incluir o recibo/link real e instruções de acesso do revisor pelo canal privado apropriado; nunca inserir senhas neste documento. Este roteiro preparado não equivale a formulário enviado ou acesso avançado aprovado.

- Repetição real após a atualização: callback retornou erro, com diagnóstico token_exchange / token_extend / HTTP 400 / código 100. A primeira hipótese de precisão não explica esta recusa do token longo; não afirmar OAuth corrigido/homologado. A conta não aparece como Threads Tester. [Documentação oficial](https://developers.facebook.com/documentation/threads/get-started) exige convite e aceite do testador antes da revisão. Convite preparado para a própria @connectyhub.ai; atribuição aguardando confirmação específica. Vídeo de cinco segundos validado na UI, exclusivamente Threads e legenda aprovada; nenhum envio externo Threads concluído até este ponto.

- Convite de Threads Tester e termos aceitos com autorização expressa. OAuth concluído às 22h09min12s BRT: perfil 30747042591562436, permissões threads_basic / threads_content_publish / threads_manage_insights, tokens v1 cifrados. UI Conectada e permissão de estatísticas registrada. A ausência do papel de testador foi o bloqueio observado da troca por token longo, resolvido sem relaxar comparações de identidade.
- Vídeo técnico de cinco segundos aprovado no fluxo normal às 22h09min37s BRT, apenas Threads, legenda autorizada. Post interno 1e8e10bd-abb1-4d18-8838-3b15e0428e68; entrega c5b25fe3-4957-4019-a5b7-ba6d19cd8452. Aguardando processamento e recibo externo.

- Primeiro ciclo da fila às 22h10 BRT: Threads aceitou a criação da mídia 17892112734622601; entrega em processing, sem erro. Às 22h11 BRT, Add to App Review continuava desabilitado e o contador de chamadas ainda estava em zero; não interpretar esse atraso do painel como falha das chamadas já confirmadas.


### Resultado confirmado do piloto Threads

- Publicação externa concluída em **03/12/2026 às 22h15min11s BRT**, em dois ciclos normais da fila. Recibo **17992365141109054**, entrega `c5b25fe3-4957-4019-a5b7-ba6d19cd8452` publicada, sem erro e sem repetição do envio.
- [Vídeo público na @connectyhub.ai](https://www.threads.com/@connectyhub.ai/post/DggffKpCseb): legenda aprovada e reprodução visual do vídeo ConnectyHub + Threads confirmadas. UI da plataforma marcou Publicada e exibiu o link correto.
- Métricas consultadas às **22h15min36s BRT** e persistidas no cache às 22h15min37s: visualizações, curtidas, comentários e compartilhamentos, todos zero no primeiro retorno; nenhuma permissão pendente. Alcance, salvamentos, interações próprias da rede, tempo assistido e inscritos não informados, preservados como ausentes. Não afirmar que todas as métricas da rede foram implementadas.
- **Atualização de estado:** este resultado encerra as pendências de OAuth/publicação/métricas do piloto registradas acima. A falta de testador foi corrigida. Mantêm-se flags globais desligadas e apenas ConnectyHub Interno habilitada, enquanto a revisão de acesso avançado não é concluída.
- Material de revisão preparado; botão Add to App Review permaneceu desabilitado na conferência das 22h11 BRT. Não há protocolo de submissão Threads. Aguardar contabilização dos testes (painel informa até 24h), revisar a disponibilidade de envio e fornecer demonstração real. Não cancelar a revisão Facebook/Instagram em curso para tentar liberar esse botão.
- Limite de interface observado durante o piloto: a entrega processing não apareceu nas seleções Agendado ou Rascunhos; o cartão apareceu corretamente em Publicado após o recibo. Acompanhar a exposição de envios em andamento como melhoria de interface separada, sem reenviar conteúdo aprovado.
