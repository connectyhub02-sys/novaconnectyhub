# Recursos aprovados: clientes e administrativo — 27/11/2026

Solicitação de Magno: verificar aprovação versus disponibilidade na ConnectyHub e liberar recursos de Meta, YouTube, Analytics e Google Ads. TikTok excluído desta implementação. Base da produção conferida: `688bdb006a34d6f17134887ad927149957eba5a6`.

## Situação verificada

| Recurso | Cliente | Administrativo | Pendências reais |
| --- | --- | --- | --- |
| Facebook/Instagram: publicação e agendamento | Editor e calendário unificados existentes | Mesmo editor e calendário, operação própria conectada | Cada empresa precisa conceder os escopos de publicação; conexões antigas não recebem permissões novas automaticamente |
| Meta: mensagens/comentários | Caixa de entrada e configuração por canal existentes | Caixa de entrada existente; acrescentado preparo separado do Facebook | Ativação por empresa/canal, diagnóstico, eventos e janela de resposta continuam obrigatórios; operação própria estava sem ativação por canal |
| Meta Ads | Consulta e operações já implementadas, conforme conexão e função do usuário | Operação própria conectada | Depende de conta de anúncios, autorização e regras da conta; não foi criada ou ativada campanha nesta auditoria |
| Insights orgânicos Meta | Não pode ser considerado liberado para todos os clientes | Grants do titular não comprovam acesso externo | Nova revisão `read_insights`/`instagram_manage_insights` ainda não enviada |
| YouTube | Conectar, publicar vídeos, agendar e acompanhar entregas existentes | Mesmo fluxo disponível, conexão própria ainda necessária | Duas organizações já têm conexão e há cinco entregas publicadas registradas; isso não substitui teste de envio novo |
| Google Ads | Página existente agora acessível pelo menu Divulgação | Corrigidos contexto da organização interna, sincronização e botão de análise | Criar campanha pela API ainda não implementado; link explícito abre Google Ads. Conta própria selecionada é gerenciadora; ID de conversão não configurado |
| Google Analytics | Nova página em Divulgação, seletor GA4 e relatórios da empresa | Relatório próprio já funcionava e foi preservado | Gestor precisa conectar Google com `analytics.readonly` e selecionar uma propriedade autorizada; coleta depende da instalação e consentimento da tag |
| Search Console | Leitura do tráfego orgânico pelo módulo Google existente | Consulta real observada | Exige site verificado e acesso da conta; não publica conteúdo nem garante indexação |

Google OAuth estava em produção, externo, com marca e escopos sensíveis verificados. Ads API em Exploração permite 2.880 operações/dia de produção; ampliação para Básico não foi solicitada. Ver [consulta dos portais](aprovacoes-apps-2026-11-27.md).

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

## Publicação

Preparação e validação da release pendentes. Atualizar esta seção com o SHA e o resultado efetivamente observado.

Referências da API: [propriedades GA4](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/accountSummaries/list), [relatórios GA4](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport).
