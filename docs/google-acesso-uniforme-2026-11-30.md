# Google nos painéis — acesso uniforme, 30/11/2026

## Decisão e causa confirmada

Magno pediu a mesma função Google em todos os painéis e confirmou explicitamente a inclusão de contratos personalizados. A consulta autenticada anterior confirmou `adwords` verificado e Google Ads em produção no nível Exploração, com 2.880 operações/dia. O painel administrativo já consultava a conta própria ativa. No painel de André, em acesso assistido, a página Google Ads mostrava upgrade: a assinatura tem `google_ads_analytics: false` nas condições personalizadas, apesar de plano-base Scale e acesso administrativo manual vigente.

## Alteração

A política compartilhada de acesso considera Google Ads/Central Google disponível em todos os planos comerciais ativos, mesmo quando existe exclusão antiga em contrato personalizado. A regra atende páginas e APIs que usam `google_ads_analytics`. Os contratos e suas condições aceitas não foram reescritos. O editor de novos contratos não oferece mais o bloqueio Google; no histórico, mostra a condição registrada e informa a regra atual.

O Gestor IA do Google, sua fila e os rascunhos assistidos seguem a mesma disponibilidade. A política do Gestor Meta permanece separada. Operações com IDs de ações/rascunhos também conferem a plataforma no banco: declarar Google não permite alterar um registro Meta nem de outra empresa.

Continuam necessários acesso válido à conta, vínculo à empresa, papel de gestor quando exigido, autorização OAuth própria e seleção de ativos. A análise IA exige dados suficientes e créditos e mantém a medição do consumo. Nenhuma campanha, orçamento, envio de produto ou tag é ativado por esta mudança. Não altera outras exclusões de recursos, nem a análise pendente de métricas Meta/TikTok ou a habilitação de AdSense for Platforms.

## Verificação local

71 testes em sete arquivos aprovados, cobrindo todos os planos comerciais, exclusões antigas, contas bloqueadas, créditos de IA, isolamento entre empresas/plataformas e leitura da operação própria; tipos e lint aprovados. A primeira candidata 138ecc1e compilou 141 páginas, mas não foi ativada: a conferência encontrou a restrição adicional do Gestor IA, corrigida antes da publicação.

Release 35afcbda publicada em 30/11 às 20h23 BRT, slot b. Build de 141 páginas, smoke da candidata e público com 30 rotas, 25 assets e Inngest autenticado/66 funções. André, em acesso assistido, abriu Google Ads/Central Google sem upgrade; a Central pediu conexão própria. A operação administrativa continuou com conta 2011480762 online, zero campanhas no período e Search Console com leitura disponível. IA não foi executada: faltam conexão/dados no cliente e atividade de anúncios na operação própria. Acesso assistido não equivale a sessão comum do cliente.

### Ajuste adicional encontrado na conferência

O cartão de rastreamento do cliente sem conexão ainda mostrava GA4/site da plataforma. A função `getCredential` voltava a consultar variáveis de ambiente depois de as credenciais terem sido isoladas por empresa, podendo reintroduzir configurações removidas. Esse segundo fallback foi eliminado: as variáveis já são carregadas antes do isolamento. Teste com tokens e ativos globais presentes confirma zero consultas ao fornecedor e campos de rastreamento vazios para cliente sem conexão. 18 testes em três arquivos e lint passaram nessa etapa; total de 72 testes distintos no trabalho.

**Produção final c51b6e5ec0bbb786ba8913f7bb985337f926b2cd**, slot a/3130, ativada às **20h40 BRT**. Build e tipos aprovados, 141 páginas; candidata e público passaram nas 30 rotas, 25 assets e Inngest autenticado/66 funções. Fallback 35afcbda preservado no slot b. Conferência autenticada às 20h41: André mantém acesso ao Google, quatro identificadores Google do cartão aparecem como Não configurado e não herda os IDs da plataforma. Admin continua com anunciante 2011480762 ENABLED, ação SIGNUP ENABLED, Google Ads conectado/leitura disponível e Search Console online. GA4 no cartão próprio também só representa a configuração explícita da operação, sem reaproveitar o identificador global do site institucional. Nenhuma campanha, conexão, tag, crédito ou condição contratual foi alterada nesta conferência.

Evidências técnicas sem credenciais: [smoke candidata](evidencias/google-acesso-2026-11-30/candidate.json) e [smoke público](evidencias/google-acesso-2026-11-30/production.json). Sessão real de cliente sem acesso assistido e análise IA com atividade de anúncios continuam sem homologação nesta rodada. [Roteiro TikTok pronto](tiktok-gravacao-manual-2026-11-30.md); gravação humana e reenvio continuam pendentes.

## Meta — resposta à consulta adicional

Consulta do banco em produção: ConnectyHub Interno e conta dedicada de revisão possuem os escopos de publicação/comentários. Buffalo Mass tem somente cinco escopos antigos de anúncios/leitura básica, sem `pages_manage_posts`, `instagram_content_publish`, `pages_manage_engagement` e `instagram_manage_comments`; precisa renovar o consentimento antes dessas funções. Contrato de André exclui módulos Meta. Flag global de lançamento Meta no código ativo é falsa para pausa, mas isso não substitui autorização por empresa. A tabela do novo publicador não contém entregas Facebook/Instagram: não foi confirmado envio ponta a ponta por essa fila, nem publicado conteúdo de teste nesta consulta.

A interface administrativa carregou publicações Facebook/Instagram e métricas da operação própria. O fluxo legado tem cinco registros publicados na empresa dedicada de revisão, último em 12/10/2026; isso é evidência histórica, não homologação geral posterior à decisão de 21/11. Resposta correta: leitura própria observada, permissões próprias registradas, clientes com bloqueios/grants diferentes e publicação atual ponta a ponta ainda não testada nesta rodada.
