# Contexto da ConnectyHub

## Atendimento por voz — 23/12/2026

A única seção para configurar a linha é Agentes → Comportamento → Ligações de WhatsApp, entre Voz e Conversa. A voz vem de Voz, com verificação de consentimento. Em Ligações, Atividade mostra as últimas 30 chamadas da linha. Listas e campanhas usa as listas oficiais e a permissão da empresa atual. Importar contatos do atendimento não é consentimento para campanha. Histórico do SDR é separado do simulador. O receptor acompanha as reservas elegíveis da Agenda para o contato de teste. O Max pode consultar o piloto e orientar a revisão de uma campanha oficial. Toda chamada de saída, inclusive retorno de chamada perdida ou com horário marcado, exige mensagem prévia e confirmação explícita do contato pelo WhatsApp para aquela tentativa. Nunca discar por simples ativação, silêncio ou agendamento. O simulador de SDR não faz ligações. Consulte [limites e operação da recepção](recepcao-voz-2026-12-23.md).

## Confirmação de chamadas de saída — 23/12/2026

O clique em campanha oficial, a reserva da Agenda, uma ligação perdida e o consentimento para contato permitem combinar um horário. Toda discagem do agente exige uma pergunta no WhatsApp na hora combinada e uma resposta afirmativa nova, inequívoca, vinculada à empresa, linha, contato, conversa e versão da reserva. A confirmação vale para uma tentativa por até cinco minutos e termina antes se o horário reservado acabar. Silêncio, recusa, troca de horário, mudança na conversa, opt-out e resultado incerto impedem a tentativa. Campanhas coletivas continuam exclusivamente na API oficial. A qualificação comercial usa o roteiro do agente e os campos já respondidos no arquivo do lead. Suporte começa pelo problema apresentado.

O piloto reconhece serviços da Agenda com nome iniciado por “Ligação”, “Retorno telefônico” ou “Chamada de voz”, sem Meet. Requer executor interno supervisionado para uma reserva específica, com CH_TEST_BOOKING_ID e destino validado. A simulação do painel não habilita esse executor. Não configurar disparos nem rodar testes com pessoas reais sem autorização.

## Agenda por períodos e identidade das integrações — 22/12/2026

Configuração em seis passos no painel do cliente e no administrativo. Os horários são salvos na confirmação, antes das opções de loja e do Google. Turnos sem datas continuam semanais. Quando preenchidas, as datas `startDate` e `endDate` de cada turno delimitam os dias de abertura, inclusive os extremos. O turno noturno pertence ao dia de início. Turnos são somados e folgas prevalecem. A disponibilidade e a transação de reserva devem aplicar a mesma regra.

A escolha de site, WhatsApp ou ambos vale para itens agendáveis da loja. O botão de reserva de mesa é independente. Preservar compras, delivery e o canal da conversa original. O Meet é opcional por atendimento individual e solicita uma sala por reserva. A remarcação atualiza o mesmo evento. A conexão real depende de autorização da conta Google.

Usar os logotipos SVG coloridos dos provedores em abas, conexões e ações de integração. Identificar o produto com texto e disponibilizar links relevantes. Reutilizar as marcas de Google Agenda e Meet em `src/components/brand/google-workspace.tsx`, Meta em `src/components/brand/meta-logo.tsx` e as marcas de canais em `src/components/marketing/brand-icons.tsx`. Indicar o estado da conexão separadamente.

## Automações da empresa e da plataforma — 22/12/2026

A empresa usa Automações no painel do cliente ou no espelho da operação. Os submenus separam relacionamento, Instagram e Facebook e acompanhamento. A operação interna com permissão de administrador também recebe os fluxos de assinatura, carrinho, cobrança e histórico da plataforma. O antigo /admin/automacoes redireciona para o mesmo ambiente. A seleção da empresa continua no seletor do painel.

Status dos leads usa a empresa da operação para consultar o número e salvar apenas visualização, reação ou comentário. As demais rotinas de publicação mantêm o escopo anterior. Nas retomadas da sede, o número precisa estar conectado à organização interna ativa e vinculado ao agente de WhatsApp da plataforma no mesmo setor. O agente da conversa e os responsáveis continuam sendo conferidos antes do envio. Não reabrir as 23 falhas de verificação anteriores à publicação.

Atividade ao vivo acompanha as últimas 100 execuções de relacionamento, com atualização a cada 10 segundos enquanto a seção estiver visível e ativa. O CSV usa a data da última atualização no fuso da empresa e inclui todas as linhas do período, independentemente da busca. A partir de 50 mil registros é preciso dividir o período. Resultados agrupa os envios por tipo nos últimos 1, 7, 30 ou 90 dias e atualiza a cada minuto. Conta envios com resposta nas 48 horas seguintes. A venda confirmada é associada à recuperação do próprio pedido ou à última retomada do lead nos sete dias anteriores ao pagamento. A atribuição indica associação temporal.

## Google Agenda, Meet e lembretes — 21/12/2026

A empresa escolhe a conta Google por atendimento individual com uma vaga. A conexão exige autorização explícita no painel. Novas reservas consultam a disponibilidade do calendário principal. Criação, remarcação e cancelamento partem da ConnectyHub. O painel mostra a sincronização e permite nova tentativa. A desconexão preserva eventos já criados no Google. Meet e convite por e-mail são opcionais e começam desligados. As mesas, os pedidos e o checkout não dependem do Google.

O lembrete de WhatsApp é programado para 30 minutos antes, inclusive com presença confirmada, para o cliente e os responsáveis habilitados para avisos operacionais. É necessário um canal válido e são respeitadas as preferências de contato. Horários reservados já dentro dos 30 minutos não geram outro lembrete. A sala do Meet, quando disponível, é enviada aos dois lados e incluída no lembrete. A agenda da sede aceita o atendente interno apenas se estiver no canal conectado da própria sede.

## Agenda na loja — 21/12/2026

A vitrine e a página existente de cada item continuam como entrada. Não criar uma página independente de reserva. A aba Loja na configuração da agenda escolhe o canal dos itens com destino de agendamento. O formulário é preservado nas configurações anteriores e novas agendas começam pelo WhatsApp. A reserva de mesa é opcional e separada do cardápio, do carrinho e da entrega. Exige mesa com horários e canal habilitado. O atendimento usa a referência pública do item, limitada ao catálogo da conversa. Abrir o WhatsApp não reserva o horário. A gravação continua condicionada à escolha do cliente e à validação da disponibilidade.

## Consultas e Pesquisa — 21/12/2026

Empresas por telefone (`local.phone.companies`) usa a carteira de consultas no painel, nos agentes de WhatsApp e em `POST /api/v1/intelligence/execute`. O preço inicial é R$ 0,97 (97 créditos, sem desconto) por consulta com um ou mais CNPJs, com finalidade e autorização. A reserva é liberada sem consumo quando não há correspondência. A consulta é individual. O uso interno não movimenta a carteira. A consulta avulsa reabre o recibo salvo.

O cruzamento procura estabelecimentos ativos na base pública do CNPJ e envia somente o CNPJ à BrasilAPI quando habilitada sem custo. O telefone não é enviado a buscadores automaticamente. Nos relatórios cadastrais por telefone o complemento está incluído após concluir ou reabrir o relatório real. Apenas a operação interna tem prévia real gratuita. O complemento atualizado tem data própria na exportação. O recibo original permanece intacto. [Atualização da base](../deploy/ops/README.md).

Nas perguntas do CRM o cliente pode ativar a verificação pelo agente, com orçamento por lead e por dia. O número deve corresponder ao do próprio lead. O resumo no arquivo do lead indica possíveis vínculos, sem mudar o nome ou a empresa declarados. Uma regra nova tem validade de 24 h. Não habilitar cobranças automaticamente nos agentes existentes.

O catálogo de referência da APIBrasil tem 650 produtos. O painel oferece por padrão os serviços executáveis e deixa o inventário de integrações para a administração. A operação interna usa a unidade ativa validada pelo servidor, o custo do fornecedor e o histórico exclusivo de `admin_internal`. O cliente usa a carteira de consultas, seus direitos por serviço e a tarifa de venda. Manter a simulação gratuita identificada e exigir revisão de preço e confirmação antes do envio pago. Respostas incertas exigem conferência no histórico e no fornecedor, sem reenvio automático.

O contrato de operadora e portabilidade informa a prestadora de origem e os eventos retornados. Não comprova titularidade, vínculo empresarial ou linha ativa. Conferência cadastral compara dados já fornecidos com autorização. Para ampliar a cobertura, conferir finalidade, entradas, retorno permitido, tarifa e homologação por produto. A lista pública do fornecedor inclui também assinaturas, comunicação e operações fora do escopo de consulta. Consultar o [estado operacional](estado-operacional.md) para números publicados e evidências de execução.

