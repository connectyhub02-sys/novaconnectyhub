# Produto de APIs ConnectyHub — plano de execução

Data: 07/12/2026. Status: **planejamento**, com inspeção do código e consulta autenticada à Meta. Não representa lançamento comercial, nova funcionalidade publicada ou homologação de envios.

Documentos complementares: [permissões e pacote de revisão](meta-api-permissoes-e-revisao-2026-12-07.md) e [contrato técnico proposto](contrato-api-oficial-mcp-proposta-2026-12-07.md).

**Ordem refinada pelo titular no mesmo dia:** antecipar solicitações e desenvolver enquanto a Meta analisa, com liberação gradual. Não esperar a aprovação de todos os recursos para programar. Para protocolar recursos que exigem demonstração, preparar primeiro somente o mínimo demonstrável. [Tentativa de solicitações, bloqueios e critérios comerciais reais](meta-solicitacoes-execucao-2026-12-07.md).

## 1. Decisão de produto

Criar uma plataforma de integração da ConnectyHub para sistemas de clientes, usando a mesma lógica de negócio do painel. Começar por WhatsApp oficial e códigos de autenticação; manter a API por QR como produto distinto; acrescentar MCP e, por etapas, os demais módulos.

A proposta de valor é reduzir o trabalho de integração: conexão guiada, credenciais da ConnectyHub, templates, arquivos, eventos, relatórios e suporte em um lugar. Clientes conectados ao nosso aplicativo podem aproveitar sua revisão, sem desenvolver um aplicativo Meta próprio para esse uso. A autorização dos ativos, elegibilidade da empresa, número, templates, qualidade e limites continuam sendo avaliados separadamente. [Modelo de provedores da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview).

**Não anunciar “pagou, está tudo liberado” nem acesso que contorne restrições de outra empresa.** Ser dono de um catálogo ou conta de anúncios é somente uma parte da autorização. O produto deve explicar precisamente o requisito que falta.

## 2. O que foi confirmado

Consulta de 07/12 ao aplicativo ConnectyHub Connect:

- Aplicativo publicado; Tech Provider concluído, com verificação empresarial e App Review do WhatsApp aprovados.
- Permissões principais do WhatsApp disponíveis; vários acessos de anúncios, leads, publicação e atendimento já aprovados/renovados. Inventário detalhado no documento de permissões.
- `read_insights` e `instagram_manage_insights`: **Review in progress**, solicitação `1123065153928058`. Atualiza o registro de novembro, quando ainda estavam em rascunho.
- `catalog_management`: **Ready for testing**, não comprovado como aprovado para uso externo.
- Não foi comprovada habilitação comercial com direito de revenda/linha de crédito. Tech Provider e Solution Partner são estados diferentes.

| Base existente inspecionada | Reaproveitar | Trabalho necessário |
| --- | --- | --- |
| API pública QR, chaves, instâncias, mensagens, webhooks e consumo | Gateway e controles de organização | Revisar documentação comercial, cotas e isolamento por projeto |
| Painel WhatsApp oficial, templates, mídia, campanhas, preferências e relatórios | Serviços e validadores do domínio | Contrato público independente da sessão do painel |
| API oficial de coexistência limitada por cliente/instância | Vínculos, onboarding, credenciais cifradas e eventos | Unificar autorização, cobrança e registro com o painel; retirar a dependência de proxy como contrato principal |
| Pesquisas via Flows, listas e botões no painel | Recursos já implementados | Homologar entrega/resposta reais e expor capacidades de cada conta |
| Carteira oficial em reais e modos de faturamento | Reserva e liquidação existentes | Auditar idempotência e conciliação para todo transporte público |
| Cliente do MCP de anúncios da Meta | Integração existente de leitura | Construir o servidor MCP da ConnectyHub: ainda não é o que existe |
| Editor de templates Marketing/Utilidade | Estrutura de biblioteca e prévia | Categoria Autenticação e fluxo especializado de OTP |

Referências de código: `src/lib/connectyhub-api/gateway.ts`, `src/lib/connectyhub-api/coexistence.ts`, `src/lib/connectyhub-api/coexistence-policy.ts`, `src/lib/meta/ads-mcp.ts`, `src/app/api/v1`, `docs/connectyhub-openapi-spec.yaml`. O envio público `/api/v1/messages/text` usa UAZAPI; não deve passar a significar Cloud API silenciosamente.

## 3. Produtos e proposta de planos

Nomes abaixo são propostas comerciais, sem alteração de preços ou contratos existentes.

