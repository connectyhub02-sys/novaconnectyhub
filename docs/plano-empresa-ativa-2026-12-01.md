# Empresa ativa no painel — escopo de 01/12/2026

Status: avaliação e direção do titular; implementação adiada para depois da renovação do limite semanal. Nenhuma mudança de aplicação, conexão ou produção nesta avaliação.

## Experiência solicitada

Uma conta de usuário pode administrar empresas diferentes (calçados, pizzaria, fitness). Escolher a empresa uma vez, antes dos cartões de Conexões, e manter essa escolha em todo o painel: agentes, atendimento, publicações, biblioteca, anúncios, métricas, catálogo e integrações. Uma empresa única não deve exigir uma escolha redundante. Empresa criada na área Empresa deve aparecer no seletor comum.

TikTok: dentro da empresa já escolhida, autorizar uma única conta deve concluir a conexão sem outro seletor de conta. Mostrar a identidade conectada e ações explícitas para substituir ou desconectar. A lista atual é de contas da rede, não de empresas. Não apresenta suporte a vários logins simultâneos de TikTok na mesma empresa. Empresas diferentes devem poder manter conexões diferentes sem substituir umas às outras.

Quando um provedor realmente retornar vários ativos (páginas, canais, contas de anúncios), manter a escolha do ativo necessária, distinta da empresa. Não generalizar a remoção do seletor TikTok a todos os provedores.

## Base existente verificada no código

Checkout da versão publicada: ConnectyHub-video-flow, branch codex/video-publishing-flow-20261201.

- src/app/dashboard/empresa/page.tsx renderiza CompanyConsole; /api/dashboard/companies oferece cadastro/listagem.
- src/lib/client-os/companies.ts cria empresas adicionais vinculadas à carteira responsável e ao plano do contrato existente. Preservar essa distinção e não conceder novo teste/créditos por criar empresa.
- src/lib/supabase/profile.ts resolve a primeira organização de associação (getPrimaryOrganization). Não representa escolha global persistente do usuário.
- APIs de vários módulos já recebem companyId; auditar a autorização e o comportamento de cada uma antes de mudar o contexto global.
- migration 0220: social_connections tem unique (organization_id, provider). complete_social_oauth substitui a conexão desse par e limpa selected_account_id. Isso explica o passo extra após OAuth.

Esta inspeção de código não homologa a experiência multiempresa em produção.

## Entrega e critérios para retomada

1. Mapear e centralizar empresa ativa, verificando associação/papel no servidor, sessão comum e acesso assistido. Invalidar dados/cache ao trocar; impedir respostas atrasadas de uma empresa em outra e preservar rascunhos com destino explícito.
2. Integrar o seletor global e criação de empresa, reutilizando organizações e carteira existentes. Definir quantidade de empresas/conexões por plano antes de oferecer comercialmente limites; titular ainda não definiu números ou preços.
3. Propagar contexto a todas as áreas e retornos OAuth. OAuth iniciado em A permanece associado a A mesmo que outra aba escolha B. Filas/webhooks preservam organização de origem.
4. Selecionar no servidor o único destino TikTok autenticado e remover escolha redundante da interface; tratar conexões antigas sem alterar tokens/permissões. Múltiplos ativos de outros provedores continuam exigindo escolha quando necessária.
5. Testar usuário com uma empresa e com duas, contas sociais distintas, duas abas, troca durante consulta, retorno OAuth, rascunho/publicação, credenciais/permissões isoladas e cobrança na carteira correta. Não publicar conteúdo real como parte de teste sem escopo autorizado.

O limite semanal consultado em 01/12 mostrou 89% consumido / 11% restante, renovação 03/12/2026 às 09h47 BRT. Percentual é compartilhado pela conta e não fornece contagem de tokens nem garantia de esforço disponível. Retomar com nova leitura de limite e versão de produção. Não há execução automática agendada.