## Menu da operação própria — 19/12/2026

O primeiro bloco do administrador espelha as ferramentas do cliente, com duas exceções no grupo Meu escritório. “Meus projetos” e “Minhas compras” são exclusivos do painel do cliente, inclusive na busca. Mantenha a regra de visibilidade dos projetos contratados no cliente. No administrativo, a gestão permanece em Infraestrutura e em Projetos e chaves. Links antigos de projetos levam a Infraestrutura, e os de compras levam ao início da operação.

## Integrações Google, YouTube e Bing na API v1 — 18/12/2026

O contrato de /api/v1/integrations usa escopos dedicados em integration-policy.ts. Os parâmetros ficam em integration-contract.ts e alimentam a validação e a referência em integration-documentation.ts. O projeto oficial, os limites e a administração privada da ConnectyHub são compartilhados. As chaves anteriores conservam o escopo. A empresa conecta e seleciona seus ativos no painel. A API nunca escolhe outra organização pelo corpo ou pela URL. A aprovação de vídeo exige revisão de canal e versão e o estado da fila é distinto da confirmação externa. Conferir o [estado por canal de acesso](integracoes-painel-api-2026-12-18.md) antes de anunciar disponibilidade.

## Consultas e Pesquisa — decisão de 17/12/2026

- Exibir em reais o saldo, a compra, os limites, as tarifas e o extrato de consultas para o cliente e o administrador. Preservar custos, tarifas publicadas, sugestões de venda e descontos dos pacotes. Sem aplicação de acréscimo linear de 70%.
- Manter a carteira de consultas independente de IA e voz. Os contratos técnicos e lançamentos antigos usam 100 unidades por real. Não converter novamente os saldos armazenados.
- A página pública informa preços por uso e disponibilidade. O cliente escolhe o pacote no painel. O teste grátis da plataforma não inclui consumo real de consultas. A emissão de chaves fica no administrativo.

## Max interno da ConnectyHub — 16/12/2026

A versão 1 do vínculo oferece o catálogo dos dois painéis. A versão 2 acrescenta operações privadas para o computador do Max interno habilitado no servidor. Ver [escopo e operação](max-interno.md). O Max se reporta a Magno e responde consultas de operação sem delegá-las ao Codex. Consultas de cliente usam a empresa selecionada, mantendo o contrato pagador de IA separado da empresa de execução e da carteira de Consultas. Confirmações de alterações exigem proposta e recibo. Distinguir menus mapeados, dados relacionados e efetiva execução de cada comando. Não vincular computadores de clientes à identidade administrativa. Controle do vínculo em Desenvolvimento → Max interno. Manter a compatibilidade do catálogo com a versão 1.

O Max recebe as capacidades básicas em cada abertura de voz. Consulte a [cobertura por menu](max-cobertura-paineis.md) e o [inventário de fontes](../src/lib/panel-map/inventory.json). Bloquear pelo controle administrativo suspende os recursos pagos e mantém o login. A resposta automática do WhatsApp depende do interruptor individual do atendimento. Não inferir esse estado pelo campo de revisão do agente. Para alterações diretas, distinguir proposta, confirmação e recibo. Em controles assistidos verificar novamente o estado após o comando.

## Universo ConnectyHub e administração de integrações — 16/12/2026

ConnectyHub e Max compõem um produto com dois repositórios. Ver [plano, inventário do Max e critérios do piloto](universo-connectyhub.md). A cidade é o escritório para trabalho real, com representação visual local opcional. A primeira integração prevista é o aviso de pagamento confirmado ao Max da empresa. Não reativar o escritório antigo nem distribuir o perfil interno do Max aos clientes.

A gestão de APIs, MCP e documentação é privada da plataforma. Administrador de uma empresa cliente não é administrador da ConnectyHub. Usar Desenvolvimento → Projetos e chaves em `/admin/desenvolvedores` e a referência em `/admin/documentacao`. Os recursos de WhatsApp e Meta mantêm telas administrativas próprias. Preservar o contrato pagador de IA, os identificadores, escopos e segredos das integrações já autorizadas. As rotas de consumo seguem autenticadas. O Estúdio e Consultas são ferramentas do produto e independem da exposição de chaves ao cliente. Orientações históricas de autoatendimento ou publicação da documentação ficam superadas por esta decisão.

## Regras de produtos no cadastro e nas respostas sociais — 16/12/2026

Somente uma regra ativa de bloqueio total impede o cadastro ou a edição de um produto por conteúdo. Conferir nome, descrição e categoria antes de gravar e antes de publicar cada item importado. Preservar produtos antigos. Na geração das respostas sociais, retirar do catálogo apresentado ao modelo os itens que correspondam ao bloqueio total, responder com a mensagem configurada quando aplicável e verificar de novo o texto e as referências dos produtos antes do envio. Regras de aviso ou restritas ao checkout continuam com alcance próprio.

## Atendimento unificado — 15/12/2026

Atendimento reúne numa lista as conversas privadas de WhatsApp por aparelho, Instagram Direct e Facebook Messenger. O filtro de canal combina com Todas e Não lidas. Resposta, rascunho, intervenção e bloqueio social respeitam a conversa original. Não identificar pessoas pelo nome entre redes. WhatsApp oficial permanece separado para coexistência, modelos e campanhas.

Em Agentes, marcar Instagram Direct ou Messenger e salvar expressa a autorização de envio naquele canal, sem uma segunda confirmação. Se a liberação da empresa ainda estiver pendente, o servidor valida acesso, plano, permissões e prontidão da Meta e confirma a seleção gravada no agente antes de habilitar o envio. Não propagar a intenção de autorizar em clones ou outras edições. Respeitar o horário e a disponibilidade do agente. Desmarcar e salvar interrompe o atendimento do agente no canal e preserva a conexão. Manter a revisão manual anterior até nova seleção explícita e a restrição da conta de revisão. Comportamento é comum aos canais privados habilitados. O processamento e o envio da Meta ficam separados do motor do aparelho. Não alterar o WhatsApp para adaptar recursos das outras redes.

Nas mensagens privadas automáticas do Instagram Direct e Messenger, o agente conversa sem sugerir alternativas para o contato clicar. Não gerar menus de respostas nem enviar opções de execuções antigas. Com mensagens interativas habilitadas, oferecer o botão Ver catálogo somente quando a pessoa pedir ou aceitar e a loja estiver disponível. O link vem do servidor. Manter as ações de comentários, o checkout e o atendimento do WhatsApp em seus próprios fluxos.

Ao responder uma consulta de preço ou explicar um produto identificado no Direct ou Messenger, o agente pode incluir a página específica da loja junto da explicação. Validar a conversa, o lead, a empresa, o agente, a disponibilidade e as restrições dos itens no envio. Consultar as regras ativas do painel no momento do envio, inclusive para a regra inicial. Uma regra desligada deixa de bloquear. Se a leitura falhar, preservar a resposta sem incluir o botão de produto. Preservar perguntas em texto e a voz configurada. Registrar separadamente o envio do link e a abertura da página pelo rastreamento já existente na loja.

No Direct e no Messenger, para compras privadas com envio automático e mensagens interativas, o agente propõe itens e quantidades. O servidor valida o catálogo e mostra um resumo em texto. A escolha explícita de Pix ou cartão de crédito em até 30 minutos sobre o resumo entregue abre um pedido meta_private com um botão para o checkout da loja. Evitar dados de cartão no chat. A confirmação automática depende do pagamento aprovado no Asaas e do pedido confirmado com o mesmo valor, além da janela de atendimento e das permissões do canal de origem. Manter separado do atendimento por WhatsApp e das automações de comentários.

O botão Falar no WhatsApp é comum ao Direct e ao Messenger em lojas e na empresa interna. Exige um único número conectado ao mesmo agente e organização, fora de conexões de API de terceiros. Um clique registra intenção. A mensagem privada recebida na instância certa com o código válido por 24 horas autoriza o vínculo reversível por canal. Os identificadores, históricos e pedidos originais são preservados. Telefone digitado, nome, endereço IP e navegador compartilhado não autorizam unir perfis sociais. Não iniciar mensagens de WhatsApp por um número informado no Direct ou Messenger. No site e na loja, distinguir visitante quente por clique de uma conversa iniciada com código. Respeitar as preferências de rastreamento, localização e avisos.

