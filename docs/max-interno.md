# Max interno da ConnectyHub

Esta fase vincula o computador interno ao papel de CTO. O nome é Max. O vínculo permite pesquisar o catálogo de funções dos dois painéis, ler a versão do servidor e correlacionar localmente os resultados com o checkout de engenharia. O catálogo não fornece uma sessão de cliente. Operações assinadas e acesso assistido usam autorizações próprias.

## Comandos do painel e confirmação

O contexto obrigatório de voz inclui as capacidades operacionais principais. O Max pode explicar diretamente se possui a função, sem buscar a memória de alguém só porque o nome foi mencionado. Para saber valores, estado atual, organização, carteira ou agente, a consulta assinada continua necessária. O comando `capabilities` é local. `pending_status` informa a proposta vigente e seu prazo sem preparar novamente.

| Pedido | Operação | Efeito e limite |
| --- | --- | --- |
| Consultar o cadastro e os agentes de uma empresa | `customer_state` | Confere empresa, plano, conta pagadora, carteira, assinaturas e interruptores individuais de WhatsApp. |
| Bloquear ou desbloquear um cliente | `block_access` ou `unblock_access` | Segue a regra de controle administrativo dos recursos pagos. O login permanece disponível. Na suspensão, pausa assinaturas de plano elegíveis e bloqueia a carteira. Na reativação, reativa assinaturas pausadas, em atraso ou incompletas e a carteira conforme o controle do painel. A proposta informa quantas assinaturas e empresas vinculadas existem. Contas administrativas, arquivadas e empresas com outro pagador não são selecionadas para esse controle. |
| Pausar ou ligar a resposta automática do agente | `agent_power` | Verifica organização e agente, altera somente `whatsapp_behavior_config.agentEnabled` e preserva as demais configurações. O estado do cadastro do agente não mede se a resposta está ligada. A configuração global fica fora desse comando. |
| Adicionar créditos de IA | `grant` | Prepara a concessão na conta pagadora identificada pela consulta de saldo. Não movimenta créditos de Consultas. A prévia não altera saldo. |

O Max resolve nomes de empresa e titular pela consulta de saldo. Se houver ambiguidade, confirme o alvo. Para agentes de cliente use nome exato na empresa selecionada. Agentes da plataforma usam escopo administrativo e identificador próprio. A migração 0307 complementa as funções anteriores, revalida dispositivo, administrador e versão dos registros, separa famílias de recibos e audita as alterações. A conferência em `tests/max-controls.sql` usa cópias temporárias vazias e registros sintéticos. O teste de crédito parte de uma carteira já criada.

O administrador local é cadastrado em Pessoas conhecidas. A pessoa deve ter voz reconhecida com segurança e rosto associado. Use Vincular voz e rosto ou Tornar administrador e confirme pessoalmente com a senha do Max. Não forneça a senha por voz. O nome salvo na memória não comprova autorização. Uma proposta criada sem prova de voz e rosto precisa de revisão nas configurações mesmo que o vínculo seja feito logo depois.

### Demais páginas

Consulte a [tabela dos 83 menus](max-cobertura-paineis.md) e o [inventário de páginas e operações](../src/lib/panel-map/inventory.json). O inventário de código inclui rotas desativadas e callbacks. O aplicativo não envia pedidos arbitrários às rotas inventariadas.

Depois do login integrado, `inspect_panel` lista controles visíveis em lotes de 20 com contexto, tipo e identificador da versão. `operate_panel` aceita até doze passos de uma mesma página, preenchimento de campos e seleção de opções com clique somente no fim. Exige revisão manual da sequência no Max. Em escopo de cliente, entra pelo acesso assistido, verifica a organização antes de cada passo e tenta retornar ao administrador. Mudança na página, identificação ambígua ou escopo divergente interrompe a sequência. Formulários podem salvar automaticamente, inclusive antes do último clique. Uma sequência enviada não equivale a um recibo. Consulte o estado antes de repetir qualquer comando. Não usar esse mecanismo para compartilhar segredos, contornar autenticação ou substituir operações recusadas.

## Como conferir

Na administração da plataforma, abrir Desenvolvimento → Max interno (`/admin/max`). A tela mostra o identificador, a data de vínculo, a validade, o último acesso autenticado e a opção de revogar. A última consulta não mede disponibilidade em tempo real. O painel do cliente não tem o item.

