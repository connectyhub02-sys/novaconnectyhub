# Universo ConnectyHub

Plano de engenharia de 16/12/2026 · ConnectyHub e Max

O primeiro resultado que o produto deve entregar é uma empresa conseguir trabalhar com clientes reais pelo WhatsApp, vender, organizar a operação e medir o que aconteceu. A cidade mostra esse trabalho. O comércio entre participantes é uma expansão posterior.

## Situação do piloto de 16/12/2026

O Max interno tem catálogo e consultas operacionais privadas. A cobertura de leitura de cada módulo e os três tipos de alteração com recibo estão documentados separadamente. Ver [operação do vínculo](max-interno.md). A etapa 2 tem escopo parcial. Não foi habilitada a participação de outra empresa. O fluxo de alertas de venda, o instalador comercial e os departamentos continuam no planejamento. Os resultados operacionais prevalecem sobre as hipóteses abaixo.

## Um produto com duas partes

Abra o arquivo local **Universo ConnectyHub.code-workspace** na pasta Universo ConnectyHub em Documentos. Ele reúne a árvore de trabalho da ConnectyHub usada para esta entrega e a instalação de desenvolvimento original do Max (Projeto jarvis). O Git, as dependências, as configurações e as versões de cada parte permanecem independentes. Ao substituir a árvore de trabalho da ConnectyHub, atualize o caminho da primeira pasta. O arquivo de workspace organiza o desenvolvimento. A conexão entre os programas depende das etapas abaixo.

No computador do cliente, o Max mostra a cidade, recebe a fala, exibe tarefas, abre o painel e mantém a memória daquele trabalho. Na ConnectyHub, os serviços autenticam a conta, autorizam ações, mantêm pedidos e pagamentos, coordenam agentes e controlam limites, eventos e licenças. O atendimento precisa continuar mesmo com o computador desligado. Cada computador renderiza sua cena e recebe apenas os dados permitidos. Nenhum deles precisa servir dados para os demais.

## Inventário técnico verificado no código

| Capacidade | Onde trabalhar | Decisão |
| --- | --- | --- |
| Aplicativo Windows | Max, src-tauri/tauri.conf.json e src-tauri/src/lib.rs | Partir do aplicativo Tauri existente. Separar configuração de desenvolvimento, edição interna e versão distribuída. |
| Pessoa e locutor | Max, src-tauri/src/faces.rs, face_registry.rs, speakers.rs, speaker_registry.rs, identity.rs e admins.rs | Reaproveitar reconhecimento e preferências locais. O papel na empresa vem da sessão do servidor. Uma voz reconhecida sozinha nunca concede administração da plataforma. |
| Conhecimento | Max, src-tauri/src/brain.rs, memory.rs, daily_memory.rs e agenda.rs | Base comum versionada com orientação sobre o produto. Memória privada inicialmente vazia para cada empresa, separada por conta e perfil. Excluir do instalador dados, dispositivos, credenciais, histórico e projetos do fundador. |
| Coordenação | Max, src-tauri/src/tasks.rs, visible_tasks.rs e office_activity.rs | Preservar o encaminhamento direto, acompanhamento e tratamento de execução incerta. Uma entrega incerta deve ser reconciliada antes de repetir uma tarefa. |
| Escritório anterior | Max, src-tauri/src/openbot.rs e company.rs | LEGACY_OFFICE_RETIRED está ativo. O código antigo de contratação ainda existe, mas a entrada operacional foi aposentada. Construir departamentos com tarefas autorizadas e os agentes atuais. Manter OpenBot desligado. |
| Trabalho externo | Max, src-tauri/src/comms.rs, computer_control.rs e video_editor.rs | Há componentes para comunicação, automação e exportação de vídeo. Validar cada fluxo em separado. Bloquear por padrão o acesso do cliente a executores internos de engenharia, ambientes de produção e credenciais. |
| Cidade e sede | Max, src/tower/main.ts, directory.json, floors.ts e workers.ts | Three.js já renderiza via WebGL local. Há recepção, auditório, andares e setores pré-configurados. Conectar o diretório a registros de empresas e os avatares a tarefas verificadas. |
| Painel | ConnectyHub, src/lib/development-access.ts, src/app/admin/desenvolvedores e src/app/admin/documentacao | Centralizar emissão, revogação e documentação no administrador da plataforma. Preservar os clientes técnicos autorizados. |
| Resultado comercial | ConnectyHub, src/lib/sales-catalog/payment-sessions.ts, supabase/migrations/0080_payment_evidence_and_reviews.sql e src/lib/client-os/dashboard-overview.ts | O catálogo já distingue comprovação de confirmação. A visão de 30 dias é útil para conciliação. O alerta deve nascer da transição persistida do pedido. |

