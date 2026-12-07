# Pesquisas, listas e ações de modelo — 07/12/2026

## Escopo implementado

Editor compartilhado cliente/admin conserva o azul ConnectyHub e acrescenta **Pesquisa** aos formatos Texto, Imagem e Carrossel. Pesquisa usa WhatsApp Flows: 1–5 perguntas, escolha única com 2–10 opções ou resposta escrita, obrigatoriedade configurável, título e botão editáveis. A prévia abre um formulário ilustrativo, sem enviar respostas. O servidor gera Flow JSON 7.3 e envia `flow_json` no botão FLOW ao criar o template. A Meta cria o Flow associado; aprovação e elegibilidade continuam externas. Não é enquete nativa do aplicativo.

Texto/Imagem oferecem até três ações, Carrossel até duas por cartão: resposta rápida, link HTTPS público e telefone com DDI/DDD. Limites por tipo: dois URLs e um telefone. O servidor agrupa ações e respostas rápidas conforme as combinações da Meta; a prévia reflete a ordem enviada. O botão de descadastro mantém o bloqueio de próximos disparos. Carrosséis preservam upload múltiplo, nomes editáveis, ordenação, imagens privadas e reutilização automática.

**Conversa → Lista de opções** permite 1–10 opções, descrição opcional por item, título, botão de abertura e rodapé. A janela de 24 horas é aplicada novamente no servidor e o controle fica indisponível fora dela. Não se usa lista interativa para campanha fora da janela; pesquisas aprovadas podem ser usadas nas campanhas pelo seletor existente.

**Relatórios → O que seus clientes responderam** mostra pesquisas/listas, contato, data e respostas, filtro por tipo e número, paginação e download CSV. Exportação verifica todas as páginas até 10.000 registros, sem truncamento silencioso, e neutraliza fórmulas de planilha. Respostas também são arquivadas em texto legível no atendimento/CRM.

## Persistência e transporte

- Migration `0253_meta_interactive_messages.sql`: vínculos de ações/pesquisas por organização/WABA/nome/idioma; respostas por organização/número/mensagem, com fonte e campanha opcionais. RLS e privilégios exclusivos do service_role.
- Links reutilizam `/w/<uuid>`, `whatsapp_outbound_links` e `record_whatsapp_outbound_click`, agora com proprietário exclusivo: entrega QR, mensagem oficial ou amostra de template. A função conserva eventos anteriores e resolve o lead da mensagem oficial. Nenhum caminho paralelo de rastreamento.
- Destinos são validados/salvos antes da submissão. Templates usam URL dinâmica com UUID de exemplo. No envio, novos UUIDs são persistidos antes da chamada Meta; o usuário não preenche o link novamente na campanha. Se a persistência falha, o transporte não chama a Meta e libera a reserva de cobrança.
- Criação usa request key/hash, evita duplicar resultados incertos, confere nome preexistente e vincula ID/definição retornados. Mudanças posteriores na definição, inclusive no flow_id após a primeira sincronização, bloqueiam a reutilização.
- `nfm_reply.response_json` usa o flow_token do envio; `list_reply` usa o contexto/provider_message_id e o ID da opção. Ambos exigem organização, remetente e destinatário ou alias comprovado correspondentes. Opções/títulos são recuperados da definição salva. Respostas não atribuídas não geram associação inventada.
- Callback duplicado não duplica resposta. Falhas de persistência são recuperáveis por retry do webhook. Campanha removida não impede registrar uma resposta posterior.
- Preferências/opt-out, consentimento, cobrança, assinatura do webhook e registro no CRM seguem os controles existentes. A escolha válida “Sair da lista” também bloqueia os próximos disparos.

## Verificação antes da publicação

129 testes distintos em 21 arquivos passaram: lote de 128 testes e um teste adicional de falha/retentativa do webhook, acompanhado de nova execução dos 13 casos de coexistência. Cobrem política, contrato de transporte, criação/retentativa, vínculo por conta e contato, resposta de lista sem confiar no título recebido, autorização/paginação do relatório, persistência PostgreSQL/PGlite, mídia, carrossel, descadastro, worker, coexistência e histórico. O bloqueio solicitado na lista é salvo antes do relatório, inclusive quando este falha. TypeScript passou. ESLint sem erros. 29 cenários de navegador local passaram, incluindo editor e atendimento reais com HTTP simulado, 390px, formulário ilustrativo, três ações, lista/janela e exportação CSV. Nenhuma chamada real de envio/aprovação nesses testes.

Ensaio da migration na VPS: BEGIN/ROLLBACK, lock_timeout 5s, statement_timeout 30s, número livre, função anterior conferida. Migration 0253 aplicada e registrada atomicamente após o ensaio. RLS ativo; authenticated sem leitura das respostas ou execução do clique; service_role permitido.

## Publicação e conferência em produção

Release **df4d09852aaa31108ce80800758b3859d1ab64cb** ativa em **b/3131**, confirmada pelo health HTTPS público. Fallback **8429c3194fb11b5c6fc41119d8b4036f4ca584db** saudável em **a/3130**. Build Docker/TypeScript concluído com 145 páginas. A construção anterior de 491079dd foi cancelada antes da ativação para incluir a proteção adicional do descadastro.

Smokes da candidata e do endereço público passaram: páginas e 20 assets, redirecionamento das áreas protegidas, APIs privadas recusando acesso anônimo, relatório nos escopos padrão/admin/número, link inválido 404 e mídia privada 401. Inngest GET assinado retornou 200 e 67 funções. Caddy validado/recarregado, IndexNow aceito.

CUA no painel autenticado do Ivan/final 4838 confirmou o formato Pesquisa, campos de perguntas/opções, prévia do formulário e abertura/fechamento, ações Abrir um link e Ligar para um telefone com seus campos, além do relatório e seu estado vazio carregado sem erro. O editor ficou vazio em Pesquisa, somente com as perguntas sugeridas, sem submissão. O envio de lista foi verificado no atendimento local com transporte simulado; não foi enviado a um contato real em produção.

## Limites e homologação

O titular precisa homologar a aprovação e a entrega no WhatsApp usando sua conta. Não foram enviados modelos, mensagens ou campanhas reais durante o desenvolvimento. Flow exige empresa verificada e qualidade do número; a decisão final é da Meta. A disponibilidade na interface não comprova elegibilidade da conta. Não inclui importador/editor genérico de Flows, envio avulso de CTA URL no atendimento, vídeo/PDF nos templates, catálogo, cupom, localização ou demais recursos do inventário. Botão telefone aciona ligação convencional, não chamada WhatsApp.

## Referências oficiais consultadas

- [Componentes e combinações de botões](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components).
- [Carrossel: limite de dois botões, URL, telefone e resposta](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/media-card-carousel-templates).
- [Criação de template com flow_json e envio com flow_token](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/sendingaflow).
- [Listas interativas](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-list-messages/).