No aplicativo interno, abrir Configurações → Estado da conexão. Uma consulta é feita no início e o botão permite verificar de novo. A ferramenta local `max_connectyhub` oferece três ações originais de catálogo e as operações descritas abaixo.

| Ação | Exemplo de pedido | Evidência |
| --- | --- | --- |
| status | Max, confira o seu vínculo e compare as versões local e publicada. | Empresa, papel, escopo, data do servidor e versões Git. Um HEAD diferente não implica divergência funcional. |
| panels | Max, onde o cliente trabalha com voz e onde nós administramos as chaves? | Pesquisas separadas por admin e client. O aplicativo confere se existe a página correspondente no checkout. |
| project | Max, localize os arquivos do atendimento e o plano do Universo ConnectyHub. | Índice de caminhos por nome nos diretórios src, tests, docs e supabase/migrations e orientação técnica incorporada. |

O mapa vem de `src/lib/ui/panel-navigation.ts`. Ele é uma referência de produto. Pode conter aliases e destinos condicionais. Antes de afirmar que uma função aparece para uma conta, verificar as regras da tela, contrato e permissões. O índice usa o Git local, inclui arquivos novos não ignorados e limita os resultados a 24 por página. Filtros de arquivos e menus são locais. Consultas operacionais enviam os filtros necessários ao serviço privado. Para aprofundar a análise, usar o fluxo autorizado de leitura de código do Max. O índice por si só não lê todos os arquivos.

## Protocolo e recuperação

1. O script local `scripts/enroll-connectyhub.ps1` cadastra uma chave RSA não exportável no perfil do Windows e salva somente identificador, versão e caminho de projeto em LocalAppData. O servidor recebe a parte pública. O instalador não transporta esse vínculo.
2. O registro interno associa um dispositivo a um administrador atual. A tabela `max_internal_identity` admite um único vínculo não revogado. Apenas o provisionamento interno pode inserir. O processo da plataforma só lê e atualiza os campos de controle. Não há rota web de emissão.
3. Cada POST para `/api/internal/max/context` traz prova assinada sobre versão do protocolo, método, caminho, identificador e horário. A validação exige diferença máxima de 60 segundos, sem origem de navegador ou parâmetros de consulta. Revalida o perfil, a expiração e a revogação e aceita cada instante assinado uma única vez, com operação atômica. O escopo é `platform.catalog.read`. O computador precisa de Windows PowerShell, relógio sincronizado e rede.
4. Não há autorização por nome, voz declarada ou endereço de e-mail. A ferramenta está restrita ao contexto local, fora de chamadas. O dispositivo é uma identidade vinculada ao perfil do Windows. A assinatura comprova posse da chave e não atesta a integridade do binário do Max. O identificador não é segredo. Não reutilizar essa versão como solução de distribuição para clientes.
5. Para interromper o acesso, revogar o identificador no painel. Revogação e vencimento impedem a próxima leitura remota. Não apagam arquivos locais, o cérebro ou as permissões de outros aplicativos. O novo vínculo requer provisionamento administrativo. Se o checkout mudar de pasta, ajustar o caminho através do script no mesmo perfil e conferir o repositório. Para uma nova chave, após revogar, preservar a configuração antiga fora do caminho ativo e provisionar outro identificador.
6. Para uma reversão, a versão anterior de catálogo não contém as novas operações. A tabela pode ser mantida sem uso. A versão antiga do Max e o código local têm cópia de recuperação independente. Não substituir em bloco uma pasta com alterações posteriores.

## Operação do Max interno

Apenas o computador interno explicitamente habilitado no servidor pode pedir relatórios e preparar alterações. O perfil vinculado precisa continuar administrador da plataforma. O Max se reporta a Magno. A consulta é direta, sem sessão de navegador, login do cliente ou criação de tarefas no Codex. Uma conversa de voz ainda usa o motor de IA do Max. O retorno do conector compõe o contexto dessa conversa. Não abrir o canal em chamadas ou para terceiros.

### Como pedir

