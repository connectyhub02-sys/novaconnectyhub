# Escritório da empresa na ConnectyHub Tower

## Escritório e cidade vivos · 22/12/2026

Substitui as seções abaixo no que tratar de contratação, "Coordenar tarefas", "Nosso escritório" e agentes do escritório.

**Decisão.** Vendemos automação, não funcionários digitais. O 3D mostra o que as automações estão fazendo. Não há contratação de agentes.

**Robôs.** `public.office_activity(org)` (migração 0338, só para o servidor) lê os registros reais de cada setor em uma consulta. `src/lib/client-os/sector-robots.ts` transforma a leitura em quatro situações: `working` (senta e trabalha), `idle` (cerca de um terço caminha e os demais ficam sentados juntos, na sala de descanso ou de reunião, trocando a cada 75 s), `setup` (circula e volta à entrada, indicando o que configurar) e `attention` (parado, com aviso). Sem leitura do servidor nenhum robô aparece trabalhando. A reunião é só cenário. No passeio a cena ocupa a tela inteira, sem barra. Um botão abre o menu lateral transparente com lugares, robôs, tour, mapa e som, igual no computador e no celular.

**Mesmo mundo no painel e no Max.** O código 3D mora só no Max (`src/tower`). O painel recebe cópia gerada: `node scripts/export-team.mjs <painel>/public/tower --client`. Com `--check` no fim, o comando informa se a cópia está desatualizada. A versão fica em `public/tower/tower-version.json`. O lugar de cada robô livre é calculado pelo horário e pela identificação (`life.ts`); por isso os dois mundos mostram a mesma cena sem trocar mensagens.

**Entrada.** Ao abrir o painel, uma vez por sessão e por empresa, a câmera voa da baía até o andar da empresa e entra no escritório (`arrival.ts`, cerca de 6 s, com Pular). Não roda com redução de movimento ou economia de dados, desiste após 6 s de carregamento e corta quando o aparelho não acompanha.

**Prédios.** `universe_sites` guarda os prédios públicos e `GET /api/public/universe` entrega a lista aos dois mundos, sem dados de cliente. `lot_x` e `lot_z` indicam um prédio existente da cidade, onde o nome da empresa é aceso. Gather, Grupo Vision Brasil e Hora Space mantêm a arquitetura própria. Ainda não há tela para cadastrar prédios.

## Integração local de 18/12/2026 · segunda etapa

Esta seção atualiza a matriz anterior. Em ambos os painéis, Ver escritório 3D abre a sala de operações da Tower com dados da sessão. O número do andar fica vinculado à organização. A migration 0316 reserva os andares existentes e atribui aos clientes números estáveis a partir de 31. Operações da sede continuam no 29º e diretoria no 30º. As salas do cliente são virtuais, sem inclusão automática no mapa físico do desktop.

**Visualização.** Abertura sob demanda com WebGL2 e até 24 personagens por grupo no navegador. Os sete setores compartilham salas. Os cadastros de atendimento usam figuras humanas e as demais funções usam robôs. As funções previstas para a sede não criam registros de funcionários. A atividade de atendimento depende de execução aberta iniciada nos últimos cinco minutos. O indicador de geração de imagem usa a janela de três minutos dos pedidos studio em processamento na organização. A leitura ocorre a cada 30 segundos enquanto a área está visível. Operações curtas podem não aparecer. Animações e movimento dos monitores são ilustrativos.

**Coordenação.** O servidor resolve a empresa pelo contexto cliente ou pela organização interna e confere o ID solicitado. O painel permite preparar, cancelar e marcar como revisadas tarefas nas últimas 20, com atribuição por palavra-chave ou escolha explícita da função. A Central de skills permite pausar e retomar a preparação em todas as empresas, sem bloquear o uso direto das ferramentas. A versão das fichas ainda muda pelo código. O Max da sede pode consultar office e preparar office_prepare através da API assinada e das permissões individuais do Max interno. A integração não concede identidade administrativa ao cliente. Os demais atalhos abrem os serviços existentes. A automação em linguagem natural por empresa, execução em fila e acompanhamento de entregas das demais funções seguem pendentes.

