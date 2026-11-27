# Recursos aprovados: clientes e administrativo — 27/11/2026

Solicitação de Magno: verificar aprovação versus disponibilidade na ConnectyHub e liberar recursos de Meta, YouTube, Analytics e Google Ads. TikTok excluído desta implementação. Base da produção conferida: `688bdb006a34d6f17134887ad927149957eba5a6`.

## Situação verificada

| Recurso | Cliente | Administrativo | Pendências reais |
| --- | --- | --- | --- |
| Facebook/Instagram: publicação e agendamento | Editor e calendário unificados existentes | Mesmo editor e calendário, operação própria conectada | Cada empresa precisa conceder os escopos de publicação; conexões antigas não recebem permissões novas automaticamente |
| Meta: mensagens/comentários | Caixa de entrada e configuração por canal existentes | Caixa de entrada existente; acrescentado preparo separado do Facebook | Ativação por empresa/canal, diagnóstico, eventos e janela de resposta continuam obrigatórios; operação própria estava sem ativação por canal no início |
| Meta Ads | Consulta e operações já implementadas, conforme conexão e função do usuário | Operação própria conectada | Depende de conta de anúncios, autorização e regras da conta; não foi criada ou ativada campanha nesta auditoria |
| Insights orgânicos Meta | Não pode ser considerado liberado para todos os clientes | Grants do titular não comprovam acesso externo | Nova revisão `read_insights`/`instagram_manage_insights` ainda não enviada |
| YouTube | Conectar, publicar vídeos, agendar e acompanhar entregas existentes | Mesmo fluxo disponível, conexão própria ainda necessária | Duas organizações já têm conexão e há cinco entregas publicadas registradas; isso não substitui teste de envio novo |
| Google Ads | Página existente agora acessível pelo menu Divulgação | Corrigidos contexto da organização interna e acesso aos controles de sincronização/análise | Sincronização de métricas da conta própria retorna `REQUESTED_METRICS_FOR_MANAGER`: selecionar/vincular conta anunciante. Criar campanha pela API ainda não implementado; link explícito abre Google Ads. ID de conversão não configurado |
| Google Analytics | Nova página em Divulgação, seletor GA4 e relatórios da empresa | Relatório próprio já funcionava e foi preservado | Gestor precisa conectar Google com `analytics.readonly` e selecionar uma propriedade autorizada; coleta depende da instalação e consentimento da tag |
| Search Console | Leitura do tráfego orgânico pelo módulo Google existente | Consulta real observada | Exige site verificado e acesso da conta; não publica conteúdo nem garante indexação |

Google OAuth estava em produção, externo, com marca e escopos sensíveis verificados. Ads API em Exploração permite 2.880 operações/dia de produção; ampliação para Básico não foi solicitada. Ver [consulta dos portais](aprovacoes-apps-2026-11-27.md).

Facebook Login externo `1530551425223156` conferido diretamente no portal: inclui as permissões aprovadas de publicação, comentários, mensagens, anúncios e leads. A lista de cinco permissões em `META_ENABLED_PERMISSIONS` é antiga, mas o OAuth usa `config_id`, não essa lista; o callback registra os grants efetivamente concedidos. A Meta informa que permissões apenas em acesso padrão são solicitadas somente a pessoas com função no aplicativo. Não foi necessário expandir nem editar a configuração. Conexões antigas devem ser renovadas pelos respectivos gestores. Fonte: https://developers.facebook.com/apps/1002348522666389/business-login/configurations/?business_id=293619797157346

## Alterações

- Google Ads e Analytics incluídos no menu dos clientes.
- Analytics usa exclusivamente o refresh token da empresa conectada; lista propriedades acessíveis para owner/admin, salva escolha validada pela API Google e entrega aos membros somente a propriedade escolhida. Não usa a conta de serviço ou grant da plataforma como alternativa. Relatórios: últimos 30 dias, páginas, origens e tempo real, com indisponibilidade parcial explícita.
- APIs de tráfego reconhecem a organização interna do administrador, mantendo a rejeição de empresas alheias. Controles de plano, cobrança, contrato e função preservados.
- Credenciais compartilhadas de aplicativo continuam disponíveis; tokens e ativos de uma conta deixam de ser herdados como fallback por outra empresa nos leitores de tráfego/sincronização.
- Preparo de Instagram no administrativo preserva canais Facebook já ativos. Novo controle separado para Facebook; resultado informa canais prontos e bloqueados. A publicação da interface não ativa agentes nem canais automaticamente.
- Botão Google de campanha indisponível substituído pelo link honesto “Criar no Google Ads”. Análise de IA administrativa recebe a organização interna, sem executar geração paga como teste.