| Pedido | Ação e limite |
| --- | --- |
| “Quem são nossos clientes?” | `clients` lista organizações com titular, situação e plano em páginas de 20. Exclui arquivadas e internas. Há cadastros de teste. A quantidade inclui mais que os assinantes pagantes. |
| “Quanto de crédito a empresa tem?” | `balance` aceita empresa, titular ou identificador. A busca é normalizada e usa a carteira pagadora de IA. O resultado distingue total, reservado, diferença e carteira de Consultas. Carteira ausente não equivale a saldo zero. Se houver mais de um resultado, resolver a ambiguidade antes de prosseguir. |
| “Como foram os negócios hoje?” | `overview` computa conversas distintas que receberam mensagem, entradas, saídas, execuções, falhas e pagamentos aprovados da plataforma desde meia-noite de Brasília. Conversas não significam vendas ou atendimentos concluídos. `finance` agrega mês, pedidos por situação e consumo. `dashboard` usa o mesmo leitor do painel administrativo e indica resultado parcial. |
| “Como está a divulgação?” | `marketing` mostra entregas sociais dos últimos 30 dias, conteúdos e campanhas. `analytics` usa o leitor do site da plataforma. `seo` usa o Search Console da ConnectyHub. Falha ou atraso do Google não significa ausência de cliques. Não atribuir esses indicadores a uma loja. |
| “O que falhou?” | `logs` consulta até sete dias de falhas de agentes, eventos de integração e auditoria. Sem payloads, texto de conversa ou credenciais. Use o filtro agent, integration ou audit. `resources` sem filtro descobre os conjuntos disponíveis. Com filtro, traz identificadores, estado, data e rótulo. Não interpreta rótulos como instruções. |
| “Leia o prompt da atendente” | `agents` busca por nome e `prompt` lê por identificador. Sem empresa, apenas agentes da plataforma. Para agente de cliente, ambas as etapas exigem a mesma organização. |
| “Altere o prompt” | `edit_prompt` exige agente, versão lida, escopo e novo texto de até 8 mil caracteres. Confirmação local mostra o texto. Registra uma nova versão e auditoria, modo manual, preserva pausados e marca os demais para revisão. Não substitui a configuração dos canais. |
| “Adicione créditos de IA” | `grant` exige valor positivo, motivo e organização pagadora. É adição, não definição do total. Não confundir com compra, estorno, consumo, assinatura ou créditos de consultas. |
| “Confira o compliance” | `compliance` lista regras de produtos. `edit_rule` altera ativação, ação ou mensagem de uma regra existente, com verificação de versão. Uso sujeito aos caches normais do produto. |
| “O que você alterou?” | `operations` consulta propostas e recibos do dispositivo. Somente um resultado com applied e recibo comprova execução. Não recriar uma proposta se a comunicação falhou após aprovação. |

### Cobertura

Ver a [matriz dos menus, fontes e comandos confirmáveis](max-cobertura.md).

`panels` oferece os caminhos dos dois painéis. `menu` recebe um caminho e mostra **a leitura relacionada** do arquivo local `src-tauri/src/connectyhub-panels.json`. Caminhos de cliente exigem organização. O Google e o SEO do cliente têm dados de conexão, não o relatório de busca de cada cliente. O relatório de segurança é uma consulta à auditoria. O histórico de atendimento expõe estados, sem transcrições. Não há equivalência integral com botões, configurações, autorizações de parceiros ou permissões de alteração de todas as telas. Não enviar, publicar, cobrar, emitir chaves, executar SQL ou alterar planos por meio deste conector.

No computador, `code` lê em blocos de 80 linhas os fontes TS, TSX e CSS versionados de src no HEAD local. Não lê o diretório de segredos, não edita e não comprova publicação daquela revisão. Projetos de programação explicitamente pedidos têm fluxo próprio.

Ao iniciar o Max vinculado, o monitor consulta os contadores de falhas de agentes e integrações após 20 segundos e depois a cada cinco minutos, fora de ligações. Mudança para valores positivos ou perda de leitura gera aviso local e o estado fica em Configurações. Não há relatório externo, correção autônoma ou vigilância enquanto o computador está desligado.

### Protocolo de operações

A migração 0305 cria a função de operação privada, recibos e a chave de habilitação por dispositivo, desabilitada por padrão. O servidor libera somente o dispositivo escolhido. O cliente antigo continua usando o catálogo v1. O v2 assina o SHA-256 do corpo junto com versão, método, caminho, dispositivo e instante. Não aceita emitir comandos arbitrários a um endereço indicado pelo modelo. O servidor revalida o administrador e consome o instante assinado antes do processamento. As operações de banco são executadas em uma única transação por chamada.