No Arquivo do lead, um administrador da empresa pode confirmar ou desfazer vínculos de conversas privadas da mesma pessoa em canais diferentes. A tabela `lead_private_channels` registra as referências sem fundir fichas. Direct, Messenger e WhatsApp por aparelho podem consultar contexto limitado das conversas vinculadas. Na preparação de respostas privadas no WhatsApp, com memória do lead, armazenamento e contexto compartilhado ativos, validar empresa, agente, instância e conversa antes de consultar a ficha social. Priorizar a origem explícita da passagem ou a conversa social mais recente. Usar resumo, preferências e trechos filtrados para evitar repetir perguntas. O WhatsApp atual prevalece. A consulta é opcional, isolada por turno, com limite de um segundo. Não misturar a memória com dados de pedido, pagamento, endereço, permissões ou histórico persistente do WhatsApp. Não criar vínculos automáticos por nome ou reutilizar dados de pagamento.

 O vínculo da empresa da plataforma é resolvido no servidor e limitado aos seus próprios agentes internos. Contas conectadas fornece os ativos e permissões. Eventos e autorização de envio por canal são etapas distintas. Automações controla regras públicas, palavra-chave, primeira mensagem privada, continuidade após retorno da pessoa e follow-up. Publicações permanece em Redes sociais. Preservar o acesso de avaliação isolado e a revisão humana nessa conta.

## Edição e relógio de campanhas oficiais — 11/12/2026

Na pausa automática, cartão e modal separam **Próxima verificação** (`retry_after`, contagem local) de **Liberação estimada de capacidade** (`nextObservedReleaseAt` da conta do remetente). Nunca usar o prazo de retry como previsão de liberação. Mostrar data/hora em Brasília, incerteza e liberação parcial; previsão vencida aguarda atualização. Reutilizar o feed sem consultas extras.

Rascunhos e campanhas com horário futuro ainda não iniciadas podem ser editados no mesmo registro. Público original fica congelado por padrão; mudanças de lista são explícitas. Abrir edição não suspende o agendamento; salvar volta a rascunho, libera a fila e exige nova confirmação. Não editar recuperação, envios iniciados ou dados de contatos já processados. Confirmação deve conferir a versão revisada. Cartão e acompanhamento mostram contagem regressiva local até o horário ou a próxima tentativa automática; zerar não garante envio nem restauração total do limite Meta. [Implementação e verificação](meta-campanhas-edicao-relogio-2026-12-11.md).

## Fila de campanhas por conta comercial — 10/12/2026

Uma campanha por conta BUSINESS pode enviar por vez, compartilhando a fila entre os números da conta. A campanha iniciada conserva prioridade durante pausas por capacidade; as seguintes aguardam. Pausa manual conserva a posição até retomar ou cancelar. Nova campanha confere fila/capacidade e bloqueia envio imediato quando indisponível, oferecendo rascunho ou programação na fila. Rascunho não reserva posição nem envia; confirmação explícita continua obrigatória. Horário programado é início mínimo, sujeito à campanha anterior e à capacidade, sem garantia de pontualidade. A regra deve ser aplicada também no servidor, inclusive antes de cada envio. [Implementação e verificação](meta-campanhas-fila-conta-2026-12-10.md).

## Capacidade das campanhas oficiais — 10/12/2026

Exibir limite e restrições na própria aba Campanhas em indicador compacto com relógio e contador ao lado de Nova campanha; interrogação abre diálogo central, sem banner permanente. Explicar a janela móvel e mostrar contagem regressiva da próxima redução estimada do uso quando houver histórico, sem prometer reset total ou desbloqueio. O contador roda apenas no navegador, sem consultas a cada segundo. O teto pertence ao portfólio/conta comercial BUSINESS da Meta, compartilhado por seus números e WABAs; não somar franquias por telefone nem juntar contas diferentes. Distinguir qualidade do número de permissão/capacidade de envio. Meta fornece teto e diagnóstico; saldo fora de bloqueio confirmado é estimativa explícita com destinatários únicos, entregas e pendências em janela móvel de 24h. Não inventar saldo global exato, reset à meia-noite ou horário garantido de liberação. Atualização usa a cadência das campanhas e cache de diagnóstico. [Implementação e evidências](meta-campanhas-painel-2026-12-10.md).

## Campanhas oficiais — retomada automática, 09/12/2026

Após a confirmação inicial, limites temporários de consulta Meta devem mostrar motivo e contagem regressiva, com retomada pelo servidor e esperas progressivas até a liberação. O usuário pode interromper a retomada ou cancelar. Pausa manual, problemas de saldo/permissão/modelo e envios incertos não autorizam repetição automática. Preservar chaves por destinatário, opt-outs e registros anteriores. [Regras e estado verificado](meta-campaign-auto-resume-2026-12-09.md).

## Consultas — fornecedores mantidos, 09/12/2026

Decisão posterior do titular: manter APIBrasil para expansão de consultas pagas, SerpApi para pesquisa web e fontes gratuitas atuais (BrasilAPI, ViaCEP, validações locais). Retirar BigDataCorp, Twilio Lookup, ZeroBounce e Serpro do produto de consultas, sem apagar histórico, contratos anteriores, saldos ou credenciais armazenadas. A escolha de manter SerpApi não autoriza compra de plano, recarga ou implementação de mecanismos adicionais. Sua integração atual é uma página de resultados orgânicos do Google; demais recursos continuam futuros.

## Listas de contatos para campanhas oficiais — 09/12/2026

Listas nomeadas pertencem à conta/organização e podem ser preparadas antes das campanhas. Importação em duas etapas, com conferência de válidos, repetidos e erros; salvar apenas válidos após confirmação e impedir arquivos estruturalmente inválidos ou sem contatos aproveitáveis. Campanhas escolhem uma lista salva ou recebem contatos digitados. A preparação copia o público e a versão da lista atomicamente; edições e arquivamento posteriores não alteram campanhas já preparadas/agendadas. Nomes continuam vinculados aos respectivos telefones; importação nunca remove opt-out nem dispara mensagens. [Implementação, formatos e validação](meta-contact-lists-2026-12-09.md).

## Consultas — gestão unificada em Planos, 09/12/2026

Decisão do titular: centralizar fornecedores, catálogo completo, custos contratados e preços de venda editáveis em Planos → Consultas e Pesquisa. O cliente vê descrições, filtros e tarifas em créditos, sem nomes de fornecedores ou custos. Preço do serviço determina consumo; pacote determina saldo adquirido. Margem é estimativa e sugestão configurável. Preservar controles de operação, histórico e permissões; precificar inventário não habilita execução. [Implementação e verificação](consultas-catalogo-unificado-2026-12-09.md).

## APIBrasil — decisão de produto, 09/12/2026

Integrar o portfólio APIBrasil ao painel e precificar para revenda com margem, reutilizando a carteira de consultas, API e agentes. Titular gerencia cartão e recarga diretamente no fornecedor. O catálogo completo não equivale a conectores homologados: distinguir inventário, configuração e execução real. Não impor licença adicional de revenda como requisito estabelecido sem evidência. Catálogo e pacotes preparados, hipóteses de margem e pendências em [integração APIBrasil](apibrasil-integracao-2026-12-09.md); publicação confirmada fica no estado operacional.

Implementação de 10/12: os quatro conectores revisados passam a HTTPS direto; MCP fica fora da execução de consultas. O diagnóstico usa amostras fixas de homologação sem cobrança e não ativa serviços. Cadastro PJ salvo no fornecedor, saldo observado zero; homologação não comprova execução paga. O portfólio continua distinguindo os quatro conectores dos 644 itens sem implementação. [Detalhes e verificação](apibrasil-https-catalogo-2026-12-10.md).

## Consultas e Pesquisa — decisão de produto, 08/12/2026

Decisão complementar do titular: pacotes de consulta permitem selecionar serviços, além de preço e créditos, em Admin → Planos. Compras somam permissões por serviço e preservam os snapshots contratados; os créditos seguem em carteira única de consultas. Custos e tarifas são configuráveis separadamente de fornecedores. Desconto no consumo aplica-se a assinaturas, somente aos serviços incluídos e durante o período pago. [Implementação e limites](planos-consultas-2026-12-08.md).

Produto independente no mesmo cadastro/painel, acessível também por API e agentes. Créditos de Consulta separados de IA/voz, sem cobrança por assento. Entrada pelo funil não retira produtos já contratados. Verificações dos agentes são opt-in; falta de saldo pausa só a consulta, e recarga não executa leads antigos. Carteira do cliente e consumo do fornecedor são unidades diferentes. Prévia e complemento publicados em 08/12/2026, migrations 0257–0259 aplicadas. Decisão posterior do titular: concluir e liberar venda e uso no painel/API/agentes, mantendo BigDataCorp fora do lançamento. SerpApi pode usar a conta gratuita já cadastrada; sem compra de plano nem recarga automática. Carteira, preços, disponibilidade real e evidências estão no [registro de lançamento](lancamento-consultas-2026-12-08.md); publicação e flags atuais devem ser conferidas no estado operacional.

Referência de continuidade, criada em 11/09/2026. Estado e pendências ficam em [estado-operacional.md](estado-operacional.md). Este documento descreve o produto e decisões mantidas, não garante que todos os recursos listados estejam operacionais.

