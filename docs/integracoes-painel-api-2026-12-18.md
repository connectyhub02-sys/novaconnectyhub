# Integrações da ConnectyHub por canal de acesso

**Conferência de 18/12/2026, 22h43–23h20 de Brasília.** A base em produção passou de 0885ed7b para b88e8838 e recebeu a implantação cb691414 às 23h17. A auditoria cruzou regras de acesso, configuração e consultas somente de leitura no banco. O histórico de aprovação usa o levantamento de 18/12. Os portais dos provedores não foram todos reabertos. A presença de um vínculo no banco não comprova que o token continua válido.

**Conclusão** — Não há liberação integral para todos os usuários. A aprovação do aplicativo permite oferecer o recurso. Cada empresa precisa ter acesso ao módulo, aceitar as condições aplicáveis, autorizar sua conta e escolher os ativos. A API v1 exige ainda projeto ativo, permissão e chave adequada. A administração de credenciais e a documentação continuam privadas da ConnectyHub.

## 18/12/2026 — Versão publicada das integrações e referência da API

- Às 23h17 de Brasília, cb691414499ae1c98bf2c55c36b39170b3d45a0b ativada na VPS no slot A. Slot B b88e8838 mantido para retorno. Sem migrações. Build completo e 171 páginas geradas. Saúde, 25 arquivos da página inicial, rotas protegidas e GET assinado do Inngest com 78 funções conferidos. IndexNow aceitou o aviso. O aviso de cobrança e recarga no Inngest já aparecia no slot antigo e não foi tratado nesta implantação.
- [Referência administrativa](https://www.connectyhub.com.br/admin/documentacao#integracoes) aberta no Chrome. O primeiro carregamento foi lento. O exemplo de aprovação e os dois downloads autenticados foram verificados. Markdown e OpenAPI 3.1 têm 15 operações. Confirmada na interface a emissão por escopos e a desativação das escritas quando a chave é somente leitura.
- Teste HTTPS com chave de leitura autorizada no projeto IVAN MONTIBELLER. Revogada após quatro segundos e confirmada a recusa 401. Meta capabilities e WhatsApp connections retornaram 200 com a organização correta, 13 famílias e nenhum número concedido. Analytics e YouTube responderam 422 por ausência de conexão no projeto, sem retorno de dados de outra empresa. Troca de empresa por parâmetro recusada com 400, escopos ausentes com 403, X com 404. Nenhum vínculo criado. O teste via API pública não comprova retorno de dados de Google ou YouTube em projeto de cliente conectado.
- [Matriz de acessos atualizada](integracoes-painel-api-2026-12-18.md). As consultas aos conectores principais foram repetidas após a ativação usando o ambiente do slot A.

### Consultas reais de 18/12

- Renovado o consentimento do Merchant Center e das quatro permissões do Tag Manager na conta Google da sede confirmada pelo titular. Conferidas as dez permissões Google resultantes. Domínio multicliente confirmado. Uma fonte no Merchant, nenhum produto e nenhuma pendência no relatório de itens. A verificação de conta, domínio e fonte passou. Entrega ainda sem configuração. Contêiner do Tag Manager e versão publicada reconhecidos. Não houve publicação de tags nem sincronização de produtos.
- Sede com GA4, Search Console e Bing retornando dados. Google Ads consultado, sem campanhas no relatório do período. YouTube listou 25 vídeos e devolveu métricas básicas e avançadas da amostra. Na Buffalo Mass o YouTube continua pedindo reconexão. O Google desta empresa listou apenas uma propriedade chamada connectyhub, nenhum site verificado e nenhum anunciante disponível. Nenhuma seleção foi feita em nome dela.
- Na sede e na Buffalo Mass foram lidos posts e métricas de duas publicações por rede em Facebook e Instagram. Perfil de sete dias com sete indicadores no Facebook e quatro no Instagram. O Instagram não retornou linhas para ganhos, perdas e saldo em 7 ou 28 dias. Relatórios Meta Ads sem campanhas no período e sem erro de leitura.
- WhatsApp por aparelho com uma instância verificada por organização na sede e nas quatro empresas comerciais ativas. WhatsApp oficial com número e webhook confirmados na sede e em duas empresas comerciais. Consultas de modelos feitas, uma das duas empresas sem modelo retornado. Nenhum envio de mensagem, campanha, postagem, alteração de orçamento ou troca de conta de cliente.
- Os testes dos conectores utilizaram as funções da revisão da aplicação com credenciais das integrações na VPS. Sem validação de cada papel por login individual ou de escrita externa. A sede mantém o caminho administrativo próprio. A política da plataforma impede cadastrá-la como cliente da API.

## Clientes em produção

Há quatro organizações com plano comercial e cadastro ativo, além de duas internas ativas. A contagem abaixo exclui a sede, organizações em teste, arquivadas ou em atraso. Não mede usuários individuais ou validade financeira de cada contrato.

| Recurso | Empresas comerciais com vínculo | O que falta |
|---|---:|---|
| WhatsApp por aparelho | 4 de 4 | Uma empresa tem chave ativa em projeto ativo com permissão de envio pela API. O destino e a instância precisam ser elegíveis. |
| WhatsApp Cloud API | 2 de 4 | Nenhum número concedido a projeto oficial. O painel usa a conexão da empresa. |
| Facebook, Instagram e Meta Ads | 1 de 4 | As demais precisam de conexão e seleção dos ativos. Conferir permissões por função. |
| Google | 1 de 4 | A conexão comercial não tem seleção de anunciante, propriedade GA4 ou site Search Console. |
| Merchant, Tag Manager e Bing | 0 de 4 | Os vínculos localizados são internos. |
| YouTube | 0 de 4 em estado conectado | Uma conexão em estado de reconexão. A única em estado conectado é interna. |
| TikTok | 1 piloto | Sem acesso geral. |
| Threads, LinkedIn e X | 0 de 4 | As conexões observadas são internas. X permanece exclusivo do admin. |

Em toda a base, três organizações têm as permissões de insights do Facebook e Instagram e ativos selecionados, incluindo uma interna e uma em teste. Há quatro com WhatsApp oficial conectado. Dois projetos oficiais estão habilitados, mas um cliente de API está pausado. Antes do teste, nenhuma chave encontrada com `whatsapp:read` ou `meta:read` e nenhuma concessão de número. Não restou nenhuma chave de teste ativa. Não foram alterados planos ou delegações.

## O que está implementado

| Serviço | Painel do cliente | API v1 antes da implantação | Mudança publicada nesta versão |
|---|---|---|---|
| Facebook e Instagram | Publicações, gestão, comentários e métricas conforme conta e formato | Meta oferece conexão, publicação, calendário, comentários e insights por perfil e post | Mantida. O projeto precisa de autorização efetiva. |
| Messenger e Instagram Direct | Atendimento conforme conexão, eventos e permissões | Conversas e respostas com escopo próprio | Mantida |
| Meta Ads, Leads e Pixel | Anúncios, captação, relatórios e conversões do site | Relatórios, campanhas, orçamento, leads e eventos. A ferramenta MCP de Ads é distinta da API de campanhas | Mantida |
| WhatsApp oficial e Tech Provider | Número, mensagens, modelos e campanhas conforme configuração | Rotas de mensagens, mídia, autenticação, modelos, campanhas, listas e webhooks | Mantida. Requer vínculo do número e regras próprias de pagamento e consentimento. |
| WhatsApp por aparelho | Atendimento e destinos suportados | Instâncias, mensagens e provedor por QR com chave própria | Mantida. Não confundir com Cloud API. |
| Google Analytics 4 e Search Console | Propriedade e site da empresa | Sem rotas dedicadas | GET analytics e search. Relatórios, filtros e paginação de busca. |
| Google Ads | Conta autorizada, diagnóstico e gestão conforme recurso | Sem rota dedicada de campanhas Google | GET ads, até 100 campanhas por custo em 30 dias. Alterações, criação de campanhas e orçamento ficam fora desta API. |
| Merchant Center | Vínculo, preparação e sincronização da loja | Sem rota dedicada | GET merchant e POST merchant-sync. A fonte deve estar preparada. A sincronização pode remover ofertas gerenciadas. |
| Google Tag Manager | Configuração, publicação e instalação | Sem rota dedicada | GET tagmanager e POST tagmanager-publish. Publica somente uma versão já preparada e conferida. |
| YouTube | Canal, biblioteca, publicação, agenda e métricas disponíveis | Sem rotas dedicadas | Sete operações para lista, métricas, envio, criação, revisão, aprovação e acompanhamento. |
| Bing Webmaster Tools | Site verificado, leitura e pesquisa orgânica | Sem rota dedicada | GET bing para o site selecionado. |
| IndexNow | Notificação automática de atualizações da plataforma | Sem endpoint de uso direto pelo cliente | Mantida a automação interna. Aceite não garante indexação. |

As 15 novas operações em `/api/v1/integrations` estão publicadas. O contrato foi documentado em HTML interno, Markdown e OpenAPI 3.1. A validação de acessos e leituras está descrita acima. As escritas externas não foram executadas. A autorização OAuth, a seleção de contas, a preparação da fonte e das tags e o consentimento continuam no painel. O administrador da plataforma pode emitir chaves separadas por serviço após a implantação. Nenhuma chave antiga recebe permissões adicionais.

## Pendências que impedem a liberação geral

| Integração | Último estado registrado | Próxima condição |
|---|---|---|
| Threads | Perfil, publicação e métricas enviados em 18/12 | Decisão da Meta para as três permissões e validação fora do piloto |
| Facebook, Instagram e WhatsApp | 22 permissões existentes em renovação. Métricas aprovadas em 17/12 | Acompanhar a renovação sem confundir com a nova solicitação do Threads |
| Catálogo do WhatsApp | Somente teste. Separado do envio do Threads | Número de teste elegível, vídeo e envio de catalog_management |
| Conversões do WhatsApp | Somente teste | Demonstrar e enviar whatsapp_business_manage_events. O Pixel do site é independente. |
| TikTok | Login Kit e Content Posting reenviados em 04/12 | Aprovação de produção e validação de publicação fora do piloto |
| LinkedIn | Development aprovado. Standard enviado em 11/12 | Aguardar decisão ou pedido de documentos. Acesso a perfil pessoal não comprovado. |
| Google Perfil da Empresa | Acesso básico solicitado em 18/12 e correção de associação respondida | Aguardar o projeto correto, confirmar convite de gerente e validar o conector com consentimento |
| AdSense | Site da sede em preparação. Programa para plataformas sem aprovação confirmada | Conferir site e ads.txt. A aprovação do site da sede não libera monetização de terceiros. |
| YouTube Analytics adicional | Sem confirmação de aprovação de yt-analytics.readonly | Usar os relatórios disponíveis pela permissão existente. Não prometer todos os gráficos. |
| X | Testado e pago | Exclusivo do admin por decisão comercial |
| Programas Meta | Tech Provider aprovado. Technology Partner e Solution Partner sem confirmação | Requisitos comerciais, crédito e faturamento centralizado separados. manage_app_solution não foi solicitado. |

## Demais serviços

Consultas e Pesquisa, Gemini e ElevenLabs têm módulos da plataforma e famílias de API próprias, sujeitos a projeto, credenciais, crédito, disponibilidade e plano. O cadastro de APIBrasil, SerpApi, BrasilAPI ou ViaCEP não demonstra que todos estejam disponíveis ao mesmo tempo. Maps e PageSpeed apoiam funções específicas. Asaas, PagBank e Mercado Pago dependem do meio de cobrança escolhido. Não foi feita transação para homologá-los. O checkout WhatsApp do Mercado Pago segue sem confirmação de liberação. Supabase, Cloudflare R2, Inngest e VAPID são infraestrutura interna. Esta auditoria não concede chaves de fornecedores aos usuários.

## Próximas ativações por empresa

1. Conferir a identidade do titular e os ativos conectados. Usar a documentação interna para identificar os escopos mínimos.
2. Validar a organização do projeto, situação de cobrança e autorização da empresa. Emitir apenas os escopos necessários. Vincular número oficial somente quando aplicável.
3. Testar leitura com uma empresa autorizada, verificar bloqueio cruzado e conferir a seleção dos ativos. Usar conta de teste autorizada para a sequência de aprovação de vídeo e confirmar a entrega pelo status.
4. Para Merchant e Tag Manager, revisar a fonte e a versão antes de qualquer escrita externa. Conferir recibos e possíveis erros parciais.
