# Meta — permissões, evidências e pacote de solicitações

Consulta autenticada em 07/12/2026, somente leitura. Aplicativo **ConnectyHub Connect**, ID `1002348522666389`, portfólio `293619797157346`. Complementa o [plano do produto](plano-api-oficial-qr-mcp-2026-12-07.md).

**Atualização posterior no mesmo dia:** o titular autorizou antecipar pedidos. `whatsapp_business_manage_events` foi incluído na preparação do app e passou a Ready for testing; envio de revisão permanece desabilitado. Novos requisitos comerciais foram observados na Partnership Home. A matriz abaixo preserva a primeira auditoria; consultar o [registro de execução e estado mais recente](meta-solicitacoes-execucao-2026-12-07.md) antes de operar.

## 1. Evidência atual

| Tela consultada | Resultado observado | Limite da conclusão |
| --- | --- | --- |
| Casos de utilização | App Published; casos WhatsApp, Ads, leads, Instagram, Messenger, Pages, catálogo e Ads MCP cadastrados | Caso cadastrado não prova aprovação |
| WhatsApp → Become Tech Provider | “Congratulations! You are now a Tech Provider”; 2/2 passos; Business Verification e App Review Approved | Não comprova Solution Partner, direito de revenda ou crédito |
| WhatsApp → Permissions and features | `whatsapp_business_management`, `whatsapp_business_messaging`, `business_management`: Ready to publish | Confirmado com histórico de aprovação/renovação, não apenas pelo rótulo |
| App Review | `1123065153928058`: Review in progress, novas permissões `read_insights` e `instagram_manage_insights` | Ainda não aprovadas; não duplicar pedido |
| Revisão enviada em 21/11/2026 | Submission approved; cinco aprovações e demais acessos renovados listados abaixo | Consentimento de cada cliente continua separado |
| Catalog API → Permissions and features | `catalog_management`: Ready for testing, 14 chamadas exibidas | Chamadas de teste não comprovam acesso avançado externo |
| WhatsApp → Permissions and features | `whatsapp_business_manage_events` e `manage_app_solution`: Add to App Review | Não aprovadas nessa tela; pedir somente para uso demonstrável |
| Termos de Tech Provider | Versão exibida: 31/07/2026; texto lido autenticado em 07/12 | Nenhum aceite novo; não comprova acordo adicional da ConnectyHub |