## Produto e usuários

### API oficial, QR, autenticação e MCP — planejamento de 07/12/2026

Identificação visual solicitada pelo titular: usar o símbolo da Meta junto ao nome da API oficial nos painéis de cliente/admin e na documentação pública, preservando o azul ConnectyHub. Componente compartilhado `MetaLogo` e vetor local `public/brand/meta-symbol.svg`; aplicar a mesma identificação na navegação desktop/móvel e na busca. A marca identifica a integração e não acrescenta certificação de parceria.

Primeira versão publicada em 07/12: API oficial com painel de cliente, controles administrativos e documentação pública na aba Documentação. Inclui autenticação/entrega OTP, endpoints de números/modelos/mídias/mensagens, chaves, autorizações de ativos, limites e webhooks. Reutiliza `connectyhub_api` e cobrança oficial existentes. **Migration 0254 aplicada, ainda sem homologação com envio real de OTP**; configuração exige autorização de números por projeto, e chaves antigas QR não ganham novos escopos. MCP e novos planos comerciais continuam futuros. [Estado da implementação e publicação](api-oficial-autenticacao-2026-12-07.md).

Decisão mais recente: **adiar a qualificação Technology Partner até atingir os requisitos do programa e desenvolver com os recursos já disponíveis como Tech Provider**. Não condicionar o desenvolvimento à obtenção do badge; manter a checagem de permissões e elegibilidade por recurso. Treinamento Blueprint é uma frente separada, ainda não concluída.

Refinamento posterior do titular: **antecipar solicitações e desenvolver em paralelo ao período de análise**, liberando por módulo; não esperar todas as aprovações para programar nem iniciar venda imediata. Quando a solicitação exigir funcionalidade demonstrável, preparar esse mínimo antes do protocolo, sem declarar recurso inexistente como pronto. Aprovação continua sendo condição para o efeito externo correspondente, não para desenvolver contratos/preview/testes. [Resultado da tentativa de antecipação](meta-solicitacoes-execucao-2026-12-07.md).

O titular pediu documentar a expansão da ConnectyHub como plataforma de integração para sistemas de clientes: API oficial Meta, API não oficial QR, autenticação e MCP próprio. Prioridade de implementação proposta: templates de autenticação e entrega de OTP, contrato público oficial compartilhando os serviços do painel, portal de integração e MCP, depois demais módulos. O plano não representa funcionalidade publicada. Preservar isolamento por empresa/projeto, autorização dos ativos, opt-out, faturamento por modo e a decisão de parceria própria, sem intermediário. Não prometer que contratar elimina restrições Meta nem que Tech Provider concede direito de revenda. [Plano e etapas](plano-api-oficial-qr-mcp-2026-12-07.md), [permissões e revisão](meta-api-permissoes-e-revisao-2026-12-07.md), [contrato proposto](contrato-api-oficial-mcp-proposta-2026-12-07.md).

### Transparência IA configurável e escopo de pagamentos — decisão de 06/12/2026

O titular definiu que cada agente pode escolher no painel (`aiDisclosureMode`, em Comportamento) se atua estritamente como clone (`"clone_persona"`, padrão) ou se informa que é uma IA quando perguntado (`"disclose_when_asked"`), sincronizado entre WhatsApp, Loja Onipresente e Instagram Direct / Facebook Messenger — preservando a prova do clone da Eliane. Na rodada de estabilização dos agentes nas 33 profissões, o provedor ativo de checkout/pagamentos validado é o **Asaas** (Pix, Cartão de Crédito e Boleto); PagBank e Mercado Pago permanecem em trilha separada de conclusão de integração.

### X exclusivo do painel administrativo — decisão de 03/12/2026

O titular decidiu manter o X somente na operação própria da ConnectyHub, usando os créditos de teste já adquiridos. Não oferecer X aos clientes nem consumir o saldo da plataforma em nome deles. O limite autorizado continua US$ 5 para testes, sem recarga automática. As demais redes disponíveis devem aparecer aos clientes; integrações que dependem de aprovação devem ficar visíveis como **Em breve**, sem simular acesso ou publicação. A decisão atual substitui a intenção inicial de liberar X comercialmente.

### Agentes começam desligados e histórico não gera atendimento — 03/12/2026

Novos agentes de atendimento, inclusive internos e cópias de agentes ativos, começam desligados. O usuário conecta os canais e termina as configurações antes de ativar explicitamente o atendimento. Não reativar agentes existentes durante conexão, edição de perfil ou correção técnica.

Sincronização/importação de histórico não representa uma solicitação nova: preservar o registro sem disparar IA, notificações ou retomada automática. Mensagens sem data válida, anteriores à criação da instância ou entregues com mais de 15 minutos de atraso não iniciam atendimento automático. A recuperação após reconexão apenas arquiva; não responde ao passado. Cada geração/envio deve conferir o estado atual do agente, conexão e execução, respeitando cancelamentos. [Incidente, correção e validação](whatsapp-historico-ativacao-2026-12-03.md).

### Recursos em todos os painéis — decisão esclarecida em 30/11/2026

Os recursos incluídos no plano devem estar disponíveis igualmente, inclusive em contratos personalizados com exclusões antigas. O titular esclareceu que isso abrange Meta, Google e demais módulos; o plano personalizado de André deve ser completo. Concessões podem acrescentar recursos, mas exclusões contratuais históricas não retiram os incluídos no plano. Aprovações reais dos provedores devem ser refletidas nos painéis. Mantêm-se acesso válido à conta, isolamento de empresa, papéis, limites, autorização própria de cada conexão e cobrança do consumo de IA. Não reescrever preços, franquias ou termos aceitos. [Implementação, verificação e limites](recursos-aprovados-todos-paineis-2026-11-30.md).

Plataforma para agentes de atendimento e vendas, WhatsApp, CRM/leads, catálogo e checkout, agenda, follow-up, automações, integrações e APIs públicas WhatsApp e IA/LLM. Há administração da plataforma e painéis de organizações clientes. Clientes podem usar agentes no painel ou apenas integrar a API em sistemas externos. Usuários, organização de execução, organização responsável pela carteira, projeto de API e agente são identidades distintas.

Decisão inicial de atendimento em 11/09: corretor de imóveis, imobiliária e revenda de veículos receberam bloqueio consultivo por atividade, após orçamento virar pedido de imóvel. Essa restrição absoluta foi refinada pelo titular no mesmo dia: profissão/empresa define identidade e ação sugerida, mas cada item revisado escolhe venda, agendamento ou site externo. Uma mercadoria explicitamente configurada para venda pode coexistir com serviços agendáveis. Orçamento/capacidade de pagar continuam sendo qualificação, não consentimento de compra. Itens antigos consultivos sem escolha explícita não devem herdar cobrança automaticamente. [Plano e estado da implementação local](plano-atendimento-por-atividade-2026-09-11.md).

A configuração da Agenda usa o ramo da organização selecionada e o perfil de `src/lib/automations/agenda-profiles.ts`. Sugestões de serviços e turnos só liberam horários após revisão e salvamento. O conhecimento de atendimento do ramo (`support`, tabela `agent_school_formations`) é interno e usado pelo agente de WhatsApp; a tela da Escola de Agentes foi retirada do código em 21/12/2026. O primeiro cadastro sugere um único atendente do mesmo ramo habilitado e conectado. A empresa pode escolher os canais atuais, um atendente ou a operação sem reservas por agentes. Preservar a origem da conversa e as escolhas anteriores.

Serviços do mesmo profissional ou mesa compartilham ocupação pelo tipo e nome normalizado dentro da empresa. Sala, veículo ou imóvel de mesmo nome em espaço compartilhado também bloqueiam sobreposições entre serviços. Para homônimos, usar identificações distintas. Turnos noturnos pertencem ao dia de início. A última reserva deve caber no turno. Itens usam o vínculo próprio, depois o calendário padrão e por último o único cadastro ativo com horários. Vários cadastros sem padrão exigem vínculo ou atendimento. Ver migrações 0330 e 0331 e testes `agenda-school`, `customer-agenda` e `catalog-appointment-route`.

Agenda por item: página pública, WhatsApp e painel compartilham os mesmos recursos, reservas, capacidade e fuso da organização. Agendamento consome disponibilidade nos três canais; não é uma agenda separada da loja. Profissão representa atendimento individual do titular; empresa representa recepção do negócio, sem atribuir ao software identidade humana ou credencial própria. Dados profissionais são informados pelo usuário e sua exposição pública é opcional.