**Imagem.** Na Central de skills, consulte os projetos e vincule uma chave de modelo de imagem ativa da empresa. O vínculo guarda o ID da chave e exige administrador da plataforma. A remoção desliga o acesso pelo estúdio sem revogar a chave. O proprietário ou administrador da empresa abre a tarefa de design no Estúdio, confere a descrição e escolhe se envia uma foto como referência. A cotação envia os insumos ao provedor para contar tokens. A confirmação verifica empresa, pessoa, chave, descrição, formato e foto. Uma reserva maior exige nova cotação. A reserva é uma estimativa. A API registra o consumo efetivo e o recibo, inclusive no modo de medição interna. O resultado é um fundo local que precisa ser salvo ou baixado. Não há publicação automática.

**Ordem de homologação.** Aplicar supabase/migrations/0316_office_work.sql no ambiente de teste. Instalar o código e public/tower/tower-office.js gerado a partir do Max com scripts/export-team.mjs. Validar com dois clientes, uma conta de leitura e a sede. Conferir troca de sessão, isolamento do histórico e da chave, revogação durante uso, repetição da mesma tarefa e reserva insuficiente. Conferir o recibo com a carteira antes de repetir uma chamada incerta. Validar o Max atualizado no 29º andar e o bloqueio de cada permissão separadamente. A validação local não efetuou chamadas pagas ou mutações em produção.

## Matriz local dos dois painéis em 18/12/2026

O admin alterna entre Nossa operação em `/admin/operacao` e Gestão da plataforma em `/admin`. O escritório interno reúne 13 setores com 50 posições previstas. Referência da Tower de operações no 29º e diretoria no 30º. Só os atendentes de WhatsApp com registro são contados como cadastrados. A consulta usa o registro da plataforma e os canais da organização interna. O cliente mantém a navegação e sete setores. A capacidade depende da cota de atendentes do contrato.

| Setor | Cliente | Nossa operação e pendências |
| --- | --- | --- |
| Administração | Empresa e equipe | Sede e organograma. Falta o Max delegar tarefas por empresa e retornar recibos. |
| Atendimento | Agentes e conversas | Cadastro interno e estados dos canais. Conexão sozinha não indica trabalho em andamento. |
| Vendas | Catálogo, loja e pedidos | Produtos próprios. Falta a visão de pedidos equivalente. |
| Social Media | Estúdio, Biblioteca e Publicações | Mesmo editor e fluxo de revisão com a organização interna. Falta a geração de imagens por IA. |
| Tráfego e métricas | Meta Ads, Google Ads e SEO | Ferramentas próprias e relatórios de divulgação. Falta a visão consolidada de vendas e atendimento. |
| Automações | Fluxos por empresa | Falta a área de fluxos próprios. Rotinas globais ficam em Gestão da plataforma. |
| Ferramentas de IA | Consultas e voz | Faltam as telas operacionais equivalentes. A gestão das APIs permanece separada. |

Desenvolvimento, infraestrutura, financeiro, segurança e qualidade, sucesso do cliente e pesquisa e inovação têm funções planejadas. Falta cadastrar as skills internas desses seis setores. Para ampliar a equipe, atualizar a relação entre as fichas em `src/lib/client-os/team.ts` e as ferramentas em `src/lib/admin/operation-model.ts`. A Central de skills mostra a versão da ficha e o acesso em cada painel.

**Estúdio** — O editor manual foi estendido aos planos pagos ativos Start, Pro e Scale, incluindo contas sem saldo de IA. Respeitar a exceção contratual `creative_studio`. O especialista continua na equipe Scale. Os sete modelos aplicam texto, cor e chamada. O cliente escolhe a foto e a marca. A gravação usa a autorização de Publicações, a cota e a retenção da biblioteca. Uma retomada na mesma edição ignora arquivos com resposta confirmada. Conferir na biblioteca qualquer envio com resposta perdida.