| Produto | Cliente e uso | Estrutura comercial proposta |
| --- | --- | --- |
| **ConnectyHub API QR** | Sistemas que integram atendimento pelo canal não oficial | Mensalidade por instância, limites claros de requisições/armazenamento e suporte; avaliar contrato do fornecedor antes de ampliar revenda |
| **ConnectyHub API Oficial** | Empresas que precisam de templates, notificações, campanhas consentidas e autenticação | Assinatura pelos serviços próprios; consumo Meta conforme o modo de faturamento efetivamente habilitado |
| **ConnectyHub Platform + MCP** | Software houses, plataformas e empresas com várias integrações | Projetos/subcontas isolados, OAuth, ferramentas MCP, auditoria e suporte por nível; distribuição a clientes finais condicionada ao enquadramento contratual |
| **ConnectyHub Verify**, etapa posterior | Sistemas que querem terceirizar geração e validação de códigos | Serviço próprio de verificação; precificação somente após medir custo, abuso e enquadramento comercial |

A API QR deve ser identificada como **não oficial**, sujeita à estabilidade do provedor, desconexões e regras do WhatsApp. Preservar a decisão do projeto: campanhas em massa exigem canal oficial no servidor. Não usar QR como fallback de falha ou bloqueio da Meta. Coexistência oficial com o aplicativo WhatsApp Business não comprova compatibilidade com UAZAPI no mesmo número.

### Cobrança e direito de revenda

