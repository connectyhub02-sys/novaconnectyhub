# Meta — tentativa de antecipação das solicitações

Data: 07/12/2026. Executado após o titular pedir solicitar as permissões antes de desenvolver a oferta completa, aproveitar o período de análise e liberar recursos gradualmente. Consulta pelo Chrome autenticado, aplicativo ConnectyHub Connect `1002348522666389`, portfólio `293619797157346`.

## Resultado concreto

**Nenhuma nova submissão de App Review ou candidatura comercial foi enviada.** Houve uma alteração preparatória: inclusão de `whatsapp_business_manage_events` no aplicativo/caso de uso, passando de Add to App Review para **Ready for testing**, com zero chamadas de teste. Esse estado não representa envio à análise nem aprovação.

| Frente | Ação executada | Resultado observado |
| --- | --- | --- |
| Catálogos | Aberto Actions de `catalog_management` | Add to App Review desabilitado; Ready for testing; 14 chamadas de teste exibidas |
| Eventos WhatsApp | Acionado Add to App Review na linha ainda não adicionada; depois conferido Actions | Recurso adicionado à preparação/testes. Add to App Review do menu permanece desabilitado |
| Insights | Consultada revisão e detalhes | `1123065153928058` continua Review in progress para `read_insights` e `instagram_manage_insights`; preservada |
| `manage_app_solution` | Considerado no escopo do plano | Não adicionado: necessidade do modelo de aplicativos parceiros ainda precisa ser estabelecida; não é requisito genérico de uma API própria |
| Parceria própria | Acessada Partnership Home, continuada a candidatura existente e selecionado Technology Partner para consulta | Cadastro do portal Complete, mas qualificação insuficiente e Claim badge desabilitado |
| Contato de programa | Aberto Get program support | Página informa acesso restrito aos membros inscritos no programa; nenhum chamado enviado |

O botão técnico desabilitado foi observado diretamente. A revisão de insights simultânea é um fato, mas a tela não explicou se ela é a única causa do bloqueio. Não atribuir causalidade exclusiva nem prometer que o botão será liberado automaticamente quando a análise terminar.

## Requisitos comerciais mostrados para a ConnectyHub

Fonte: [Partnership Home](https://partnershiphome.atmeta.com/s/), após entrar no portfólio ConnectyHub e abrir Continue badge application → Technology Partner.

- Conta de desenvolvedor: Complete.
- App Review de mensagens avançadas: Complete.
- Elegibilidade: **1 de 4 critérios atendidos**.
- Contas de mensagens ativas: **1**, mínimo **10**.
- Média diária de mensagens enviadas: **0** no indicador do programa, mínimo **2.500**.
- Blueprint training: **Not met**.
- Qualidade: **Met**; zero dias de baixa qualidade WhatsApp no mês e taxa de bloqueio Messenger 0,0%.
- Claim badge: desabilitado.
- Meta Performance Accelerator: etapa posterior ainda não concluída; nenhum termo novo aceito.

Esses números pertencem ao indicador de elegibilidade do programa. Não equivalem ao total de chamadas API do aplicativo nem comprovam ausência de mensagens na operação. O guia informa janela de sete dias para média de mensagens e de 28 dias para contas ativas. [Requisitos oficiais](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/upgrade-to-tech-partner).

Atingir o badge não comprova por si só direito de revenda, Reseller add-on, concessão de crédito ou vínculo de cobrança de WABA. A trilha comercial exige confirmação específica. O volume necessário deve vir de uso legítimo dos clientes; treinamento deve ser concluído pela pessoa responsável e reconhecido pela Meta.

## Canais de suporte conferidos

1. Developer Support → Create compliance ticket: aceitou o App ID para avançar ao seletor, mas exibiu aviso de falta de e-mail no perfil empresarial. Os assuntos disponíveis eram Data Handling Questions e App Re-review.
2. Ao selecionar App Re-review, o formulário passou a exigir que a Meta tivesse solicitado informações em uma reavaliação. A consulta sobre novas permissões não correspondia a esse fluxo. Não marcada a declaração de que a Meta pediu informações, não preenchida justificativa falsa, formulário cancelado.
3. Partnership Home → Support → Get program support abriu `https://www.facebook.com/business/fmpsupport`, que restringiu o conteúdo a participantes inscritos.
4. Get operational support abriu Business Support Home; na superfície consultada apareceram assistente e histórico, sem formulário aplicável de candidatura/parceria. Nenhum chamado, chat ou solicitação comercial enviado.

O endereço público antigo Become a partner abriu em branco; o caminho funcional foi a Partnership Home indicada pela documentação oficial. A candidatura ficou aberta no Chrome para conferência dos critérios. Não houve assinatura, aceite, crédito contratado, alteração de ativos de clientes ou cancelamento da revisão existente.

## Preparação do próximo pedido técnico

Título sugerido para um canal aplicável de suporte: **Additional permission review unavailable while insights submission is in progress**.

Texto preparado localmente, **não enviado**:

> App: ConnectyHub Connect (1002348522666389). Business portfolio: 293619797157346. Submission 1123065153928058 shows Review in progress for read_insights and instagram_manage_insights. We are preparing additional requests for catalog_management and whatsapp_business_manage_events. Both show Ready for testing, but Actions > Add to App Review is disabled. Please identify the missing prerequisite and whether a separate draft is possible while the current review runs. Please preserve the current insights submission; we are not requesting cancellation. Additional integration features and review demonstrations are being prepared. Please confirm the required test calls and demonstration material. Also, please clarify whether manage_app_solution applies only to managing partner app solutions or is required for our planned customer-facing integration API.

Pedido comercial já especificado em [permissões e revisão](meta-api-permissoes-e-revisao-2026-12-07.md), agora complementado pelos critérios reais do programa. Não deve ser descrito como protocolado.

## Ordem de trabalho ajustada

1. Antecipar todo protocolo que esteja disponível e tenha evidência verdadeira; preservar os pedidos já em análise.
2. Para permissões que exigem demonstração, implementar primeiro o mínimo demonstrável, executar testes em ativos próprios/de teste autorizados e gravar o fluxo real. Não esperar a conclusão de toda a API/MCP para preparar a revisão.
3. Desenvolver o restante em paralelo à análise: adaptadores, contratos, isolamento, cobrança e interface. Recursos sem aprovação/capacidade real ficam desabilitados para efeitos externos, com estado Em análise ou Em preparação conforme o caso.
4. Homologar e liberar por módulo, sem condicionar a programação de autenticação às permissões de catálogo/eventos, que têm finalidades diferentes.
5. Tratar parceria comercial em paralelo com treinamento e evolução legítima da base de clientes. Não prometer aprovação em prazo fixo nem confundir a quantidade de permissões com os requisitos de qualificação comercial.

Este turno não iniciou implementação da API ou autenticação e não alterou a VPS. O avanço verificável foi a preparação de eventos, a identificação dos bloqueios e o registro do processo de candidatura existente.