Agente onipresente: o atendimento deve continuar nos dois sentidos entre WhatsApp, loja e página do item, mantendo o agente da conversa e o arquivo do mesmo lead. A navegação fornece contexto para comparar itens, inclusive os de agendamento, sem converter visualização em intenção de compra. Ativação e modo ficam em Comportamento do agente; profissão e identidade são herdadas, sem escolher outro playbook na loja. Preservar desativações e distinguir agente, empresa e visitante. Falas persistidas da loja devem alimentar tanto o contexto recente quanto a consolidação de memória na retomada do WhatsApp, quando habilitada; estado e limites verificados ficam no documento operacional.

O titular quer vender os recursos de IA em créditos, contabilizando o custo do fornecedor. Não é uma equivalência fixa de um crédito para um token. A aplicação usa regras por modelo, modalidade, operação e plano; ferramentas, mídia e armazenamento faturável podem ter unidades próprias. O objetivo é cobrar consumo faturável uma vez, sem débito duplicado ao consultar/repetir uma solicitação e sem apresentar custo incerto como uso gratuito.

### Cadastro e primeira empresa — decisão de 23/11/2026

Pessoa física completa sua conta sem empresa automática baseada no nome pessoal; depois escolhe o nome e confirma a criação da primeira empresa no painel. Pessoa jurídica recebe a primeira empresa com o nome empresarial informado no cadastro completo. Nos dois casos, o nome pode ser editado no painel. Não renomear empresas existentes pelo login nem provisionar empresa implicitamente no acesso assistido sem organização.

Cadastro incompleto conserva a conclusão obrigatória; ausência de empresa é uma etapa válida com menus de conta e criação; plano vencido mantém restrição operacional. A criação tardia não reinicia o prazo inicial de teste nem concede bônus vencido. [Implementação, publicação e limites](cadastro-pf-pj-2026-11-23.md).

### Produção de vídeos como serviço independente — 03/12/2026

Cadastro e pagamento precedem a entrada em Meus vídeos, tanto no avulso como na assinatura. O cliente envia originais, informações e observações; a equipe recebe no administrativo e devolve os vídeos editados. Saldo contado por produção, protegido em transação. A conta de serviços não recebe os recursos do plano do agente.

Magno aprovou edição R$250, clone a partir de R$600, compra única com 5% a partir de quatro e 8% a partir de oito produções (somando tipos), assinatura com 5%/10%/15% consecutivos, sem acumular. Pacotes mistos são permitidos. Publicação separada custa R$99/mês por empresa e libera somente as ferramentas sociais contratadas, sem gestão humana, agente ou consumo de IA incluídos. O acesso depende do pagamento confirmado e vigente, preservando contas, papéis e permissões das redes. Clientes de planos que já incluem publicação não precisam comprá-la novamente. Não há fidelização obrigatória ou perda automática do saldo de vídeos.

O titular confirmou autorização de portfólio para os materiais da pasta Edição video AI; referências/folhas e clones são identificados, começando por Magno e Eliane. [Fluxo inicial](servicos-videos-2026-12-03.md) e [oferta aprovada, portfólio e publicação separada](videos-portfolio-publicacao-2026-12-03.md).

## Arquitetura de referência

### Expansão social e WhatsApp oficial — decisão de 11/10/2026

Em 29/10 o titular autorizou implementar o fluxo completo e publicar para testes: vídeo único, validação técnica, análise editorial compartilhada, aprovação versionada e entregas independentes. A homologação externa permanece separada da publicação do código. [Escopo e operação](redes-sociais-publicacao-2026-10-29.md).

Em 29/10 o titular aprovou antecipar YouTube e TikTok enquanto a revisão Meta
segue separadamente. Publicações, calendário, biblioteca e contas passam a uma
seção **Redes sociais** nos painéis cliente e admin; agentes continuam em Agentes,
e anúncios/atendimento permanecem nos módulos existentes. Uma publicação terá
entregas independentes por rede. Conexão OAuth não equivale a publicação liberada.
A [primeira fase](redes-sociais-fase-1-2026-10-29.md) está implementada localmente;
SQL, configuração externa, piloto e publicação em produção têm estado próprio.
Esta decisão substitui a organização anterior do conteúdo exclusivamente em Meta
e a dependência de concluir toda a Meta antes de iniciar as novas conexões.

Direção ampliada pelo titular em 11/10: gestor de tráfego por IA usando os dados
autorizados de cada empresa, com conexão guiada de Página, Instagram, anúncios,
Pixel/Dataset e catálogo. A loja e as páginas de cada cliente devem alimentar
medição de leads e vendas via Pixel/CAPI com isolamento e deduplicação. Central
única não significa permissão universal nem dispensa etapas específicas de
WhatsApp/Threads. [Mapa de serviços, permissões e implementação](meta-servicos-permissoes-pixel-2026-10-11.md).
Até nova instrução, os testes Ads permanecem sem ativação de anúncios ou gastos.

Em 12/10 o titular definiu a incorporação dos recursos úteis do ViralCheck: análise
opcional de imagens/vídeos, diagnóstico editorial com evidências, melhorias,
legendas, seguida de proposta de campanha por prompt ou por criativo.
O usuário experiente informa a estrutura; o iniciante recebe hipóteses para revisar.
Score não é promessa de viralização ou vendas. Verba, destino, ativos e autorização
de ativação precisam ser explícitos e separados da geração por IA. Histórico e
consumo pertencem à organização. [Implementação e limites](meta-creative-studio-viralcheck-2026-10-12.md).

Correção de escopo do titular em 12/10: retirar criação, melhoria e análise de
roteiros do estúdio e da pauta futura. O diagnóstico é de criativos reais (fotos,
carrosséis e vídeos), para orgânico ou pago. Não oferecer geração textual de
roteiro como alternativa ao envio do criativo. Preservar registros de consumo
anteriores, sem repetir chamadas. A execução de campanhas nesta etapa é Meta;
Google Ads fica para depois. IA usada pelo cliente sempre debita sua carteira
responsável pelas tarifas vigentes, inclusive no acesso administrativo assistido.

Jornada definida pelo titular em seguida: enviar criativo → diagnóstico e nota →
escolher orgânico ou pago. A avaliação relaciona mídia ao produto do cliente e
mostra adequação separada para os dois usos. Nota baixa não bloqueia publicação
nem comprova ausência de resultado. Orgânico prepara legenda/hashtags e rascunho
para revisão/agendamento; pago sugere público e estratégia, sujeitos à revisão,
prévia e aprovação explícita da verba.

Diretriz posterior do titular em 12/10: todos os recursos desta expansão devem
chegar ao admin e a todos os planos dos clientes, deixando a segmentação comercial
para depois do funcionamento e das aprovações Meta. Interface simples, prévia real
da mídia e resumo antes da aprovação; IA prepara ou segue instruções, mas o usuário
aprova a versão e a verba. Acesso por empresa, papéis, créditos e permissões oficiais
continuam necessários. Antes de retomar implementação, seguir o
[plano completo Viral Check e campanhas IA](plano-viralcheck-trafego-ia-2026-10-12.md).
Acesso comum, prévia e aprovação da proposta foram publicados em 12/10;
estado, testes e limites estão no [registro do estúdio e pesquisa](meta-tendencias-revisao-2026-10-12.md).
Após adiar AdSpy/Tavily, o titular autorizou em 12/10 a pesquisa externa com
Gemini + Google Search (confirmou Search, não Sheets), com consumo explícito de IA.
Não contratar outro serviço de busca. Mostrar fontes, data e limites da evidência;
não chamar sugestões sem fontes de tendências comprovadas.
Inspirações propostas usam contexto e histórico da própria empresa, sem compartilhar
análises privadas de outros clientes nem apresentar sugestões como tendências reais.

Agentes ficam em uma única área: WhatsApp, Instagram e Facebook são selecionados ao criar/editar o agente da empresa, condicionados à conexão e às permissões reais. Não manter menu duplicado de agentes Meta nem aba separada Redes sociais. Automação de comentários (palavra-chave → privado/botão ou resposta pública com IA) e follow-up Direct/Messenger ficam em Automações, próximos de grupos/canais/status. Campanhas WhatsApp oficiais continuam dentro do Chat Meta. [Implementação e limites](meta-automacoes-comentarios-2026-10-11.md).

A expansão reúne a referência funcional do Metricool e os módulos Meta observados na Vision Home, com navegação própria da ConnectyHub. Calendário, conteúdo, atendimento, anúncios e resultados ficam na seção Meta do cliente. Campanhas de mensagens e modelos ficam dentro do Chat Meta oficial, com números e atendimento, sem entradas separadas no menu. Meta Ads permanece a área de anúncios pagos. Cobertura ampla é objetivo de produto; cada capacidade mantém estado de implementação, permissões e homologação separados. [Entrega da Central Meta e limites](meta-central-social-2026-10-11.md).

