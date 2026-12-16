# Max interno da ConnectyHub

Esta fase vincula o computador interno ao papel de CTO. O nome é Max. O vínculo permite pesquisar o catálogo de funções dos dois painéis, ler a versão do servidor e correlacionar localmente os resultados com o checkout de engenharia. Não existe sessão de cliente, impersonação, autorização de despesas, consulta de conversas privadas ou atuação automática em produção por este canal.

## Como conferir

Na administração da plataforma, abrir Desenvolvimento → Max interno (`/admin/max`). A tela mostra o identificador, a data de vínculo, a validade, o último acesso autenticado e a opção de revogar. A última consulta não mede disponibilidade em tempo real. O painel do cliente não tem o item.

No aplicativo interno, abrir Configurações → Estado da conexão. Uma consulta é feita no início e o botão permite verificar de novo. A ferramenta local `max_connectyhub` aceita três ações.

| Ação | Exemplo de pedido | Evidência |
| --- | --- | --- |
| status | Max, confira o seu vínculo e compare as versões local e publicada. | Empresa, papel, escopo, data do servidor e versões Git. Um HEAD diferente não implica divergência funcional. |
| panels | Max, onde o cliente trabalha com voz e onde nós administramos as chaves? | Pesquisas separadas por admin e client. O aplicativo confere se existe a página correspondente no checkout. |
| project | Max, localize os arquivos do atendimento e o plano do Universo ConnectyHub. | Índice de caminhos por nome nos diretórios src, tests, docs e supabase/migrations e orientação técnica incorporada. |

O mapa vem de `src/lib/ui/panel-navigation.ts`. Ele é uma referência de produto. Pode conter aliases e destinos condicionais. Antes de afirmar que uma função aparece para uma conta, verificar as regras da tela, contrato e permissões. O índice usa o Git local, inclui arquivos novos não ignorados e limita os resultados a 24 por página. Os nomes de arquivos e os filtros de pesquisa ficam no computador. Para aprofundar a análise, usar o fluxo autorizado de leitura de código do Max. O índice por si só não lê todos os arquivos.

## Protocolo e recuperação

1. O script local `scripts/enroll-connectyhub.ps1` cadastra uma chave RSA não exportável no perfil do Windows e salva somente identificador, versão e caminho de projeto em LocalAppData. O servidor recebe a parte pública. O instalador não transporta esse vínculo.
2. O registro interno associa um dispositivo a um administrador atual. A tabela `max_internal_identity` admite um único vínculo não revogado. Apenas o provisionamento interno pode inserir. O processo da plataforma só lê e atualiza os campos de controle. Não há rota web de emissão.
3. Cada POST para `/api/internal/max/context` traz prova assinada sobre versão do protocolo, método, caminho, identificador e horário. A validação exige diferença máxima de 60 segundos, sem origem de navegador ou parâmetros de consulta. Revalida o perfil, a expiração e a revogação e aceita cada instante assinado uma única vez, com operação atômica. O escopo é `platform.catalog.read`. O computador precisa de Windows PowerShell, relógio sincronizado e rede.
4. Não há autorização por nome, voz declarada ou endereço de e-mail. A ferramenta está restrita ao contexto local, fora de chamadas. O dispositivo é uma identidade vinculada ao perfil do Windows. A assinatura comprova posse da chave e não atesta a integridade do binário do Max. O identificador não é segredo. Não reutilizar essa versão como solução de distribuição para clientes.
5. Para interromper o acesso, revogar o identificador no painel. Revogação e vencimento impedem a próxima leitura remota. Não apagam arquivos locais, o cérebro ou as permissões de outros aplicativos. O novo vínculo requer provisionamento administrativo. Se o checkout mudar de pasta, ajustar o caminho através do script no mesmo perfil e conferir o repositório. Para uma nova chave, após revogar, preservar a configuração antiga fora do caminho ativo e provisionar outro identificador.
6. Para uma reversão, o slot anterior não contém a consulta interna. A tabela pode ser mantida sem uso. A versão antiga do Max e o código local têm cópia de recuperação independente. Não substituir em bloco uma pasta com alterações posteriores.

## Limites da fase

O alerta de vendas, acesso a telemetria de clientes, licenciamento para terceiros e agentes por departamento continuam fora deste piloto. A integração comercial deve adicionar vinculação por usuário e empresa, expiração de sessão curta, renovação controlada, segregação de memória, plano e permissões por operação. A identidade interna nunca deve ser usada como padrão para clientes.
