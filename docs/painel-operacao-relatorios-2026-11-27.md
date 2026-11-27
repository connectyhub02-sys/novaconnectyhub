# Painel próprio, CRM e relatórios Google — 27/11/2026

## Alterações publicadas

- Menu **Conexões** restaurado em Operação no administrativo; Meta, WhatsApp, YouTube, TikTok e Google da organização interna. Contas dos clientes continuam em Clientes / Integrações. O menu havia ocultado Contas conectadas ao agrupar Publicações.
- Removida **Minhas compras** somente do admin. O item apontava a uma rota de cliente e voltava ao dashboard. Clientes mantêm suas compras.
- **CRM do lead** ao lado de Assumir / Detalhes / Conta no atendimento WhatsApp interno. Modal usa o lead da conversa e mostra histórico, qualificação, origem, dispositivo, navegador, sistema, localização/IP quando coletados e último consentimento push registrado. Ausência de coleta fica explícita. `/admin/leads` redireciona ao atendimento interno; o antigo workspace podia agregar leads de clientes.
- GA4 compartilhado para admin e clientes: 14 relatórios (evolução, canais, origens, campanhas, aquisição, páginas, entradas, eventos, países, cidades, dispositivos, navegadores/sistemas, receita/compras e tempo real), período, totais e comparação anterior, paginação e CSV da página. Dados históricos próprios filtrados por domínio. Tempo real abrange a propriedade e informa essa diferença. Cliente escolhe propriedade autorizada; membro só acessa a seleção salva.
- Search Console admin e cliente: seleção de propriedade pelo gestor, 6 dimensões, tipos de pesquisa, filtros de consulta/página, datas/comparação, paginação/CSV, sitemaps e inspeção de URL dentro da propriedade. Inspeção consulta o índice, sem solicitar indexação. Não há promessa de reproduzir todo o console Google ou de indexação automática das lojas.
- Google Ads: diagnóstico real da conta (administradora/anunciante), contas vinculadas ou ações de conversão, conforme tipo. Clientes podem configurar a tag da loja também na tela Ads. ID de ação não é apresentado como tag AW-. Não cria campanha nem conversão automaticamente.
- Correção complementar publicada: conta administradora aparece com aviso de seleção de anunciante; IDs de conta, Analytics e Search Console não contam como configuração de conversão. Painel e gestor de tráfego usam o identificador de conversão apropriado, sem afirmar que a tag disparou. Textos longos no CRM quebram linha.
- Resultados de divulgação priorizam credenciais da operação própria. Snapshots e leads também ficam restritos a essa organização; uma sincronização parcial não torna outras fontes desconectadas. Corrigidas consultas Meta Insights: métricas atuais, total_value e token da Página. Conteúdo social pode incluir distribuição paga; a tela separa da busca orgânica Google.

## Evidência real e conferência em produção

- Os 14 relatórios GA4 responderam: no período padrão consultado, 11 usuários, 28 sessões, 32 visualizações. Receita/compras e tempo real sem linhas no momento; não são dados simulados.
- Search Console: 6 consultas funcionaram; totais 1 clique, 20 impressões, CTR 5%, posição 10,5. Sitemap retornou 15 URLs enviadas, zero erros/avisos. Inspeção da home: “Enviada e indexada”, canônica www, rastreamento mobile em 20/11. O campo legado indexed do sitemap não foi apresentado como total de URLs indexadas.
- Meta: conta Ads responde sem campanhas no período. Insights do conteúdo respondem com 2.474 visualizações e 92 interações. Não classificar essas visualizações como visitas ao site nem como exclusivamente orgânicas. Sem avisos nas consultas Meta corrigidas.
- Google Ads: 5753432299 / ConnectyHub / ENABLED / BRL / America/Sao_Paulo / manager=true. Nenhuma conta diretamente vinculada retornada. Tag AW- ausente. A aprovação OAuth não elimina essas pendências.
- Bing: nenhuma credencial Bing no cofre ou ambiente; INDEXNOW_KEY configurada. Navegador abriu a página pública e solicitou login; conta Webmaster não foi autenticada nesta rodada. Isso não autoriza estatísticas do Bing. Exibido explicitamente como não conectado, com Google separado.
- Admin autenticado: Conexões com cartões próprios, ações de gerenciamento Meta, links Google e separação dos clientes. Menu sem Minhas compras e sem CRM em Comercial.
- GA4 na interface: dispositivos e período personalizado (02–21/11, 21 sessões) conferidos. Search Console: consultas, sitemap e inspeção da home conferidos. Resultados de divulgação exibem as métricas reais Meta e Google separadamente.
- Atendimento interno: botão CRM do lead junto de Assumir / Detalhes / Conta; modal com contexto da conversa, origem WhatsApp, histórico e ausência explícita de consentimento push quando não coletado. Nenhuma mensagem enviada nem conversa assumida como teste.
- Conferência final: Google Ads mostra “conversão pendente”, conta administradora sem anunciantes vinculados, score executivo indisponível e diagnóstico de configuração pendente. Resultados de divulgação mostra 1 aviso do Google Ads, com as demais fontes respondendo. Texto de consentimento push completo no CRM. Fotos externas de um lead não carregaram; não foi realizada renovação dos URLs de avatar nesta alteração.

