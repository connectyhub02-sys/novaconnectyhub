# Modelos em duas etapas e auditoria de relatórios — 07/12/2026

## Alterações desta rodada

Editor compartilhado cliente/admin em duas etapas. Conteúdo: identificação, formato, imagens/carrossel ou perguntas da pesquisa. Mensagem e envio: corpo, variáveis/exemplos, assinatura, ações e aprovação. Autenticação mantém texto padronizado e suas configurações na segunda etapa. Avançar valida o conteúdo; voltar preserva estado e imagens. Apenas o envio final chama criação. Prévia fixa no desktop; no celular, botão abre diálogo, sem repetir o telefone inteiro ao fim do formulário. Azul preservado.

Cobrança direta Meta fica em uma linha pequena junto ao botão no cabeçalho, próximo de Meus números. Estado sem cartão continua visível, e o bloqueio de envio existente permanece no servidor. Marca Meta no título/canal oficial; símbolo ConnectyHub no canal próprio.

Campanhas: download CSV UTF-8 com nome/telefone, importação de cabeçalho, colunas em qualquer ordem, nomes entre aspas, telefones normalizados e validação de linhas/duplicatas. TXT e CSV antigos só com telefones continuam aceitos. Até 300 KB e 10.000 linhas. Excel precisa salvar como CSV UTF-8; não é leitor de XLSX. Nome opcional fica na lista/exportação da campanha, sem substituir variáveis automaticamente nem sobrescrever o CRM. Migration 0255 acrescenta recipient_name e RPC transacional; nomes fazem parte da chave de idempotência. A fila e o contrato legado são preservados.

Relatórios: barras, distribuição em rosca, tabela comparativa, filtro por campanha e número remetente. Respostas de pesquisa/lista passam a filtrar também campanha e exportam IDs de campanha e remetente. Há indicação dos limites reais. Resumo atual cobre as últimas 50 campanhas da empresa, não todo o histórico. As respostas possuem paginação e exportação até 10.000 registros por recorte; não são silenciosamente truncadas.

## Resultado da auditoria: não existem todos os relatórios da Meta no painel

| Pergunta | Evidência atual / limite |
| --- | --- |
| Quantas receberam ou leram? | Recibos sent/delivered/read/failed persistidos e reconciliados. Campanhas agregam estado por destinatário; CSV individual disponível. Leitura não confirmada não significa não leitura. |
| Visualização de cada imagem/carrossel? | Não há medição por imagem. O recibo se refere à mensagem. Não declarar impressão de cada cartão. |
| Quem respondeu à pesquisa e o que respondeu? | Flows concluídos: flow_token identifica envio; definição salva transforma respostas em perguntas/valores legíveis. Organização, número, contato, mensagem, campanha quando comprovada, data e respostas persistidos. Tabela e CSV disponíveis. Não mede abertura, abandono ou cada campo durante preenchimento. |
| Quem escolheu uma opção da lista? | list_reply/context identifica mensagem e opção salva. Persistência, atendimento/CRM e relatório existentes. |
| Quantos tocaram Quero conhecer/Sair da lista? | Respostas rápidas recebidas são armazenadas como mensagem/texto; SAIR bloqueia próximos envios. Ainda não há ledger por botão/campanha/cartão. Webhook atual não preserva context/payload de botão na mensagem armazenada; portanto histórico de texto não comprova clique nem origem. Não fabricar atribuição retrospectiva. |
| Cliques em links? | Botões URL usam UUID por envio em /w e tabela whatsapp_outbound_links (official_message_id, click_count, last_clicked_at). Evento intelligence_events e vínculo de lead quando resolvido. Ainda não expostos no relatório de campanhas. Exclui alguns previews/bots via cabeçalho, mas contagem de acessos não prova pessoas únicas; links encaminhados podem atribuir acesso ao envio original. |
| IP/localização? | /w chama RPC só com p_link. Não armazena IP, user-agent ou geolocalização neste caminho. Clique no WhatsApp não fornece IP/GPS da pessoa. Geolocalização aproximada por IP exigiria implementação e não equivaleria à posição exata. |
| Site depois do clique? | Redirecionamento termina no destino. Há infraestrutura separada de tracking/Loja Onipresente, mas não existe prova de atribuição automática de qualquer site externo à campanha oficial. Requer instrumentação no site, identificação permitida e eventos vinculados; não coletado universalmente. |
| Interação com agente? | Pipeline oficial arquiva entrada/saída, mas explicitamente não inicia IA; coexistência deixa resposta ao atendimento QR para evitar duplicação. Não há funil consolidado campanha → IA → conversão nem decisão de atribuição entre várias campanhas. |
| Tudo no arquivo do lead? | archive_meta_whatsapp_message vincula lead por organização/telefone confirmado, cria conversa por remetente+contato e arquiva texto/tipo/status/official_message_id. Pesquisas legíveis entram no texto; demais estruturas ficam nas tabelas oficiais. Campanha não é copiada integralmente ao payload do arquivo. Não afirmar que todos os dados de jornada estão no dossiê. |
| Vários números? | Mensagens/respostas são separadas por organização e phone_number_id; filtros da UI e exportação agora refletem essa separação. Mesmo lead pode ter conversas distintas por remetente. |
| Todos os dados pessoais? | Apenas identidade/contato disponibilizados, mensagens e respostas enviadas. Não extrai localização, email ou outros dados só porque houve clique. |