Ordem definida pelo titular: Meta, YouTube e TikTok, com etapas de conexão,
calendário/publicação, relacionamento, análise e anúncios por agentes/MCP.
No lançamento do WhatsApp oficial, manter dois números: o atual UAZAPI para
atendimento/follow-up e outro conectado à Cloud API para campanhas em massa.
O Chat Meta oficial comporta vários remetentes Cloud API por organização, com
conversas separadas por número + contato, modelos e campanhas consentidas.
Cada campanha nasce como rascunho e exige revisão explícita antes de liberar
envios; não repetir automaticamente resultados incertos. O estado publicado e
os limites verificados estão em [meta-chat-oficial-2026-10-11.md](meta-chat-oficial-2026-10-11.md).
Espera por capacidade: campanhas confirmadas podem pausar e continuar automaticamente pelos contatos pendentes após nova conferência do limite compartilhado da conta. Pausa manual, cancelamento e restrições diferentes de capacidade continuam respeitados. O contador indica a próxima redução estimada da janela móvel de 24h, não um reset garantido. Recuperar falhas cria um novo rascunho tenant-scoped para revisão explícita, excluindo entregues, incertos, erros permanentes e recuperações anteriores; nunca reclassifica os envios originais. [Implementação e evidências](meta-capacidade-recuperacao-2026-12-10.md).
Agendamento oficial: oferecer envio após confirmação ou data/hora futura, com fuso do dispositivo explícito e persistência UTC. Confirmar agendamento autoriza a fila; salvar rascunho não autoriza disparo. Exibir Programada enquanto o início for futuro e permitir várias campanhas agendadas. Execução ocorre em lotes a partir do horário escolhido, mesmo com o painel fechado. [Fluxo e validação](meta-campanhas-agendamento-2026-12-07.md).
Anúncios podem encaminhar leads ao número atual. Disparo em massa deve exigir
o canal oficial no servidor, sem fallback para UAZAPI. Coexistência oficial não
será presumida como compatibilidade com UAZAPI no mesmo número.

Refinamento do titular: orientar os clientes a usar WhatsApp Business no celular
e conectar o atendimento atual à ConnectyHub por QR. Após as liberações Meta,
avaliar um único número simultaneamente na UAZAPI (atendimento/follow-up) e
Cloud API (campanhas). Essa é a experiência preferida, condicionada à
compatibilidade documentada e a um piloto controlado; não está homologada.
Preservar dois números se a combinação comprometer estabilidade ou experiência.
Testar conexões/reconexões, recebimento nos dois canais, deduplicação, ausência
de respostas em duplicidade/loops, histórico e recibos antes de ofertar a opção.

**Decisão do titular em 19/11/2026 (substitui, para a própria ConnectyHub, os dois
números acima):** um único número, +55 11 91018-8233, para atendimento no Global
(UAZAPI), Google, Facebook, Instagram, app WhatsApp Business e disparos pela Cloud API
em coexistência. Ciente de que a combinação UAZAPI + coexistência no mesmo número não
estava homologada; validar deduplicação, ecos e ausência de respostas duplicadas antes
de liberar campanhas. O link público de WhatsApp do site segue a instância de
atendimento conectada no admin. Clientes devem poder conectar em coexistência pelo
próprio painel. Estado verificado no documento operacional.

O titular confirmou que hoje a ConnectyHub usa somente o próprio portfólio Meta
e ainda vai começar a gerenciar clientes. Autorizou o aceite como Tech Provider
independente após ciência da restrição de revenda nos termos atuais. Ver o
[plano](plano-expansao-social-meta-youtube-tiktok-2026-10-11.md) e o
[registro da primeira etapa](meta-fase-1-conexao-2026-10-11.md).

**Cobrança de mensagens do WhatsApp oficial — decisão de 26/11/2026.** O cliente
não cadastra cartão na Meta. Ele paga tudo na ConnectyHub, num **saldo em reais
separado dos créditos de IA**. O que a Meta cobra custa ao cliente o dobro da
tarifa; o que a Meta não cobra sai grátis. Mensagem não entregue não é cobrada.
A cobrança acontece uma vez, na entrega, pela categoria e pelo tipo informados
pela Meta. Cliente e admin veem os dois saldos separados.
Cada número tem um modo de faturamento: o padrão é o cliente pagar a Meta. Só o
admin passa um número para "faturado pela ConnectyHub", e só depois que a linha
de crédito (Solution Partner ou parceiro) estiver compartilhada com a WABA.
Antes disso o cliente pagaria duas vezes. Esta decisão substitui a pendência de
11/10 sobre os 2×. [Regras, implementação e limites](cobranca-whatsapp-oficial-2026-11-26.md).
No mesmo dia o titular escolheu **somente o caminho Solution Partner próprio**,
sem parceiro ponte (Multi-Partner Solution). Nenhum número muda de modo antes
dessa aprovação e do piloto.

### Direção do produto

Meta explicitada pelo titular: entregar uma plataforma sofisticada a custo acessível, com agentes que atendam e vendam com qualidade, e permitir que outros projetos consumam a API de IA pagando em créditos. A migração de banco e orquestração para infraestrutura própria busca reduzir dependência de assinaturas e tornar a operação economicamente viável; não elimina custo de IA, manutenção, VPS e demais provedores. A aplicação também foi migrada para VPS em 28/09; o encerramento da assinatura Vercel está registrado separadamente no estado operacional.

O código sustenta duas frentes complementares: operação de empresas dentro do painel e integração de sistemas externos via API. Ambas devem compartilhar controles consistentes de organização, acesso, créditos, registro de consumo e entrega. Evitar tratar catálogo de recursos como entrega comercial pronta. Antes da próxima fase de produção, priorizar os percursos essenciais de cadastro/acesso, conexão do agente, resposta, agendamento, entrega e débito correto, com recuperação de falhas.

Essa priorização é uma avaliação técnica da revisão de 11/09, não uma decisão de remover módulos nem de substituir o escopo solicitado pelo titular. O cockpit multiprojetos recebeu um MVP em 16/09 e uma camada posterior de coleta e SQL protegido, cujo estado verificado fica no documento operacional; serviços adicionais continuam possibilidades futuras. Não há previsão comprovada de receita, número de clientes suportados ou margem garantida sem validação de carga e custos reais.

| Componente | Destino registrado | Fontes principais |
|---|---|---|
| Aplicação, painéis, APIs e handlers de automações | Next.js 16 / React 19 / Node 24 em Docker na VPS, atrás do Caddy | `src/app`, `src/components`, `package.json` |
| Banco, Auth, RLS e Supabase Storage | Supabase em Docker na VPS Contabo | `src/lib/supabase`, `supabase/migrations` |
| Agendamento e orquestração | Inngest na mesma VPS; chama handlers da aplicação | `src/lib/inngest`, `src/lib/automations` |
| Mídias em object storage | Cloudflare R2 permanece | referências `R2_` em `.env.example` e fontes |
| WhatsApp | UAZAPI; integrações Meta conforme configuração/ativação | `src/lib/uazapi`, `src/lib/whatsapp` |
| IA | Adaptadores Gemini; voz também ElevenLabs | `src/lib/gemini`, `src/lib/ai-api`, `src/lib/voice` |
| Pagamentos | Adaptadores Asaas, PagBank e Mercado Pago; verificar seleção por fluxo | `src/lib/billing`, `src/lib/sales-catalog` |
| E-mail de autenticação | Resend SMTP configurado na migração | relatório da migração Supabase |

Endereços operacionais registrados: aplicação `https://www.connectyhub.com.br`, Supabase `https://supabase.connectyhub.com.br`, Inngest `https://inngest.connectyhub.com.br`. Confirme os destinos no ambiente alvo antes de operar. Valores secretos não pertencem a este documento. Configurações reais podem combinar ambiente e credenciais criptografadas no banco; não basta ler `.env.example`.

Desde 28/09, aplicação e handlers também rodam na VPS; Inngest mantém os mesmos domínios, app, IDs e chaves. O DNS autoritativo passou para Cloudflare Free, somente DNS, com domínio registrado no Registro.br. Não há proxy Vercel no caminho novo. Supabase self-hosted não inclui toda a camada comercial/multiprojetos do Cloud. Um novo projeto independente exige planejamento de isolamento e capacidade; isso ficou para etapa posterior. n8n foi discutido como possibilidade, sem decisão de instalação.

## Voz dos agentes, Estúdio e integração externa — 16/12/2026