## Limites e pendências

- Bing OAuth por empresa ainda precisa ser configurado e implementado; não está operacional. Nenhuma aplicação foi criada nesta alteração.
- Google Ads próprio: selecionar/vincular uma conta anunciante adequada, configurar conversão e instrumentar o site. Não selecionar automaticamente uma conta Vision ou de terceiros. Criação de campanhas via API continua fora da implementação existente.
- Recursos GA4 dependem dos eventos enviados pelo site (compras, receita, eventos principais, campanhas etc.). Não foram criados eventos/conversões remotamente, nem habilitado rastreamento sem configuração.
- Meta Insights para clientes externos continua sujeito à revisão das permissões novas; a leitura da própria conta não prova aprovação geral. YouTube próprio e TikTok mantêm as pendências da auditoria anterior.
- Validação autenticada como usuário comum continua pendente: a tentativa anterior por link de acesso foi rejeitada pela proteção automática do navegador. Não foi contornada. Rotas testadas quanto a escopo, permissões e ausência de fallback de credenciais.

## Validação

- 117 testes relevantes em 14 arquivos aprovados; 9 testes afetados repetidos após os ajustes finais de leitura das configurações. Tipos e lint aprovados.
- Correção complementar: 33 testes afetados em 5 arquivos aprovados, incluindo regressão de conta administradora e de identificadores que não configuram conversão. Lint aprovado; tipos também aprovados no build de produção antes da ativação. Consulta com credenciais próprias confirmou o aviso real e as recomendações de anunciante/conversão.
- Evidência e scripts locais em `output/admin-operation/`, excluídos do commit; nenhuma credencial impressa ou adicionada ao Git.
- Versão final **`17577e59498b4c9f38174ebc2934625090224bee` ativa no slot a**, em 27/11/2026, cerca de 13h03 BRT. Primeira publicação desta entrega, `798d120f2a50fa0d9b633b6c4e028444cf669ab3`, preservada no slot b para retorno. Sem migration.
- Build de 134 páginas, smoke candidato/público, 25 assets e Inngest GET assinado com 62 funções aprovados. IndexNow aceito pelo processo normal de ativação. Conferência visual admin concluída; cliente comum e viewport móvel não foram validados visualmente nesta rodada.
- Checkout `C:/Users/conne/Documents/ConnectyHub-admin-operation`, branch `codex/admin-operation-20261127`. Não publicar o checkout principal antigo sobre esta versão. Registro documental posterior ao commit do código não muda o SHA da produção.

## Referências técnicas consultadas

- https://developers.google.com/analytics/devguides/reporting/data/v1/predefined-reports
- https://developers.google.com/webmaster-tools/v1/api_reference_index
- https://developers.google.com/webmaster-tools/v1/urlInspection.index/UrlInspectionResult
- https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/insights/
- https://developers.facebook.com/docs/graph-api/reference/insights/
- https://learn.microsoft.com/en-us/bingwebmaster/oauth2