Links administrativos: [revisão atual](https://developers.facebook.com/apps/1002348522666389/app-review/submissions/feedback/?submission_id=1123065153928058), [revisão aprovada de novembro](https://developers.facebook.com/apps/1002348522666389/app-review/submissions/feedback/?submission_id=1092207727013801), [casos de utilização](https://developers.facebook.com/apps/1002348522666389/use_cases/?business_id=293619797157346). Exigem acesso administrativo. Não registrar tokens ou dados de clientes nesses documentos.

Esta consulta substitui **apenas o estado atual** registrado em `meta-revisao-insights-2026-11-24.md` e `meta-tiktok-metricas-liberacao-2026-11-29.md`: naquela ocasião o pedido estava em rascunho; hoje está em análise. Preservar os documentos históricos.

## 2. Matriz de recursos

“Renovado” abaixo significa acesso listado como Renewed na submissão aprovada de 21/11, observado hoje. Não significa que todo cliente já concedeu a permissão ou que nosso contrato público já existe.

| Recurso | Permissões principais | Evidência em 07/12 | Próxima ação |
| --- | --- | --- | --- |
| WhatsApp: mensagens e mídia | `whatsapp_business_messaging` | Renovado; onboarding aprovado | Homologar contrato público e cliente externo |
| WhatsApp: modelos, WABA e assinaturas | `whatsapp_business_management` | Renovado | Reutilizar; autenticação é categoria de template, não novo scope |
| Ativos empresariais/onboarding | `business_management` | Renovado | Solicitar ao cliente apenas o necessário para a operação |
| Catálogos | `catalog_management` | Ready for testing | Prioridade de nova revisão, após fluxo demonstrável |
| Relatórios orgânicos Facebook/Instagram | `read_insights`, `instagram_manage_insights` | Review in progress | Aguardar decisão/atender retorno da solicitação existente |
| Anúncios e relatórios de Ads | `ads_management`, `ads_read`, `pages_manage_ads` | Renovados | Expor leitura primeiro; escritas com orçamento/autorização próprios |
| Leads de anúncios | `leads_retrieval`, `pages_manage_metadata` e acessos dos ativos necessários | Renovados | Homologar recuperação, webhook, finalidade e revogação por cliente |
| Facebook: publicação/comentários | `pages_manage_posts`, `pages_read_user_content`, `pages_manage_engagement` | Approved em novembro | Mapear operações implementadas e contrato público |
| Instagram: publicação/comentários | `instagram_content_publish`, `instagram_manage_comments` | Approved em novembro | Mesma separação entre permissão e funcionalidade |
| Descoberta de páginas/Instagram | `pages_show_list`, `pages_read_engagement`, `instagram_basic` | Renovados | Preservar seleção dos ativos pelo titular |
| Messenger e Instagram Direct | `pages_messaging`, `instagram_manage_messages`, `pages_manage_metadata` | Renovados | Respeitar elegibilidade e janelas de cada canal |
| MCP de anúncios hospedado pela Meta | `ads_mcp_management` mais permissões de Ads correspondentes | Renovado | Não confundir com MCP próprio ConnectyHub |
| Eventos de conversão WhatsApp | `whatsapp_business_manage_events` | Add to App Review | Segunda prioridade, apenas após implementar e demonstrar o caso |
| Soluções envolvendo aplicativos de parceiros | `manage_app_solution` | Add to App Review | Não pedir no MVP; confirmar necessidade do modelo específico |

As permissões de Instagram acima pertencem ao fluxo de Facebook Login usado no projeto. Um futuro Instagram Login tem outro conjunto de scopes; não misturar os dois contratos.

## 3. O que solicitar à Meta

### A. Catálogos — nova solicitação técnica prioritária

Preparar `catalog_management` para gerenciar catálogos autorizados de clientes. Isso não resolve bloqueio de política, propriedade compartilhada incorretamente, falta de papel ou associação inválida de conta de anúncios. Demonstração mínima: conectar empresa de teste → selecionar catálogo autorizado → listar itens → criar/atualizar item de teste → mostrar resultado → revogar conexão. Só demonstrar exclusão se a funcionalidade estiver implementada e houver item de teste descartável.

**Entregáveis antes do envio:** fluxo funcional, chamada exigida para teste quando aplicável, vídeo com áudio/legendas claros, usuário de revisão com dados de teste, URL exata, instruções, política de privacidade e exclusão de dados. Não pedir acesso apenas porque um botão existe no painel Meta.

Rascunho de justificativa, a adaptar ao comportamento realmente implementado:

> ConnectyHub enables authorized business users to manage their own product catalogs through our software. The user connects their business, selects an eligible catalog and explicitly manages its items. We request catalog_management for these user-directed catalog operations. Catalog data is isolated by customer and is not used for unrelated purposes. Reviewer steps and a screencast demonstrate the implemented operations and revocation flow.

Este texto é uma minuta, não uma declaração de que o novo fluxo já passou por homologação.

### B. Insights — pedido já em análise

Não abrir outra solicitação. Manter o material existente, verificar se o revisor consegue acessar o fluxo e responder somente ao que for solicitado. Após aprovação, validar com usuário externo sem papel no aplicativo e solicitar novo consentimento quando o token do cliente não incluir o scope. Não liberar relatórios vazios como se a aprovação já tivesse ocorrido.

### C. Eventos de conversão WhatsApp — segunda frente

Implementar captura de eventos consentidos e deduplicação, definir finalidade de mensuração, vincular cada evento à empresa correta e preparar demonstração antes de solicitar `whatsapp_business_manage_events`. A documentação indica esse scope para o uso de Marketing Messages API com Conversions API; ele não é requisito universal de OTP ou templates. [Guia oficial de configuração](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-solution-partners).

### D. Parceria própria e autorização comercial — trilha separada

Tech Provider é uma base técnica já confirmada. Os termos atuais restringem revenda, taxas pelo uso da plataforma e acesso de terceiros fora do modelo permitido; um acordo de parceria pode alterar direitos específicos. Confirmar o enquadramento antes de oferecer API de revenda ou distribuição por outras plataformas. [Termos vigentes consultados, seções 5 e 9](https://www.facebook.com/legal/BM-tech-provider-terms).

Preparar contato com suporte/parcerias Meta, sem enviá-lo nesta etapa, solicitando:

1. Requisitos atuais para a trilha própria de Solution Partner / Technology Partner com Reseller add-on, identificando o aplicativo e o portfólio acima.
2. Elegibilidade, documentos, instrumento contratual e processo para linha de crédito e vínculo de cobrança às WABAs dos clientes.
3. Confirmação expressa sobre API ConnectyHub consumida por sistemas dos clientes e por software houses com clientes finais; responsabilidades de onboarding, termos e dados de cada participante.
4. Direitos de faturamento, margem e uso de marca permitidos para essa oferta.
5. Necessidade ou não de `manage_app_solution` para o modelo escolhido; não habilitar por suposição.
6. Limites de onboarding, qualidade, volume e critérios para evolução de parceria aplicáveis à nossa conta.

Minuta de assunto: **ConnectyHub — own partner/reseller eligibility, customer API integrations and credit line**.

Minuta de descrição: “We are a verified WhatsApp Tech Provider operating app 1002348522666389. We plan to offer our own software integration API and MCP interface to authorized business customers, with a later platform offering for software companies. Please confirm the contractual track, permitted downstream integrations and requirements for our own reseller entitlement and customer billing credit line. We have not enabled this proposed resale billing model.”

Confirmar a última frase com o responsável financeiro antes do envio; o estado global de faturamento de todas as WABAs não foi auditado nesta consulta. Não enviar credenciais nem dados de clientes no chamado inicial.

### E. Autenticação e MCP próprio

Autenticação usa template da categoria `AUTHENTICATION` e permissões WhatsApp existentes; não foi identificado um scope adicional denominado “autenticação”. Implementar o formulário e o envio, então submeter o modelo à revisão normal de template. [Categorias de modelos](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization).

Para hospedar MCP ConnectyHub, implementar nossa autorização e validar o uso das APIs subjacentes. `ads_mcp_management` autoriza acesso ao produto MCP da Meta, não substitui essas obrigações. Não há pedido genérico “liberar tudo via MCP”.

## 4. Pacote de revisão reutilizável

| Artefato | Conteúdo obrigatório | Estado nesta entrega |
| --- | --- | --- |
| Descrição por permissão | Usuário, ação, dado acessado e motivo indispensável | Minuta de catálogo acima |
| Roteiro do revisor | Login, empresa de teste, caminho exato e resultado esperado | Sequência definida; URLs/credenciais após implementação |
| Screencast | Login/autorização → ação real → resultado → revogação | Não gravado para os novos recursos |
| Ambiente de teste | Dados fictícios, conta externa e permissões compatíveis | Preparar no sprint do módulo |
| Tratamento de dados | Finalidade, retenção, exclusão, operadores e segregação | Mapear por endpoint; atualizar política quando necessário |
| Allowed usage / Data handling / Reviewer instructions | Respostas consistentes com o produto e vídeo | Preencher somente com fatos verificados |
| Evidência de aprovação | ID, data, scope e estado vistos no painel | Inventário atual registrado acima |

Credenciais de revisão devem ser fornecidas pelo campo seguro do provedor, nunca pelo Git. Não cancelar a solicitação atual para incluir novos scopes sem avaliar o impacto no processo em andamento.

## 5. Diagnóstico que o produto deve apresentar

Para uma falha de acesso, conferir em ordem: (1) implementação do recurso; (2) aprovação do aplicativo; (3) consentimento e validade do token; (4) papel e ativos selecionados; (5) elegibilidade/políticas/qualidade/limites; (6) direito contratual e plano ConnectyHub. Exibir a causa com ação clara, por exemplo “Reconectar e autorizar catálogo”, “Revisão Meta em análise” ou “Conta com restrição na Meta”.

Não reutilizar credenciais de outra empresa, ativos próprios ou canal QR para contornar recusas. A separação acima permite acelerar o que depende de nós e tratar corretamente o que depende da Meta.
