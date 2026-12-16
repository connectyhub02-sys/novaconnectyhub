# Max interno da ConnectyHub

Esta fase vincula o computador interno ao papel de CTO. O nome é Max. O vínculo permite pesquisar o catálogo de funções dos dois painéis, ler a versão do servidor e correlacionar localmente os resultados com o checkout de engenharia. Não existe sessão de cliente, impersonação, autorização de despesas, consulta de conversas privadas ou atuação automática em produção por este canal.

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

Alterações começam com uma proposta vinculada ao ator e ao dispositivo por dois minutos. O aplicativo exibe a proposta em janela nativa e só envia a segunda solicitação assinada se houver confirmação. O modelo não tem a ação de confirmar. A confirmação repetida do mesmo recibo retorna o resultado salvo. Uma nova proposta tem outro identificador. Não há proteção contra duas aprovações de propostas diferentes. O controle de confirmação é local e a chave do Windows continua sendo a raiz de confiança. A assinatura não atesta o processo ou a identidade física de quem clicou. Revogar em Desenvolvimento → Max interno interrompe as consultas seguintes. Para retornar apenas ao catálogo, a operação interna do servidor pode desligar operations_enabled no vínculo. O rollback para a aplicação anterior mantém as tabelas inativas.

## Limites da fase

O alerta de vendas, acesso a telemetria de clientes, licenciamento para terceiros e agentes por departamento continuam fora deste piloto. A integração comercial deve adicionar vinculação por usuário e empresa, expiração de sessão curta, renovação controlada, segregação de memória, plano e permissões por operação. A identidade interna nunca deve ser usada como padrão para clientes.
