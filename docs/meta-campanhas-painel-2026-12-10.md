# Campanhas e diagnóstico do número — 10/12/2026

## Implementação

- Grade responsiva de até quatro cartões por linha, mantendo os seis contadores, progresso, revisão, acompanhamento, pausa/cancelamento e exportação.
- Busca por nome/modelo e filtro de situação no histórico completo da organização. RPC privada com páginas de 12; contadores agregam apenas destinatários dessas campanhas. A consulta anterior de relatórios mantém seu limite explícito de 50.
- Atualização: 5 s enquanto envia, 1 min quando agendada para mais tarde ou nos primeiros 15 min após terminar, 5 min até 24 h da última alteração da campanha e depois somente manual/ao voltar à aba. Retomada automática pausada: 30 s. Aba oculta interrompe a consulta; erros têm espera progressiva. Recibos por webhook continuam independentes.
- A atualização geral de 30 s fica na aba de conversas. As outras abas carregam ao abrir e após ações.
- Recibo novo de falha 131048 pausa somente a campanha que possui a chave da mensagem, antes ou depois da vinculação ao destinatário. Desativa retomada automática e preserva pendentes; o worker já relê o estado antes de cada envio. Uma solicitação em voo pode terminar. Não reenvia falhas e não reclassifica histórico. 131049 continua individual.
- Meus números: qualidade, limite oficial atual (whatsapp_business_manager_messaging_limit), condição de envio, perfil, estatísticas de 7/30 dias e links. Leitura por seção, cache privado por organização/número/credencial por 10 min e reserva para evitar consultas concorrentes. Campo indisponível não vira zero; falhas parciais são indicadas.

## Limites explícitos

Não é uma reprodução integral do WhatsApp Manager. Histórico anterior de qualidade/limite, edição de regras automáticas, edição do perfil e gestão dos links continuam na Meta. Estatísticas de chamadas e gráficos históricos de qualidade não foram integrados nesta etapa. Custos da Meta são aproximados e em moeda retornada pela conta; não equivalem à carteira da ConnectyHub. O limite oficial é compartilhável no portfólio e não é saldo restante calculado por nós.

## Validação local

34 testes de banco, pausa, cache, projeção, paginação, polling e regressões passaram. 18 verificações de navegação/relógio simulado com 150 campanhas e 46 verificações existentes de revisão/acompanhamento passaram; painel de informações conferido em desktop e celular. TypeScript e lint selecionado passaram. Não houve envio real de teste.

## Publicação

Release `52c8232906dcd9327d8c6a3a7795a8f3e1ad22f5` publicada e conferida no domínio em 10/12/2026. Migrations 0273–0275 aplicadas e registradas; backup de esquema em `/opt/connectyhub/app/backups/meta-number-health-20261210/schema-before.sql`. Ensaio transacional anterior preservou as campanhas existentes. Verificação da candidata e domínio: saúde, páginas, 20 assets, endpoints privados com 401 e Inngest autenticado com 71 funções.

Sessão autenticada do Ivan: cartões compactos, pesquisa por “Lista 02” retornando uma campanha, filtro Concluídas com duas campanhas, atualização a cada 5 minutos, diagnóstico com qualidade elevada, limite 250 e condição bloqueada. Sem reenvio de mensagens. Ajuste adicional `a0bf794c6a130c3f0034757450411fc02f528493` publicado no slot b/3131 às 12h25; slot a mantém `52c82329` para rollback. Candidata e domínio passaram na mesma verificação. UI autenticada confirmou 1.544 recebidas no período de 7 dias às 12h25, saída 253/252, duas campanhas e consulta periódica a cada 5 min.

## Conferência real antes da ativação

Leituras autorizadas da Graph API em 10/12 às 11h33–11h36 (Brasília), sem mensagens: qualidade GREEN, limite TIER_250 e can_send_message BLOCKED. Health informou 141012/141015 (limite de conversas atingido), 141010 (verificação comercial pendente), além de avisos separados sobre SIP e nome de exibição. A qualidade elevada não explicava nem descartava o bloqueio por capacidade.

Perfil retornou campos esperados, estatísticas de saída/entrada e pricing_analytics retornaram pontos reais em BRL; links retornaram lista vazia. Corrigida a sintaxe de dimensions da consulta de custos após resposta 100. Nenhuma consulta fictícia foi registrada como envio ou cobrança.

## Estatísticas e custo desta conta

Conferência real da tela às 12h03: saída 253/252 no período exibido; resultados aproximados da Meta não são os contadores por campanha. A projeção de entrada foi corrigida para preservar `received` (o retorno não usa `sent` para recebidas), com teste da resposta real e verificação visual local.

A consulta de pricing sem métrica explícita retornou volume e moeda BRL, mas não custo. Solicitar explicitamente `metric_types(COST,VOLUME)` retornou erro 10/subcódigo 2388184: “Custo não disponível”, orientando consultar o parceiro de cobrança desta conta. Não calcular custo inventado nem tratar a ausência como zero. O painel mantém “Não informado” quando esse campo não vier. A indicação da Meta não altera por si só a configuração de cobrança da plataforma. Referência do parâmetro: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/pricing_analytics/.