Ao abrir Publicações com `artes`, o servidor resolve até dez IDs distintos nas últimas 18 mídias visíveis da organização e preserva a ordem. Se faltar uma imagem, recusar a seleção inteira. Facebook e Instagram começam desmarcados nesse fluxo. Salvamento, aprovação, agendamento e entrega são passos distintos. Para homologar, abrir sessões autorizadas de uma empresa de teste e da sede, salvar uma arte em cada uma, trocar de empresa e conferir isolamento, consumo de armazenamento, ordem e destinos do rascunho. Evitar publicação real durante a verificação.

Direção de produto · 18/12/2026 · Proposta e primeira entrega local

O cliente abre o escritório pelo painel, pela Tower ou por voz. Ele vê a mesma empresa, os mesmos atendentes e as mesmas tarefas. O computador pode ser desligado porque a execução de negócio cabe ao servidor. A animação mostra o último estado observado. Ao perder conexão, a interface deve sinalizar que os dados estão desatualizados.

## O que contratar e o que construir

A ConnectyHub deve ser dona das permissões, da memória de cada empresa, das chamadas aos provedores, dos registros de custo e dos critérios de sucesso. Escrever uma skill própria por tarefa, reaproveitando os serviços e as filas atuais. Uma skill especifica quando agir, ferramentas permitidas, dados necessários, custo, forma de conferir o resultado e conduta em caso de falha. O modelo só entra onde há interpretação, criação ou análise. Atualizar uma foto ou mover um avatar não demanda uma chamada de IA.