O Estúdio, os agentes internos e das empresas e a API de Voz compartilham o catálogo, a preparação da fala e a cotação por modelo. Decisão do titular após ouvir as três amostras da Eliane no WhatsApp. Para todo clone privado, usar obrigatoriamente eleven_v4_turbo em novas sínteses. Não exibir troca de modelo nem aceitar outro pelo corpo da API. A personalidade vocal permanece ajustável. Vozes comuns, desenhadas, Gemini e demais ferramentas de áudio mantêm seus próprios controles. O diálogo multivoz em v3 não recebe clones. A empresa e o projeto originais devem conferir o identificador anterior de um clone renovado antes de resolver sua nova versão. Selecionar um modelo no site do fornecedor não troca a voz do agente. Ao escolher a família v4 no agente, a personalidade inicial é adaptativa. Roteiros de clones no Estúdio e na API começam com direção adaptativa e os demais, manual. Preservar texto limpo no arquivo da conversa e aplicar instruções de interpretação somente à síntese, respeitando a opção salva. A quantidade faturável inclui a direção. No WhatsApp, o v4 solicita Ogg Opus ao fornecedor antes do envio como mensagem de voz.

Os clientes usam o MCP da ConnectyHub em POST /api/v1/voice/mcp com a chave de Voz do próprio projeto. O servidor executa as mesmas operações autorizadas de Voz, incluindo cotação, geração, consulta e desenho. A conexão OAuth do MCP do fornecedor com assistentes externos é separada e não deve expor o espaço de trabalho da plataforma aos clientes. Não tratar o desconto promocional do fornecedor como redução de preço da API.

## Mapa para investigar um pedido

| Área | Entrada e caminhos | Referência |
|---|---|---|
| Painéis e escopo do cliente | `src/app/dashboard`, `src/app/api/dashboard`, `src/lib/client-os` | testes de escopo/auth em `tests` e `src/lib/client-os` |
| Agentes, histórico e atendimento | `src/lib/whatsapp/agent-runtime.ts`, `src/lib/whatsapp/client-workspace.ts`, rotas de conversations/attendance | [auditoria das automações](auditoria-automacoes-vps-2026-09-11.md) |
| Agenda, follow-up e retorno | `src/lib/automations`, `src/lib/whatsapp/proactive-followup.ts`, `src/lib/inngest/functions.ts` | mesma auditoria, testes `customer-agenda`, `follow-up-runtime`, `intelligent-automations` |
| API IA/LLM e modelos | `src/lib/ai-api`, `src/app/api/v1/ai`, `services/ai-relay` | [integrações/créditos](integracoes-ia-creditos-2026-09-10.md), [segunda rodada](segunda-rodada-api-ia-2026-09-10.md) |
| Carteira e custo | `src/lib/billing`, `src/lib/ai-api/operation-ledger.ts`, `operation-pricing.ts`, SQL de reservas/liquidação | [auditoria financeira histórica](auditoria-creditos-recursos-ia-2026-09-10.md) |
| Documentação pública IA | `src/lib/ai-api/openapi.ts`, documentação/esquemas/guias, `/docs/api#ia` | [guia público](guia-integracao-api-llm.md); use fonte geradora ao editar |
| Catálogo e checkout | `src/lib/sales-catalog`, rotas sales-catalog/checkout e adaptadores | testes `sales-catalog-*`, `whatsapp-*checkout*`, pagamentos |
| Infraestrutura e retorno | configurações privadas da VPS e ambiente de implantação | [Supabase](migracao-supabase-vps-2026-09-11.md), [Inngest](migracao-inngest-vps-2026-09-11.md) |
| Cockpit de infraestrutura por empresa/projeto | `src/app/admin/infrastructure`, `src/lib/infrastructure`, migration `0150`, receptor `api/infrastructure/[project]/events` | [MVP local, permissões, telemetria e integração dos deploys VPS](infraestrutura-cockpit-2026-09-16.md) |

O cockpit oficial fica em **Admin OS > Sistema > Infraestrutura**, `/admin/infrastructure`. A camada operacional de 16/09 acrescenta coleta HTTP no servidor, preparação imutável de SQL e executor PostgreSQL transacional condicionado à configuração por projeto. Inventário inclui ConnectyHub, Betel, Vision e Hora Space. Deploys VPS continuam por eventos autenticados e polling; não substituem os scripts de publicação. Betel declara app na VPS (`app-production`) e Vercel como proxy; push GitHub, deploy Vercel e deploy VPS são fatos distintos. Leitura exige admin da plataforma; preparação/execução de SQL também exigem admin infra explícito. O vínculo `organization_id` permanece opcional e `client_access_enabled=false` é o padrão. [Estado, requisitos e limites da operação](infraestrutura-operacional-2026-09-16.md).

Decisão do titular em 13/10: a infraestrutura é acordada comercialmente fora de uma
contratação automática. O administrador cadastra cliente/contrato pelo fluxo atual,
cadastra ou seleciona o projeto em Infraestrutura, escolhe manualmente a organização
e libera a visualização em Minha infraestrutura. Não vincular Vision/André por
inferência. Não vender/provisionar VPS nem suspender hospedagem por `past_due`
automaticamente. Pausa, quarentena, retomada e exclusão local são comandos
administrativos com prévia e confirmação; cadastro comercial e recursos externos
não se confundem com hospedagem local. Isolamento depende de vínculo explícito e
inventário exclusivo revisado, nunca do nome de agrupamento dos containers.
[Implementação, verificação e limites](infraestrutura-clientes-2026-10-13.md).

## Regras de negócio a preservar

- Empresas de usuários distintos podem conectar a mesma conta Asaas. Cada organização mantém sua chave e seus pedidos; o webhook compartilhado usa um token canônico criptografado por ambiente e ID remoto, descoberto pelo servidor com a chave validada. Reconexões não rotacionam esse token; desconectar uma empresa não remove o webhook das demais. Conciliação identifica a organização pela sessão/pedido e confirma o pagamento no provedor. Não inferir o dono pelo token compartilhado, e-mail ou última empresa conectada. [Implementação e limites da validação](asaas-conta-compartilhada-2026-10-12.md).

- Qualificação usa perguntas com respostas configuráveis e pontos por resposta.
  A IA identifica a opção e cita a fala do lead; o servidor calcula soma e nota
  normalizada de 0 a 100, sem pontuar apenas porque um campo CRM foi preenchido.
  Resposta com zero pontos é respondida; resposta ambígua fica pendente.
  Desqualificação explícita prevalece e perguntas obrigatórias pendentes impedem
  qualificado/VIP. Os 32 perfis têm quatro perguntas e três respostas iniciais,
  editáveis, com identificadores CRM automáticos e estáveis. Personalizações
  existentes são preservadas. Perguntas antigas reconhecidas recebem respostas
  iniciais revisadas, incluindo roteiros internos; perguntas desconhecidas não
  recebem critérios presumidos. Alternativas já editadas e listas explicitamente
  removidas não são repostas automaticamente. Pontuação não substitui requisitos
  do atendimento.

- O arquivo do lead pertence ao dono do relacionamento: contratante da ConnectyHub
  pertence ao CRM comercial da plataforma; consumidor de uma organização cliente
  pertence ao CRM dessa organização. Checkout deve enriquecer esse arquivo com
  eventos, itens, valores, datas e fatos úteis, preservando conflitos e origem,
  sem PAN/CVV/tokens ou segredos Pix. Na plataforma, usar a jornada/identidade por
  telefone verificado; não vincular pelo `lead_id` operacional do contratante.
  Endereço completo é contextual ao faturamento/entrega, sem obrigação universal
  no cadastro inicial. [Aplicação e limites](checkout-faturamento-lead-2026-09-17.md).

- Reset de lead: exclusivo da equipe administradora da plataforma ConnectyHub durante sessão assistida verificável no painel de um cliente. Owner/admin da própria organização, administrador sem esse contexto e flags locais não autorizam. Expiração/encerramento revogam a capacidade. Preservar exclusão integral e proteções do reset. [Regra e validação de 14/09](reset-acesso-assistido-2026-09-14.md).