Este inventário identifica pontos reais de reaproveitamento. Não comprova implantação do Max nos clientes, integração de pagamento com a cidade, biometria em campo ou execução dos departamentos.

## Sequência de programação e critérios de entrega

### 1. Administração privada

- Reunir os repositórios no workspace e manter um plano comum. Reservar chaves, escopos, webhooks, controles MCP e referências técnicas para a equipe da plataforma.
- Abrir Desenvolvimento → Projetos e chaves. Para IA, conferir o contrato pagador antes de criar uma chave. Para Voz e Consultas, conferir a empresa selecionada. WhatsApp e API oficial Meta mantêm suas telas administrativas especializadas.
- Preservar chaves pré-existentes sem copiá-las. Uma chave armazenada como hash não admite recuperar o segredo original. Em caso de perda, criar outra, trocar no consumidor autorizado e só então revogar a anterior.
- Critério de aceite: cliente comum, inclusive proprietário de empresa, sem emissão, listagem técnica ou download de documentação. Estúdio, consultas de negócio e integrações existentes continuam disponíveis conforme o plano. O bloqueio de emissão não revoga uma chave já entregue. Revisar os consumidores autorizados antes de restringir o uso de credenciais antigas.

### 2. Vínculo do Max com uma empresa

- Primeiro piloto na empresa interna de teste. Depois, Vision como primeira empresa separada. Não testar emissão nem venda real em nome de cliente.
- O instalador apresenta o Max e orienta o login da ConnectyHub. Com uma conta autenticada, o usuário escolhe a empresa. O servidor associa usuário, empresa, Max, instalação e permissões. Uma empresa pode ter vários usuários e dispositivos. O identificador público de um Max não é credencial de acesso.
- Abrir pelo navegador o fluxo de autenticação aprovado. Usar sessões curtas, renovação revogável, armazenamento seguro do sistema operacional e dispositivo registrado. Proteger a troca de empresa e a remoção de usuários. Não embarcar chave mestra, acesso direto ao banco ou contas internas.
- Primeiras operações privadas propostas: consultar o vínculo e os recursos habilitados, listar agentes da própria empresa, listar eventos e registrar recebimento. Aproveitar os serviços do painel. Evitar criar um MCP administrativo geral ou uma API pública para esse fluxo.
- Para a experiência comercial, resolver provedor e custo de inferência antes de vender planos. Homologar separadamente a modalidade de login, licença e cobrança. Não prometer que uma assinatura individual do ChatGPT cobre o processamento do produto.
- Aceite: organização A não enxerga B nem trocando o identificador. Um dispositivo revogado para de receber e executar. O Max do cliente se apresenta como integrante daquela empresa. O Max da ConnectyHub usa perfil operacional próprio e permissões de plataforma explicitamente concedidas.

### 3. Primeira entrega comercial de ponta a ponta

O atendente recebe um pedido no WhatsApp. O catálogo registra o pedido. Quando o servidor confirma o pagamento, o Max do comerciante informa, por exemplo, “O pedido 184 foi pago. Entraram R$ 78,90. A cozinha já pode começar o preparo.” A última frase só cabe se o processo autorizar o preparo nessa etapa. Abrir o pedido pelo painel deve mostrar o mesmo valor e a mesma situação.

1. Observar a entrada de sales_catalog_orders.payment_status em confirmed. Cobrir tanto a confirmação financeira verificada quanto a manual autorizada e registrar a origem. Validar também pedidos inseridos diretamente como confirmados. Separar a venda do cliente da cobrança da assinatura ConnectyHub.
2. Gravar o evento com o pedido na mesma transação. Entregar por uma fila persistente. Distinguir empresa, pedido, tipo e ciclo de pagamento. Um webhook repetido não gera outra venda. Um novo pagamento real após estorno pode ter outro ciclo.
3. Começar com leitura periódica autenticada por cursor e confirmação de recebimento. O servidor seleciona empresa e destinatários. O aplicativo registra o evento antes de confirmar, deduplica por identificador e escolhe o dispositivo principal para falar.
4. Ao reconectar, conferir o estado mais recente e agrupar avisos antigos. Estorno, cancelamento e reabertura têm eventos próprios. O histórico deve distinguir gravado, entregue, anunciado e lido. Reprodução de áudio não prova que uma pessoa ouviu.

Proposta de mensagem privada e fictícia. Versão inicial, sem rota em produção.