## Capacidade compartilhada da conta — complemento

Quadro no topo de Campanhas com teto oficial, utilizado, aguardando confirmação, disponibilidade e motivos/códigos. Agrupa os números pelo BUSINESS da Meta; múltiplas WABAs do mesmo portfólio não recebem franquias separadas. Contas diferentes não são somadas. Identidade ausente não vira conta confirmada nem saldo positivo.

API de limite informa o teto, não o saldo restante. Disponibilidade zero quando a Meta declara capacidade atingida (141012/141015) ou bloqueio da empresa; demais saldos são estimativas explicitadas. A contagem local deduplica destinatários entre números, usa recibos de entrega/leitura, janela móvel de 24h, exclui falhas, mensagens dentro de atendimento conhecido e recibos de gratuidade; separa envios incertos/sem confirmação. Recibos atrasados, aliases e envios fora da plataforma podem divergir do total Meta. A estimativa nunca autoriza envio ou substitui a decisão do provedor.

Consumo é agregado pela RPC privada 0276 no mesmo carregamento adaptativo das campanhas. Diagnóstico Graph reutiliza cache de 10 min; nenhum timer novo ou envio foi criado. UI apresenta horário das duas fontes. Migration 0276 aplicada e registrada em produção após ensaio BEGIN/ROLLBACK; backup `backups/meta-number-health-20261210/schema-before-capacity.sql`. Acesso direto da role authenticated negado. Serviço real conferido às 13h06: uma conta comercial identificada, teto 250, limite atingido, 252 destinatários observados, 1 pendente, disponível 0, sem erros, consulta em 919 ms. Complemento publicado às 13h24 na release `f014e53a545c3a4bca46c5c51946817d49706972`, slot a/3130; b/3131 preserva `a0bf794c` para rollback. Conferência autenticada às 13h25 no painel do Ivan: teto 250, utilizado ≥250/limite atingido, 1 aguardando confirmação, disponível 0, qualidade elevada e códigos 141012/141015/141010 visíveis no topo de Campanhas. Duas campanhas preservadas, atualização de 5 min. Candidata e domínio passaram nas verificações de saúde/versão, páginas, 20 assets, endpoints privados 401 e Inngest autenticado com 71 funções. Doze testes relevantes, TypeScript, lint selecionado e build passaram; cenários visuais de 250 menos 10 igual a 240, bloqueio, identidade ausente e celular conferidos. Nenhuma mensagem enviada ou reenviada.

Leitura real às 12h55/12h56: qualidade GREEN, TIER_250, BLOCKED, 141012/141015 e verificação comercial pendente 141010. Fonte: https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits.

## Indicador compacto e previsão — ajuste de 10/12

A pedido do titular, banner substituído por relógio e disponível/teto ao lado de Nova campanha. Hover/foco abre os detalhes; clique/toque também funciona, Escape e botão Fechar dispensam. Motivos técnicos ficam em seção expansível. Cada conta mantém seu indicador; limite não é duplicado por telefone.

O detalhe explica 24h móveis, não renovação à meia-noite. `nextObservedReleaseAt` já retornado pela RPC 0276 passa pelo serviço e alimenta contagem regressiva local de próxima redução estimada do uso. Não equivale a reset de todo o teto nem garante fim de outras restrições; limite pode continuar esgotado após a primeira redução. Sem identidade/histórico/atualização confiável, não inventar horário. Quando a previsão vence, informar horário alcançado e aguardar atualização normal, sem alterar saldo/bloqueio no navegador. Timer de 1s somente com popover montado, sem novas chamadas à VPS.

Verificação local: posição junto ao botão, altura ≤40px/largura <160px, detalhes inicialmente ocultos, hover, teclado/Escape, toque, relógio, previsão vencida/ausente e celular sem overflow. TypeScript, lint selecionado e três testes existentes de capacidade/banco/agrupamento passaram. A versão publicada da loja `ea61f76f` foi incorporada sem alterações para preservar o trabalho paralelo. Release `dee8335bb6e85ef585836228b037b733f3f76cf3` publicada em a/3130 às 14h25, com `ea61f76f` preservada em b/3131 para rollback; ajuste adicional de largura do título e altura do popover no celular conferido; sem migration adicional ou envio de mensagens.

Candidata e domínio passaram na conferência de saúde/versão, páginas, 20 assets, endpoints privados 401 e Inngest autenticado/71 funções. Build, TypeScript e 162 páginas concluídos. Painel do Ivan conferido às 14h27 via acesso administrativo: indicador 0/250 junto de Nova campanha, sem banner, duas campanhas preservadas; detalhe explica janela móvel e mostra próxima redução estimada em 10/12 às 18:45:37 (horário local), cerca de 4h18min no momento da leitura. Essa previsão é uma saída do histórico observado, não promessa de desbloqueio nem renovação de todo o limite. Contador avança localmente; fechar restaura a lista compacta.