- Agentes WhatsApp: o padrão inicial de comportamento segue o painel definido pelo titular (espelho, sempre online, rapport suave, citação inteligente, emojis/figurinhas, mídia proativa, conversa leve, memória do clone e qualidade). Voz própria é escolhida pelo cliente. As preferências editáveis devem ser preservadas ao pausar/salvar/reativar; configurações armazenadas e bloqueios efetivos de execução são separados. Estado de publicação e limites da recuperação de configurações antigas ficam no estado operacional.
- A carteira pode ser compartilhada entre organizações vinculadas. Selecione a tarifa pelo plano da organização responsável e atribua consumo ao executor correto. Custos internos da plataforma usam classificação própria; não criar débito fictício por tarefa administrativa determinística.
- Tarifas ausentes não autorizam geração gratuita. Recursos experimentais exigem acesso e tarifa confirmados. Preserve consumo pendente, reserva e recuperação após falha. Os preços de referência e multiplicadores dos relatórios são históricos, não garantia de margem atual.
- A documentação pública usa ConnectyHub, sem expor credenciais ou nomes privados do fornecedor. A documentação interna pode nomear o provedor para permitir manutenção correta. Não prometa paridade integral apenas por haver catálogo ou endpoints.
- Avisos de plano, pagamento e créditos priorizam o agente escolhido/do cliente; agente indisponível ou ausência de agente no painel usam o remetente da plataforma. Instâncias de clientes que só usam a API não são apropriadas para enviar avisos por conta própria.
- A comunicação do agente ao administrador pode usar primeira pessoa; avisos do remetente global falam do painel/conta. Preserve preferências e opt-out existentes. Não contorne opt-out nem derive autorização para campanhas da mera existência de um telefone.
- Envios WhatsApp devem passar pelos caminhos centralizados de rastreamento, botão/link quando suportado, e arquivo do lead. Confirme limitações do provedor e fallback implementado; a presença de um helper não prova cobertura de todos os caminhos.
- Exceção explícita de 14/09: a API WhatsApp da Betel usa transporte independente configurado no servidor; links, cliques e CRM ficam na Betel, preservando recibos técnicos, idempotência e uso na CH. Não aplicar essa exceção a outras organizações ou instâncias internas. [Contrato e ativação](betel-transporte-nativo-2026-09-14.md).

## Trabalho e evidência

### Publicação da ConnectyHub

O destino de código é o repositório GitHub `connectyhub02-sys/novaconnectyhub`, branch `master`. Conferir o remote e preservar histórico e alterações publicadas. Desde 28/09/2026, **push no GitHub não publica automaticamente**: a integração Git da Vercel foi desconectada. A publicação é na VPS por imagem Docker de um SHA commitado, com slot local inativo e ativação no Caddy. Seguir [deploy/README.md](../deploy/README.md) e `deploy/release.sh`; configuração privada em `/opt/connectyhub/app/config`, sem segredos no Git. Conferir health/versão, autenticação, arquivos e Inngest antes de ativar. Manter o slot anterior para retorno e requisições em andamento; rollback de app não restaura banco.

Não criar outro projeto Vercel, reativar publicação nela ou mudar DNS como atalho de deploy. Conferir migrations, backup, webhook e flags na ordem segura de cada release. Outras aplicações hospedadas na mesma VPS têm ciclos independentes; não parar Caddy, Supabase ou Inngest compartilhados para publicar a ConnectyHub. Estado de DNS, testes, cobrança e pendências fica em [estado-operacional.md](estado-operacional.md).

### Qualidade de atendimento dos agentes

Diretriz do titular em 11/09/2026: todos os agentes do ecossistema devem conversar com naturalidade, entender o contexto e resolver a necessidade do lead, reduzindo abandono causado por respostas mecânicas. Aplicar essa diretriz ao revisar prompts, configurações, fluxos e respostas; não é uma promessa de aprovação em teste de Turing.

Preservar histórico e intenção, responder ao que foi perguntado, evitar repetições e perguntas já respondidas, ajustar extensão e vocabulário à conversa e ao negócio e manter continuidade entre atendimento, agenda e compra. Confirmar ações apenas quando efetivamente concluídas. Quando faltar informação ou autonomia, explicar a limitação e usar o encaminhamento humano configurado.

Naturalidade não exige fingir ser humano: não inventar experiências pessoais, corpo, sentimentos ou ações para convencer o lead de que fala com uma pessoa. Se perguntado sobre a natureza do atendimento, informar que é um assistente de IA. Não inserir avisos repetitivos e desnecessários sobre IA a cada mensagem. Avaliar resolução, precisão, continuidade, honestidade e adequação de tom, em vez de avaliar sucesso pelo engano do interlocutor.

Antes de escrever código Next.js, siga `AGENTS.md` e os guias da versão instalada em `node_modules/next/dist/docs`. Consulte `git status` para preservar mudanças de outros trabalhos. Testes Vitest podem ser locais/simulados; registros de produção e testes de entrega são evidências diferentes.

Crie migrations novas e confira histórico/permissões/RLS no destino quando necessário. Mudança no código não aplica SQL nem publica automaticamente um processo WebSocket. Revise `services/ai-relay/README.md` ao trabalhar com Live.

Atualize o estado operacional após mudanças verificadas e mantenha links para relatórios datados. Uma conversa nova deve conseguir explicar o que funciona, onde roda e quais testes faltam, sem depender de ler transcrições anteriores.

## Exceção autorizada: coexistência via API — 09/11/2026

Magno escolheu o cadastro do mesmo número Business/Cloud para a Vision Comex,
com credenciais gerenciadas pela ConnectyHub e eventos assinados para a Vision.
Habilitação por cliente e instância; o fluxo tradicional mantém números separados.
O Global segue como responsável pelas respostas e campanhas aguardam teste real.
[Contrato e limites](meta-coexistencia-api-2026-11-09.md).

## Serviços Google das lojas — decisão de 28/11/2026

Merchant, Tag Manager e AdSense são opcionais por organização; conectar conta, preparar configuração e ativar uso são escolhas distintas. O Merchant pode criar uma subconta exclusiva na MCA 5919658312 após consentimento do gestor. A credencial da plataforma não é fallback genérico: só serve o vínculo exato por organização, alias e agregação remota confirmados. A conta própria 5919581629 é preservada. Cadastro e sincronização dependem de revisão Google e homologação, não apenas de existência de código.

AdSense for Platforms foi solicitado no modelo Transparent, com 0% de participação da ConnectyHub e 100% da receita do editor para o cliente, após a participação padrão do Google. Nenhum anúncio no site institucional. Preparação opcional de verificação usa metadados; não instala script de anúncio. Contrato/habilitação AFP, aprovação do cliente e futura veiculação são etapas distintas. [Fluxos, limites, gates e evidência](google-lojas-multicliente-2026-11-28.md).

## Armazenamento de criativos sociais — decisão de 29/11/2026

Novos envios oferecem escolha entre manter o arquivo na biblioteca ou removê-lo 24 horas após a publicação confirmada em todos os destinos. A cota conta desde o envio e só é liberada depois de confirmar a ausência física no R2. Rascunhos, agendamentos ainda executados pela fila local, falhas, entregas incertas e reutilização pendente preservam o arquivo. A limpeza preserva histórico, links e métricas das publicações; arquivos antigos não entram retroativamente na exclusão. Não aplicar expiração global no bucket, pois ignoraria essas condições e a escolha de manter. [Implementação e evidências](retencao-midias-sociais-2026-11-29.md).

## Bing Webmaster por empresa — 29/11/2026

Admin e cliente usam conexão Bing própria da organização, com consentimento somente `webmaster.read` e seleção explícita de site verificado. Credenciais do aplicativo são da plataforma; tokens e site são da empresa, sem fallback para a operação interna. IndexNow/sitemap e autorização de relatórios são independentes. Relatórios incluem cliques, impressões, CTR, consultas e páginas; ausência de dados não vira zero. [Implementação e limites verificados](bing-conexao-2026-11-29.md).

### Reservas de gerações de IA — decisão e correção de 29/11/2026

Saldo total e saldo disponível são distintos: disponível desconta reservas. O topo dos painéis deve explicitar o disponível, com total/reservas acessíveis. Gerações síncronas incertas sem resultado ou consumo comprovado não prendem o saldo indefinidamente: após 24 horas, conciliação sob bloqueio libera a reserva sem débito, preserva auditoria e encerra a operação de forma idempotente. Eventual custo desconhecido do fornecedor é assumido pela plataforma e não apresentado como custo zero comprovado. Não aplicar essa regra a recursos assíncronos, resultados recuperáveis ou operações com evidência financeira. Detalhes e publicação em [recuperação de reservas](recuperacao-reservas-ia-2026-11-29.md).

## Relatórios cadastrais por CPF e telefone • 21/12/2026

As cinco consultas cadastrais de pessoa física e telefone em `apibrasil-reports.json` são individuais. Os painéis usam a mesma tela, com seleção explícita, conferência do preço, finalidade e autorização antes do envio. A operação interna fica em `admin_internal` e não consome saldo de clientes. No painel do cliente, acesso de proprietário, administrador da empresa ou administrador da plataforma, com validação da carteira e dos serviços contratados. Não disponibilizar esses relatórios a chaves de consulta, agentes ou lotes. As compras anteriores conservam seus termos.

O resultado detalhado segue contratos de saída. Credenciais, saldo do fornecedor, metadados internos e links de PDF do fornecedor não compõem o relatório. Os contatos são associações da base, sem comprovação de titularidade ou capacidade financeira. Reabertura por organização e canal a partir do resultado cifrado dentro da validade. O PDF é gerado localmente no navegador a partir do mesmo recibo, sem reenviar dados ou consultar a fonte novamente. Os arquivos baixados ficam sob responsabilidade de quem os exportou.