~~~json
{
  "version": 1,
  "type": "sale.payment_confirmed",
  "event_id": "evt_example_01",
  "organization_id": "org_example",
  "order_id": "order_example_184",
  "payment_cycle": 1,
  "source": "verified_payment",
  "amount_minor": 7890,
  "currency": "BRL",
  "occurred_at": "2026-12-16T18:00:00-03:00"
}
~~~

O alerta pode ser produzido por regra, sem chamar um modelo de linguagem. Dados de cartão, endereço, telefone e conversa ficam fora do evento. Valores e detalhes aparecem apenas a usuários com a permissão financeira correspondente. O modo discreto omite valores em ambientes compartilhados.

| Cenário do piloto | Resultado necessário |
| --- | --- |
| Comprovante enviado, Pix criado ou carrinho em aberto | Nenhum aviso de pagamento confirmado |
| Confirmação duplicada e reinício durante o recebimento | Uma venda na fila e um único aviso no dispositivo principal |
| Computador desligado por um dia | Atendimento segue ativo. Ao voltar, Max resume pendências válidas. |
| Empresa ou dispositivo sem acesso | Sem conteúdo, sem aviso e sem execução |
| Estorno antes da reconexão | Informar a situação atual sem comemorar a venda revertida |
| Confirmação manual autorizada | Origem explícita, diferenciada da liquidação automática |

### 4. Departamentos com entregas reais

Criar um registro de trabalho por empresa, departamento, objetivo, agente responsável, recursos permitidos, custo máximo, prazo, estado, aprovação e evidência de resultado. O Max coordena. O servidor valida cada ação e os limites simultâneos do plano, inclusive quando dois dispositivos tentam criar agentes ao mesmo tempo. Separar a licença do coordenador das vagas de atendentes e especialistas. A definição comercial das cotas continua aberta.

| Departamento | Primeira entrega | Evidência |
| --- | --- | --- |
| Atendimento e vendas | Atender no WhatsApp, montar pedido e acompanhar pagamento | Pedido, atendimento e confirmação reconciliados |
| Marketing | Analisar catálogo e preparar campanha | Público, orçamento e prévia aprovados antes da publicação |
| Vídeo | Montar versão para revisão a partir de material autorizado | Arquivo exportado e revisado |
| Desenvolvimento interno | Agrupar erros, reproduzir problema e propor correção | Teste, revisão, versão implantada e possibilidade de reversão |
| Financeiro | Conferir pedidos, estornos e divergências | Totais conciliados e exceções documentadas |

O piloto de escrita começa com rascunhos. Gastos, disparos, publicação e mudanças em produção seguem autorizações específicas. Recomendar upgrade com base em demanda, limites atingidos e benefício estimado. A compra depende de confirmação do responsável.

### 5. Escritório visual conectado

Vincular cada sala ao departamento, cada posto a um agente e cada atividade a uma tarefa. O usuário pode entrar no escritório ou pedir ao Max que abra diretamente o pedido, a campanha ou o vídeo. A mesma operação precisa funcionar com o 3D fechado. Começar pelo andar de uma empresa e pelo painel de operações da ConnectyHub.

Distribuir os modelos e texturas por pacotes versionados e atualizar o diretório por dados. Adicionar uma empresa a uma sala existente requer atualizar o registro. Um edifício inédito pode exigir novos ativos. Manter perfis gráficos leves e modo painel. Só baixar interiores privados após autorização. Evoluir a orla inspirada em Balneário Camboriú e Dubai, a ConnectyHub Tower e os prédios próprios de Vision, Workspace e Gather após validar o uso diário. Conferir o mapeamento de HoraSpace e Workspace antes de alterar nomes existentes.

### 6. Relacionamento e ecossistema

1. Max do cliente registra uma sugestão com contexto de negócio e protocolo. Max da plataforma agrupa pedidos, mede impacto e devolve decisão e andamento. Priorizar sinais operacionais claros e resumos pertinentes. Memórias pessoais e pastas do computador permanecem separadas.
2. Diretório de ofertas e demandas por região. Cada empresa escolhe o que publicar. Max solicita apresentação a outro Max pelo servidor e o destinatário aceita, recusa ou limita o contato. A mensagem recebida é um pedido externo, nunca uma instrução administrativa.
3. Negociações com histórico, orçamento e autorização do responsável. Medir apresentações úteis, propostas e vendas atribuídas. Distinguir venda originada fora da cidade e negócio encontrado na rede.
4. Abrir auditório, reuniões e convenções gratuitas. Depois introduzir ingressos, salas privadas, patrocínio e participação de representantes digitais com permissões próprias.

**Indicador para decidir a expansão** — medir quantas empresas completam um trabalho real semanalmente, tempo poupado, receita conciliada, falhas e alertas duplicados. O número de avatares andando pela cidade, isoladamente, não mede valor entregue.