## Validação

- 103 testes em 15 arquivos: Analytics/rota, isolamento de credenciais, acesso admin e cliente, políticas de envio Meta, publicação, seleção Google, tag, menus e relatório de plataforma. TypeScript e lint dos arquivos alterados aprovados.
- Código novo de Analytics executado somente para leitura na VPS com o grant próprio: quatro propriedades retornadas; propriedade ConnectyHub `478860449` consultada, 11 visitantes, 28 sessões, 32 visualizações, quatro páginas e duas origens na consulta. Nenhuma propriedade gravada como parte do teste.
- Antes da publicação: Chrome autenticado confirmou Meta próprio, relatório GA4 e conexão Google Ads (4/5 diagnósticos; falta ID de conversão). Nova sessão de usuário comum não foi validada no navegador: o controle automático de segurança rejeitou a navegação pelo link de acesso gerado. Sem tentativa de contornar o bloqueio. Testes de autorização da API não equivalem à validação visual autenticada de cliente.
- Sem post, mensagem, campanha, gasto de anúncio, compra, migração, troca de permissões OAuth ou ativação de automação usados como teste.

## Preparação operacional da conta própria

- Agente `Assistente ConnectyHub` encontrado pausado, com revisão humana; preservado. Nenhum envio Meta pendente para despachar foi encontrado na organização interna.
- Eventos `messages` e `messaging_postbacks` confirmados pela API Meta, preservando os campos `feed` e `leadgen` já assinados.
- Instagram Direct/comentários e Facebook Messenger/comentários preparados no painel e conferidos no banco: **quatro canais ready, zero bloqueados**. O preparo do Facebook preservou os dois canais Instagram. O agente permaneceu pausado/com revisão humana; os cinco envios antigos permaneceram os mesmos, sem novo envio nesta operação.
- Diagnóstico atualizado: OAuth, publicação Facebook/Instagram, ativos sociais, mensagens e endpoint de eventos confirmados. Consulta Business Manager retornou código 200/permissão `business_management`; evento `mention` ainda ausente. Esses dois itens não bloquearam os requisitos específicos do atendimento validado. Não foram enviados comentários ou mensagens para homologar a entrega.

## Publicação

- Release **`432493079c8a194cb08b09fa8a4d5026afef9eb4` ativa no slot a** em 27/11/2026, cerca de 11h25 BRT. Anterior `688bdb006a34d6f17134887ad927149957eba5a6` preservada no slot b. Nenhuma migration.
- Build de produção e TypeScript aprovados, 132 páginas geradas. Smoke da candidata e do domínio público: SHA exato, home/login 200, 25 assets 200, páginas protegidas 307, APIs sem sessão 401, Inngest GET assinado autenticado e 62 funções. IndexNow aceito pelo processo de ativação.
- Chrome autenticado mostrou o novo botão Facebook e confirmou quatro canais prontos. Google Ads mostrou “Criar no Google Ads”, botão de IA habilitado, fila própria vazia sem erro de autorização e dados próprios de Search Console. Não foi executada geração paga de IA.
- Sincronização Google administrativa executou e registrou aviso do provedor: conta `5753432299` **ConnectyHub é gerenciadora**. Consulta direta da mesma conta confirmou HTTP 400, `queryError: REQUESTED_METRICS_FOR_MANAGER`. Não considerar sincronização de campanhas própria homologada: escolher/vincular uma conta anunciante é pendência operacional. Leitura de identidade da conta e Search Console funcionam.
- Inventário somente leitura das contas autorizadas: `2801241888` Vision Home (anunciante), `6858645062` Vision Business Group (gerenciadora), `5753432299` ConnectyHub (gerenciadora); `2011480762` retornou 403 na leitura direta. Nenhuma delas foi selecionada automaticamente ou atribuída a outra empresa.
- Navegação para a nova página cliente com a sessão administrativa redirecionou ao admin conforme a política existente; não substitui teste com usuário comum. A limitação de validação visual autenticada de cliente permanece explícita acima.
- Código no checkout `C:/Users/conne/Documents/ConnectyHub-approved-integrations`, branch `codex/approved-integrations-20261127`. Evidência de smoke público em `output/approved-integrations-20261127/production-smoke.json` nesse checkout.

Referências da API: [propriedades GA4](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/accountSummaries/list), [relatórios GA4](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport).
