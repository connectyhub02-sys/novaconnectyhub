# Liberações Threads e LinkedIn — 04/12/2026

## Limite e resultado atual

X permanece exclusivo do admin. Liberação geral Threads/LinkedIn não concluída: portais ainda não concederam os acessos necessários. Nenhuma nova solicitação enviada nesta conferência; não há recibo a apresentar. Não alterar flags para disfarçar restrições do provedor. Este documento prepara a continuação, não substitui gravações ou homologação externa.

## Threads

App Meta `1002348522666389`, Threads app `1729144405570750`. Contadores atuais: basic 18, content_publish 3, manage_insights 4. Os três testes estão Completed. O agregado do caso de uso inclui outras permissões ainda sem chamadas; não testar operações desnecessárias apenas para mudar o agregado. Solicitar somente perfil/conteúdo próprio, publicação e métricas implementadas.

`Add to App Review` desabilitado na ação de threads_basic. App Review atual continua em andamento para read_insights e instagram_manage_insights, sem Threads. Não foi possível iniciar/complementar uma revisão Threads pelo fluxo disponível. Causa de bloqueio por submissão simultânea é hipótese, não mensagem explícita do portal. A análise corrente foi preservada.

Evidência do piloto anterior: https://www.threads.com/@connectyhub.ai/post/DggffKpCseb . Gravar o fluxo real em URL completa com conta própria autorizada, conexão OAuth, seleção da conta, criação/revisão/aprovação de vídeo, confirmação do provedor, abertura do link e métricas. Não gravar tokens/senhas, não simular resultados nem usar o vídeo TikTok como prova Threads. A gravação final específica ainda está pendente.

### Textos preparados para os campos de permissão

**threads_basic:** ConnectyHub is a business social publishing platform. Each business authorizes its own Threads account. We use threads_basic to identify the connected profile and display that account's own posts in its private workspace. This lets the authorized user verify the destination before approving content and review their published content. We do not expose one customer's account or content to other customers.

**threads_content_publish:** Authorized business users select their video, edit the caption, review the connected Threads account and explicitly approve publication or scheduling. ConnectyHub sends the approved content, tracks processing and records the returned publication identifier and link. The interface only marks content as published after provider confirmation. It does not publish unapproved content or replay uncertain deliveries automatically.

**threads_manage_insights:** ConnectyHub retrieves the authorized profile's post performance to show available views, likes, replies, reposts, quotes and shares in publication details. The service validates account ownership and isolates results by business workspace. Unsupported or unavailable metrics remain unavailable rather than being fabricated. This permission supports reporting on the customer's own content, not unrelated accounts.

### Roteiro de acesso para revisão

1. Usar conta de revisão dedicada, com credenciais transmitidas somente no campo privado apropriado; não inserir senhas em Git.
2. Abrir Redes sociais / Contas conectadas; conectar Threads com a própria conta elegível de teste, mostrando consentimentos e retorno ao domínio ConnectyHub.
3. Conferir conta, selecionar vídeo, legenda e exclusivamente Threads; revisar e aprovar o envio de teste autorizado.
4. Mostrar Processando e Publicada, abrir o link real e consultar desempenho. Mostrar o controle de desconexão e as instruções de privacidade.
5. Anexar gravação, fornecer as três justificativas, enviar e conferir recibo. Depois da concessão, testar uma conta sem papel no app e só então ampliar disponibilidade.

Portal: https://developers.facebook.com/apps/1002348522666389/use_cases/customize/?use_case_enum=THREADS_API . Revisão atual: https://developers.facebook.com/apps/1002348522666389/app-review/ . Requisitos oficiais: https://developers.facebook.com/docs/resp-plat-initiatives/app-review/introduction .

## LinkedIn

Portal https://www.linkedin.com/developers/apps/265201065/products : Community Management Development Tier, Review in progress, 1 of 2 Access Form Review. A equipe pode pedir documentos no e-mail empresarial em 10–14 dias úteis; não interpretar isso como aprovação garantida nesse prazo. Sem exigência adicional visível, não enviar pedido duplicado.

Share on LinkedIn não pôde ser solicitado neste app: popup informa exclusividade de outro produto solicitado/adicionado. Não retirar Community Management para contornar. O conector atual contempla Páginas administradas, não publicação em perfis pessoais. Não criar app alternativo nem prometer suporte a perfis sem preparar esse fluxo e verificar o acesso apropriado.

### Sequência para liberação comercial

1. Receber decisão do Development Tier e responder a eventual exigência real.
2. Conferir os escopos efetivamente concedidos no Auth; manter OAuth por empresa e verificar os papéis administrativos da Página.
3. Homologar conexão, seleção da Página, vídeo, recibo/link, estado final e estatísticas reais. Documentar métricas ausentes e revogação, sem usar testes simulados como prova externa.
4. Gravar fluxo em alta resolução, com OAuth, postagem e desempenho; declarar recursos não implementados, como comentários/perfis pessoais, sem simulá-los.
5. Solicitar Standard pelo portal após Development aprovado, anexando demonstração e acesso de revisão dedicado. Conferir recebimento e depois decisão.
6. Após concessão adequada e piloto, habilitar clientes com isolamento e consentimento próprio; validar uma sessão real de cliente.

Development é para construção/testes: 500 chamadas por app/24h e 100 por membro/24h, sem BATCH_GET nem notificações Social Actions. Standard é o nível destinado à produção. Fontes verificadas em 04/12/2026: https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access?view=li-lms-2026-08 e https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review?view=li-lms-2026-08 .

### Descrição preparada para a próxima revisão

ConnectyHub enables independent businesses to authorize LinkedIn Pages they administer, select original videos, review captions and destinations, approve publishing or scheduling, and view available performance statistics for their own posts. Access and content are isolated by business workspace. Posting is user-approved and publication status is based on provider confirmation. Our current LinkedIn integration covers organization Pages; it does not implement member-profile publishing or a comment management interface. These limitations will be stated in the demonstration. Review credentials will be provided through the designated private submission channel.

Esta descrição só deve ser enviada com prova do fluxo real após a concessão inicial. Não é solicitação enviada nem aprovação concedida.
