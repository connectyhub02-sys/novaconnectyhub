# Isolamento da operação ConnectyHub — 08/12/2026

Diretriz do titular: a empresa externa mencionada na auditoria consome as APIs ConnectyHub a partir de sua própria plataforma. Não deve ser administrada como infraestrutura, rede social ou integração da operação própria, nem ser usada como projeto Google da ConnectyHub. Preservar somente os vínculos necessários ao consumo das APIs, cadastro, cobrança e histórico.

## Verificação de produção

A operação própria é ConnectyHub Interno (`connectyhub-platform-whatsapp`, plano internal). O Client ID compartilhado Google pertence ao projeto **989076448907**, o projeto ConnectyHub `gen-lang-client-0089240657`. Não há credencial do projeto externo nesse par. As contas selecionadas Google Ads, Analytics, Search, Merchant, Tag Manager e Meta são da ConnectyHub. YouTube, TikTok, Threads e X selecionados também são da ConnectyHub. Não há conexão LinkedIn nessa organização.

O cliente externo ativo tem um consumidor API WhatsApp e não tem linhas em organization_integrations, social_connections ou google_service_connections. Os dois cadastros duplicados antigos já estão arquivados. O callback de links nativos WhatsApp pertence à entrega da API e deve permanecer; removê-lo alteraria a entrega ao consumidor.

Encontrados para retirada: um cadastro de infraestrutura com acesso de cliente habilitado; dois atalhos administrativos específicos; um inventário do controlador de hospedagem e um mapeamento de contabilização R2; um agendamento ConnectyHub que operava histórico Inngest externo; seis ativos não selecionados e sete referências em listas de descoberta Google/Meta da operação própria. Três propriedades Analytics e uma propriedade Search acessíveis pelo mesmo login também precisam ser excluídas das opções desta conexão.

## Implementação

Exclusões de recursos são registradas por conexão, no servidor. As listas e seleções Google respeitam as exclusões, inclusive consulta direta de fluxo e reconexão. A descoberta Meta remove contas excluídas antes de escolher credenciais e a seleção direta também rejeita esses IDs. Outras organizações mantêm suas próprias conexões e permissões. Nenhuma revogação de acesso foi feita no Google ou Meta e nenhum recurso externo é excluído.

Atalhos específicos removidos da aplicação. A retirada de cadastro/controlador só remove gestão na ConnectyHub: não usa comandos de excluir, parar ou reiniciar os containers externos. Backups de recuperação ficam privados na VPS. Auditoria histórica é preservada, sem ser tratada como configuração ativa.

Validação inicial: 71 testes em 10 arquivos e ESLint passaram. O teste Meta de estado OAuth tinha mock antigo de cobrança, atualizado para a dependência usada pela produção. Publicação e limpeza operacional serão confirmadas abaixo.

## Perfil da Empresa — somente ConnectyHub

O projeto válido para este trabalho é [ConnectyHub no Google Cloud](https://console.cloud.google.com/home/dashboard?project=gen-lang-client-0089240657), número **989076448907**. A resposta anterior do suporte apontou um projeto externo e não comprova aprovação GBP deste projeto. Fica retirada a recomendação de reaproveitar qualquer projeto externo. Próximo passo é corrigir essa associação no caso `5-4392000041883`, solicitando análise do projeto próprio. Nenhuma mensagem enviada.