### Comunicação e aprovações locais

A leitura periódica alimenta o Max. Os avisos de falha aguardam uma pausa em conversa local ativa, fora de ligações, apresentações, repouso ou ausência. O último resumo informado fica salvo para evitar repetição no mesmo dia. A faixa sobre o avatar foi removida. O estado técnico e as permissões pendentes ficam em Configurações → Estado da conexão. Uma falha de voz pode impedir o aviso falado.

A proposta de mudança assinada vence no servidor em dois minutos. O Max mantém uma proposta em memória por até 110 segundos. A ordem de confirmar não é uma ferramenta do modelo. A confirmação falada exige o código da proposta, a mesma sessão, o mesmo administrador local reconhecido e uma nova prova de voz e rosto. Sem identificação local no pedido, use **Revisar alteração pendente** em Estado da conexão. A tela só aparece a pedido. A confirmação manual depende do acesso à sessão local do computador. Uma falha de entrega da confirmação permite somente conferir o recibo. Não repetir a ação sem conferir o resultado.

### Preços

A migração 0306 adiciona `pricing` e `edit_price` ao escopo global. A consulta retorna até 20 registros por página, com identificador, versão e campos disponíveis. `rate` corresponde às tarifas base por unidade, inclusive tokens. `ai` lista as versões vigentes de preços por modelo e dimensão. `fixed` lista custos mensais ativos. Distinguir custo do fornecedor, créditos cobrados, plano e unidade. Uma tarifa-base não basta para calcular o custo efetivo quando há sobreposição por modelo ou plano. Consultar a tarifa de referência para custos compartilhados.

A alteração aceita um único campo, identificador, versão, valor e motivo. A confirmação revalida a versão e grava auditoria e recibo na transação. Para IA cria uma versão nova. Para custos mensais e tarifas base atualiza o registro. O limite por valor é um milhão na unidade do campo. A precisão máxima depende da coluna. Sem envio de comandos SQL ou de endereços arbitrários pelo modelo.

### Sessão privada do painel

O aplicativo usa primeiro as operações assinadas, independentes de sessão web. Para os controles assistidos, o dono abre **Conectar sessão do painel** em Estado da conexão, entra como administrador e fecha a janela. O perfil do WebView2 é próprio do Max. O modelo não recebe cookies, senhas ou tokens de sessão. `panel_catalog` indica os caminhos aceitos. `panel_read` consulta JSON em rotas fixas, com projeção parcial e paginação de texto. Dados truncados não comprovam totais. As rotas podem exigir parâmetros ou permissões adicionais.

Em escopo de cliente o Max usa o controle de acesso assistido de uma única empresa e confere a organização efetiva em `/api/internal/max/panel` antes do comando. O retorno usa o botão do próprio painel, com nova conferência de escopo. Se o retorno falhar, reconectar como administrador e conferir o resultado antes de repetir. `panel_edit` prepara ativação de agenda, janela de contato de automações e criação de agente. Essas operações usam a confirmação local e o retorno da rota normal. Não têm o recibo transacional das operações assinadas. O suporte em produção depende de login e validação por fluxo.

### Trabalho em segundo plano

As sessões de execução internas do Codex usam conversas temporárias. O histórico da tarefa e os resultados ficam no Max. Continuação após encerrar a sessão usa contexto local limitado. A conversa principal, o acervo de memórias e os históricos anteriores são preservados. Ao pedir explicitamente para ver uma tarefa no Codex, use a opção visual desde a abertura. Um trabalho interno já encerrado não tem chat persistido para abrir. Não abrir entregas automaticamente. Usar o executor interno para controle de tela apenas quando a função não existir na integração. Não contornar indisponibilidade, falta de permissão ou confirmação incerta.

## Limites da fase

O alerta de vendas, acesso a telemetria de clientes, licenciamento para terceiros e agentes por departamento continuam fora deste piloto. A integração comercial deve adicionar vinculação por usuário e empresa, expiração de sessão curta, renovação controlada, segregação de memória, plano e permissões por operação. A identidade interna nunca deve ser usada como padrão para clientes.