Os termos atuais de Tech Provider restringem a revenda e a cobrança pelo uso da plataforma; um acordo de parceria pode conceder direitos específicos. A oferta de software e integração não deve ser apresentada como revenda já autorizada. Conferir o escopo contratual de acesso por plataformas terceiras antes de vendê-lo. [Termos, seções 5 e 9](https://www.facebook.com/legal/BM-tech-provider-terms).

Preservar a decisão de seguir **parceria própria**, sem parceiro ponte. A documentação de onboarding usa também a expressão **Technology Partner with the Reseller add-on** na trilha tradicionalmente chamada Solution Partner. Solicitar à Meta o enquadramento e os direitos exatos, além da linha de crédito; aprovação técnica de permissões não concede esses direitos. [Trilha oficial](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-solution-partners).

Até haver habilitação e vínculo de faturamento comprovados: `customer_meta`, Meta cobra o cliente e a ConnectyHub cobra somente seus serviços permitidos. Depois: habilitar `connectyhub_credit_line` por WABA, com piloto e reconciliação. A regra desejada registrada em 26/11 continua: saldo em reais separado de IA, 2× a tarifa efetivamente cobrada pela Meta, zero quando não há cobrança Meta e sem cobrança por mensagem não entregue. Não aplicar 2× no modo em que o cliente já paga a Meta.

Não fixar preços com base na tabela histórica do repositório. Antes de abrir contratação, calcular mensalidade mínima por: custo do fornecedor, infraestrutura, armazenamento/saída de mídia, suporte, impostos e margem; medir uso p50/p95 no piloto. Tarifa Meta deve ter mercado, moeda, categoria e vigência. [Preço oficial](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing).

MCP e REST chamam a mesma operação: não cobrar duas vezes. Tokens de IA usados em uma automação continuam com medição própria. Não oferecer limites ilimitados ou SLA de entrega antes de medir a operação.

## 4. Primeira entrega: autenticação

No estúdio azul atual, acrescentar objetivo **Autenticação · códigos de acesso**, com explicação simples: “Use para login, confirmação de cadastro ou recuperação de acesso do seu sistema”. Isso abre um formulário específico, com idioma, nome do modelo, recomendação de segurança, aviso de validade e botão Copiar código. Prévia fiel ao texto padrão; não oferecer carrossel, mídia ou botão promocional nesse modo. A categoria usa estrutura própria da Meta, não um texto de marketing renomeado. [Guia de autenticação](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/authentication-templates/).

Escopo inicial: **entrega de OTP gerado e validado pelo sistema do cliente**. A ConnectyHub transporta o código; não declara que autenticou o usuário. Não colocar autenticação no importador de contatos ou disparo em massa. Tela de desenvolvedor mostra exemplo de integração e estado do template, sem código real em logs ou histórico de atendimento.

Critérios técnicos:

1. Criar, sincronizar e selecionar modelos `AUTHENTICATION`, validando categoria, idioma, conta e aprovação no servidor.
2. Adaptar criação e envio ao botão de copiar; preservar semântica OTP ao importar a resposta Meta, mesmo quando o componente retorna como URL. [Contrato Copy Code](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/copy-code-button-authentication-templates).
3. Solicitação explícita do destinatário no sistema de origem; limites por projeto, telefone e janela de tempo. Distinguir descadastro de marketing de bloqueio global; nenhum novo caminho pode ignorar um bloqueio global.
4. Expiração real controlada pelo cliente e prazo de envio compatível. Aviso de validade na mensagem não implementa a expiração do código.
5. Payload sensível cifrado somente pelo tempo necessário para entrega; excluir código de logs, eventos externos, relatórios, rastreamento, IA e arquivo do lead. Arquivar apenas metadados sanitizados da entrega.
6. Idempotência, tratamento de resultado incerto, limite de tentativas e descarte de envio vencido. Não repetir automaticamente uma operação cujo envio pode já ter ocorrido.
7. Homologação com conta de cliente sem papel de administrador do aplicativo, telefone de teste autorizado, template aprovado e recibos reais. Testes unitários não substituem essa etapa.

Fase Verify gerenciado: geração criptográfica, armazenamento por hash/HMAC com segredo, TTL, tentativa única de sucesso, limite de tentativas, invalidação no reenvio e resposta que não revele existência de usuário. One-tap/zero-tap ficam para depois da integração com o aplicativo móvel e requisitos específicos.

## 5. Arquitetura e experiência

Fluxo: **painel / REST / MCP → autorização ConnectyHub → serviço de domínio → Meta ou UAZAPI → eventos → histórico sanitizado, uso e cobrança**. Reutilizar o serviço, não chamar rotas do painel com cookies administrativos nem expor um proxy Graph genérico.

- Organização proprietária, projeto API, conexão, ativo Meta e carteira responsável vinculados no servidor. Uma chave não escolhe livremente `organization_id`, WABA ou conta de anúncios.
- Scopes separados para consulta, gestão, envio, campanhas e operações financeiras. OAuth para integrações delegadas e MCP; credenciais de servidor para REST, com rotação e revogação.
- Lista de capacidades por conexão, refletindo revisão do app, consentimento/token, papel no ativo, elegibilidade, implementação, plano e limite atual. Revalidar no momento da ação, não só na interface.
- Outbox, eventos assinados, deduplicação, retentativa com limites, fila de falhas e reenvio manual. Revogação interrompe jobs pendentes e eventos para destinatários sem autorização.
- Mídia vinculada ao template: upload único e reutilização, com retenção e renovação de identificador quando necessário. Não prometer que a amostra da aprovação Meta será uma URL permanente de campanha.
- Portal Desenvolvedores no padrão azul: Conectar conta → Verificar requisitos → Criar credencial → Testar → Acompanhar eventos/consumo. Estados “pronto”, “ação necessária”, “em análise”, “indisponível” com próximo passo claro.
- Expor módulos gradualmente. Preservar exceções existentes do produto: X é exclusivo da operação administrativa; “tudo do painel” não autoriza ofertá-lo a clientes.

## 6. MCP próprio

### Cobertura futura do painel

“Tudo do painel” deve virar um catálogo progressivo de operações documentadas. O inventário abaixo define o destino do produto; a cobertura pública atual de cada módulo precisa ser auditada no respectivo sprint, sem anunciar paridade antecipada.

| Família | Operações a expor gradualmente | Limite a preservar |
| --- | --- | --- |
| WhatsApp | Conversas, modelos, mídia, campanhas, pesquisas, relatórios e preferências | Canal oficial/QR explícito; capacidades de cada conta |
| CRM e atendimento | Contatos, oportunidades, arquivos, histórico e encaminhamentos | Finalidade, retenção e isolamento por empresa/projeto |
| Agenda | Disponibilidade, reservas e alterações | Confirmação do cliente e prevenção de duplicidade |
| Catálogo e pedidos | Produtos, estoque, pedidos, status e links de checkout | Titularidade do catálogo e autorização da operação; nunca dados brutos de cartão |
| Agentes e IA | Consultar/configurar agentes, execução e consumo pelos contratos existentes | Ativação explícita, carteira responsável, sem expor prompts privados/segredos |
| Redes, leads e anúncios | Publicações, métricas, leads, rascunhos e ações autorizadas | Permissões por provedor; orçamento e publicação aprovados; X excluído da oferta a clientes |
| Administração da integração | Credenciais, eventos, consumo, exportação e revogação | Papéis separados; sem distribuir poderes administrativos da plataforma |

Priorizar REST estável antes de criar a ferramenta MCP correspondente. Operações de pagamento, transferência, alterações de plano e exclusões em massa precisam de autorização específica e não entram no primeiro conjunto de ferramentas.

### Implementação do servidor

Servidor remoto com transporte HTTP e autorização OAuth; usar o mesmo catálogo de capacidades da REST. Começar com consulta de contas, templates, status, relatórios e criação de rascunhos. Depois liberar escritas específicas, mantendo confirmação de publicação/disparo, mudanças de orçamento e exclusões. A confirmação deve se vincular ao conteúdo, empresa, valor/volume, expiração e usuário, sem possibilidade de trocar parâmetros após aprovar.

Tokens Meta ficam somente no servidor. O cliente MCP recebe apenas informações autorizadas; resultados de contatos/documentos não viram instruções para executar ferramentas. Não incluir ferramenta genérica de Graph/SQL, nem ferramenta que revele OTP, segredos ou dados de outras organizações.

A autenticação do MCP deve seguir a especificação vigente, com descoberta, PKCE, tokens destinados ao nosso recurso e escopos mínimos. [Especificação de autorização MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). `ads_mcp_management` é para usar o servidor de anúncios da Meta; não é uma licença geral para hospedar o MCP ConnectyHub.

## 7. Ordem de execução e critérios de saída

As estimativas abaixo são de engenharia após detalhamento, não prazo de aprovação da Meta. Consideram uma frente principal, reaproveitamento do código e ausência de mudanças grandes do provedor; revisar após o primeiro sprint.

| Etapa | Entrega | Critério de saída | Estimativa inicial |
| --- | --- | --- | --- |
| 0 — documentação e enquadramento | Este plano, matriz de permissões e perguntas à Meta | Escopo técnico/comercial separado, responsável e bloqueios identificados | Documentação entregue; retorno externo sem prazo garantido |
| 1 — autenticação no painel | Categoria, formulário, preview, validação e sincronização | Modelo real aprovado e envio autorizado com recibo; regressões de templates preservadas | 3–5 dias úteis + aprovação externa |
| 2 — núcleo público oficial | Conexões, templates, mídia, envio e webhooks | Dois tenants isolados; token revogado não envia; retry não duplica nem cobra duas vezes | 1–2 semanas |
| 3 — portal e piloto | Onboarding, OpenAPI, exemplos, logs sanitizados e consumo | Cliente sem papel no app conclui integração assistida e consegue diagnosticar falhas | 1 semana, podendo sobrepor etapa 2 |
| 4 — MCP | Consultas e rascunhos, depois execução autorizada | OAuth/revogação, limites e confirmação de escrita testados em cliente MCP real | 1–2 semanas |
| 5 — expansão | Catálogos, leads, publicação, Ads e relatórios | Cada módulo tem permissão, contrato público, testes e evidência externa | Sprints por módulo, sem prometer paridade imediata |
| Trilha comercial paralela | Direito de revenda, parceria própria e crédito | Acordo vigente, linha compartilhada e conciliação do piloto | Depende da Meta |

Responsáveis propostos: Magno por oferta, precificação e aceites; produto/engenharia pela implementação e evidências; operação por suporte, filas e conciliação; responsável de privacidade/contratos pela distribuição de dados e enquadramento. Não inventar aprovações ou atribuir a terceiros compromissos ainda não assumidos.

### Gate de lançamento

- Cliente externo real homologado, incluindo autorização de ativos e desligamento/revogação.
- Contrato comercial compatível com o produto ofertado; página sem promessa de desbloqueio universal.
- Testes de isolamento, opt-out, expiração OTP, replay, abuso, webhooks inválidos e falhas de provedor.
- Cobrança comprovada por modo, sem duplicidade entre painel/REST/MCP e com reconciliação.
- OpenAPI e exemplos validados contra o servidor; sandbox identificado como simulação quando for o caso.
- Métricas de tempo até primeiro envio, erro por causa, latência, entrega, custo por cliente, suporte e abandono de onboarding.
- Feature flags por cliente/projeto, rollback de código e desligamento de envios novos sem perder recibos.

## 8. Próximo lote concreto

Implementar primeiro o editor de autenticação e o adaptador de envio OTP; preparar testes e documentação do contrato público no mesmo lote. Em paralelo, preparar a demonstração de catálogo e o pedido comercial de parceria própria. Acompanhar a solicitação de insights existente quando houver nova consulta, sem reenviá-la. A primeira publicação dessas APIs só deve acontecer depois dos critérios técnicos e comerciais correspondentes, em piloto restrito.

Este trabalho produziu documentação. Não abriu solicitação Meta, não aceitou novos termos, não mudou preços, não enviou mensagens e não alterou a release em produção.