## Próxima implementação para o relatório completo

1. Ledger de interações com organização, remetente, lead, campanha, outbound/inbound IDs, botão/cartão e origem de atribuição; validar contexto e idempotência. Diferenciar texto digitado de clique. Opt-out permanece independente e prioritário.
2. Expor cliques já registrados e respostas rápidas por campanha; separar eventos, destinatários únicos, acessos repetidos e origem não confirmada.
3. Agregação de pesquisas por pergunta/opção, respondentes distintos e período. Total de respostas e exportação já estão disponíveis; total de respostas não equivale a pessoas únicas. Não misturar perguntas diferentes só por título igual.
4. Conectar atendimento/IA e jornada do site quando houver vínculo verificável. Definir janela/modelo de atribuição, retenção e controles de coleta. Não atribuir automaticamente toda conversa futura à última campanha.
5. Integrar analytics agregados da Meta (mensagens, modelos, preços/custos, cliques conforme elegibilidade), paginação completa e séries temporais. Números agregados da Meta não são identificação individual dos visitantes.

Não foram ativados analytics irreversíveis, coletores de IP, geolocalização ou tracking em sites de terceiros nesta rodada.

## Fontes primárias conferidas

- [Meta Analytics](https://developers.facebook.com/documentation/business-messaging/whatsapp/analytics): métricas de mensagens/modelos/preços; cliques de URL e respostas rápidas, incluindo contas únicas para URLs. Template analytics depende de habilitação por WABA e, após confirmada, não pode ser desativada. Lookback de modelos é 90 dias; mensagens/preços é um ano. conversation_analytics está depreciado/inutilizável a partir de novembro de 2026. Não ativado nesta tarefa.
- [Messages webhooks](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages): entradas e recibos, identificadores/contato conforme disponibilidade. Lacuna adicional registrada: webhook local depende de message.from (telefone); suporte a BSUID/username sem telefone precisa ser implementado antes de alegar cobertura completa.
- [Mensagens interativas](https://developers.facebook.com/docs/whatsapp/guides/interactive-messages): localização é compartilhada deliberadamente pela pessoa; não acompanha automaticamente um clique em resposta rápida.

## Validação

24 verificações de navegador local com componentes reais e dados simulados: navegação, estado preservado, imagens ausentes, upload múltiplo, submissão simulada, autenticação, 390/320 px, prévia móvel, filtro por remetente, download e reimportação. Testes de parser, transação PostgreSQL/PGlite, idempotência, isolamento e autorização dos relatórios. Publicação/homologação externa registradas no estado operacional; testes simulados não comprovam entrega, aprovação Meta ou respostas reais.

## Publicação verificada

Release `7bbc6a43e37356425203aef074f8700d2f80358a` publicada na VPS em b/3131, com health público correspondente. Fallback `1da0e5a54446ee71a3a14b2d2582c2c6aa2d5df2` saudável em a/3130. Migration 0255 aplicada e registrada atomicamente após ensaio reversível; RLS e permissões da RPC conferidos. Build de 150 páginas, TypeScript/ESLint, 63 testes distintos em 14 arquivos e smokes da candidata/público passaram; Inngest assinado retornou 68 funções.

Conferência autenticada no painel do Ivan: novo cabeçalho, avanço/retorno das etapas, relatório carregado sem erro, download oferecido na nova campanha e prévia móvel em diálogo. Nenhum modelo submetido ou mensagem/campanha enviada. O rascunho anterior do usuário permaneceu intacto em sua aba; o formulário de conferência foi cancelado. Não havia respostas reais de pesquisa/lista no banco consultado: persistência foi testada com dados simulados, mas entrega e resposta reais dependem de homologação posterior.