O [Ralph](https://github.com/snarktank/ralph) é um exemplo de automação de desenvolvimento por ciclos sobre uma lista de requisitos. Avaliar em desenvolvimento isolado, com testes, limite de iterações, revisão e sem acesso às credenciais dos clientes. Para tráfego, avaliar referências como a [auditoria da GoMarble](https://github.com/gomarble-ai/marketing-agent/blob/main/skills/gomarble-skills-meta-ads-audit/SKILL.md) como método de diagnóstico. Verificar licença, manutenção, dependências, destino dos dados e resultados em cenários conhecidos antes de incorporar código. Não há dependência desses repositórios nesta entrega.

## Responsabilidades

| Setor | Função | Sinal verificável | Primeira ação possível |
|---|---|---|---|
| Meu escritório | Max, CTO da empresa | Empresa e permissões vigentes | Resumir as pendências por setor |
| Atendimento | Um avatar por atendente cadastrado | Vínculo do WhatsApp e execução do agente | Sinalizar desconexão ou atendimento |
| Vendas | Gestão do catálogo | Produto ou pedido da loja | Preparar cadastro com preço e estoque para revisão |
| Social Media | Planejamento de conteúdo | Rascunho, calendário e recibos por rede | Propor uma pauta e conferir entregas |
| Anúncios e resultados | Meta Ads, Google Ads, análise do site e busca orgânica | Relatórios por conta e janela | Comparar custo por resultado com a qualidade no CRM |
| Automações | Supervisão dos fluxos | Execuções, bloqueios e falhas | Mostrar o último passo concluído |
| Ferramentas de IA | Pesquisa, voz e áudio | Pedido e recibo de consumo | Explicar resultado e custo |

**Uma função visual não é um atendente cadastrado.** O escritório organiza os setores mesmo quando vazios. Somente atendentes reais aparecem na listagem de agentes. Nunca criar registros no cadastro de atendentes para decorar salas. Não usar nome de pessoa, nome da empresa ou andar como chave de acesso.

## Exemplo de operação de uma imobiliária

1. O titular cria a Luna e conecta o número. Ela aparece em Atendimento, com a imagem cadastrada. Um segundo número ligado a ela continua representando uma única pessoa.
2. O Max recebe o objetivo de agendar visitas. Consulta os imóveis disponíveis, o público e a região autorizados, o calendário e o orçamento. Pede somente os dados faltantes.
3. Vendas confere a oferta. Social Media prepara o criativo. Tráfego propõe um teste com custo-alvo por visita. O Max compara alternativas e questiona uma verba insuficiente com base no histórico.
4. O servidor confere o plano, a conta, a cobrança, a categoria do anúncio e os limites autorizados. Um rascunho não é veiculação. Alertas e resultados são registrados com a empresa, a tarefa e os identificadores do provedor.
5. Atendimento registra os contatos e o CRM informa comparecimentos. Na revisão semanal, o Max separa conversas, visitas marcadas, realizadas e vendas. Recomenda uma ação mensurável e define quando reavaliá-la.

## Sequência técnica

**Atualização local de 18/12.** O modelo em src/lib/client-os/team.ts passou a incluir Administração e os seis setores operacionais. Start tem seis funções de equipe, Pro nove e Scale treze, incluindo a coordenação planejada do Max. Com as vagas padrão do WhatsApp, a capacidade proposta é 7, 13 e 21. O painel usa a cota efetiva da empresa e mantém a contagem de cadastros reais separada. O aviso de upgrade é local ao navegador. A Central de skills consulta as fichas estáticas por setor e plano. As funções não concedem permissões. Não há migração de contrato, cobrança ou agente. O teste mostra o modelo Start e continua sujeito às restrições dos serviços.

O estúdio de montagem aceita fotos, títulos e cores e exporta JPG ou ZIP com as artes. A gravação opcional usa a biblioteca autenticada existente. A criação de imagem inédita com modelo generativo ainda exige integração com a autorização, o orçamento e o recibo de IA da empresa. A análise de mídia e as propostas de campanhas continuam no Meta Ads.

**Etapa local implementada.** O painel mostra os seis setores operacionais e o cadastro real de atendentes do WhatsApp. GET /api/dashboard/office exige sessão e compara companyId com a organização selecionada. A resposta traz apenas a empresa, a hora de leitura, um aviso de cobertura parcial e os campos de exibição. A tela consulta a cada 30 segundos enquanto visível. Um estado de execução depende de uma tarefa em andamento, sem finalização e iniciada há menos de cinco minutos. Operações que começarem e terminarem entre consultas podem não aparecer. Os demais setores são atalhos funcionais com ilustrações. O painel de Meta Ads tem perguntas para montar a proposta, indicação de cobrança e acesso à Meta. A criação manual usa WhatsApp quando há números disponíveis. A execução da proposta com IA ainda aceita apenas site.

**Próxima integração.** Associar a sessão do Max do cliente à organização pela identidade autorizada do usuário. A integração administrativa privada do Max pertence à plataforma. Não distribuir seus privilégios aos clientes. Na Tower, associar cada empresa a uma sala por identificador estável. Reutilizar os modelos de src/tower/workers.ts. Exibir o último retrato ao conectar, processar eventos em ordem e renovar o retrato em caso de lacuna. Descartar eventos de outra empresa ou de sessão expirada. Desvincular um número preserva o atendente, apagar o cadastro retira o avatar.

**Operação contínua.** Reaproveitar os trabalhos de servidor e seus recibos. Associar cada tarefa a empresa, responsável, origem, escopo, prazo, chave de idempotência, versão, custo e resultado. Separar leitura, preparação, publicação, ativação e ajuste de orçamento. Revalidar permissões na execução. Em falhas de retorno, consultar o provedor antes de repetir. O Max recebe o resumo necessário e mantém o histórico por empresa. Sem conversas privadas, credenciais ou cartões nos eventos visuais.

**Aceite antes de disponibilizar.** Usar duas empresas distintas com atendentes homônimos. Confirmar criação, pausa, desconexão, reconexão e remoção. Desligar o computador, acompanhar uma tarefa no servidor e reabrir o escritório para conferir o resultado sem execução duplicada. Validar restrições de plano, revogação, troca de empresa, orçamento, alerta de dados desatualizados e custo de IA. Este roteiro ainda requer validação com sessões reais.

**Visual vigente (22/12/2026).** Na cidade andam somente robôs. Os atendentes de WhatsApp são pessoas, desenhadas como hologramas no escritório. Os robôs são as ferramentas. Não acrescentar pessoas realistas antes da fase do Unreal Engine.
