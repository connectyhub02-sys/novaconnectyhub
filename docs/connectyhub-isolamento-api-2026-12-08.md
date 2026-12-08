# Isolamento da operação ConnectyHub — 08/12/2026

Diretriz do titular: a empresa externa mencionada na auditoria consome as APIs ConnectyHub a partir de sua própria plataforma. Não deve ser administrada como infraestrutura, rede social ou integração da operação própria, nem ser usada como projeto Google da ConnectyHub. Preservar somente os vínculos necessários ao consumo das APIs, cadastro, cobrança e histórico.

## Verificação de produção

A operação própria é ConnectyHub Interno (`connectyhub-platform-whatsapp`, plano internal). O Client ID compartilhado Google pertence ao projeto **989076448907**, o projeto ConnectyHub `gen-lang-client-0089240657`. Não há credencial do projeto externo nesse par. As contas selecionadas Google Ads, Analytics, Search, Merchant, Tag Manager e Meta são da ConnectyHub. YouTube, TikTok, Threads e X selecionados também são da ConnectyHub. Não há conexão LinkedIn nessa organização.

O cliente externo ativo tem um consumidor API WhatsApp e não tem linhas em organization_integrations, social_connections ou google_service_connections. Os dois cadastros duplicados antigos já estão arquivados. O callback de links nativos WhatsApp pertence à entrega da API e deve permanecer; removê-lo alteraria a entrega ao consumidor.

Encontrados para retirada: um cadastro de infraestrutura com acesso de cliente habilitado; dois atalhos administrativos específicos; um inventário do controlador de hospedagem e um mapeamento de contabilização R2; um agendamento ConnectyHub que operava histórico Inngest externo; seis ativos não selecionados e sete referências em listas de descoberta Google/Meta da operação própria. Três propriedades Analytics e uma propriedade Search acessíveis pelo mesmo login também precisam ser excluídas das opções desta conexão.

## Implementação

Exclusões de recursos são registradas por conexão, no servidor. As listas e seleções Google respeitam as exclusões, inclusive consulta direta de fluxo e reconexão. A descoberta Meta remove contas excluídas antes de escolher credenciais e a seleção direta também rejeita esses IDs. Outras organizações mantêm suas próprias conexões e permissões. Nenhuma revogação de acesso foi feita no Google ou Meta e nenhum recurso externo é excluído.

Atalhos específicos removidos da aplicação. A retirada de cadastro/controlador só remove gestão na ConnectyHub: não usa comandos de excluir, parar ou reiniciar os containers externos. Backups de recuperação ficam privados na VPS. Auditoria histórica é preservada, sem ser tratada como configuração ativa.

Validação: 71 testes em 10 arquivos, ESLint, build webpack e TypeScript passaram. O teste Meta de estado OAuth tinha mock antigo de cobrança, atualizado para a dependência usada pela produção.

## Limpeza operacional concluída

Executada às 19:29 BRT somente no banco/configuração ConnectyHub. Backup privado: `/opt/connectyhub/app/private-backups/isolation-20261208T222944Z` (diretório 700, arquivos 600).

- Removido o cadastro externo de `infra_projects`, encerrando a exibição/gestão no admin e no cliente. Zero deployments, migrations ou telemetrias associados; a única auditoria foi preservada com projeto nulo e alvo histórico.
- Removidos os seis ativos de descoberta não selecionados e as sete referências de listas Google/Meta. Configuradas exclusões por conexão para três contas Ads, quatro Meta, três propriedades Analytics e uma Search. IDs excluídos permanecem somente como política de bloqueio, não como ativos utilizáveis.
- Removidos os mapeamentos do controlador de hospedagem e do inventário R2; snapshots públicos agora têm `projects: {}`. Somente o controlador da ConnectyHub foi reiniciado. Nenhum container, banco, bucket, credencial ou volume externo foi alterado.
- Retirados dois aliases administrativos de proxy do domínio ConnectyHub; Caddy validado/recarregado. Retirado um agendamento ConnectyHub que operava retenção de histórico externo. Qualquer retenção dessa plataforma deve ser tratada no projeto dela.
- Coletor da ConnectyHub passou a detalhar apenas containers da plataforma, do seu Supabase e de seu builder; a leitura real mostrou 26 serviços, sem detalhes externos. Totais de CPU/RAM/disco continuam representando a VPS compartilhada inteira. O coletor foi instalado separadamente da imagem web, com backup e verificação de escopo.

Invariantes: hash do cadastro e das chaves do consumidor API idêntico antes/depois; consumidor ativo; callback nativo e configuração de entrega API preservados. Consulta final retornou zero cadastros de infraestrutura e zero ativos externos nas listas próprias. A verificação autenticada do admin mostrou a retirada do projeto e da categoria de serviços externos. Auditoria e backups históricos não foram apagados. Não foi enviado tráfego de teste pela API do cliente.

## Perfil da Empresa — somente ConnectyHub

O projeto válido para este trabalho é [ConnectyHub no Google Cloud](https://console.cloud.google.com/home/dashboard?project=gen-lang-client-0089240657), número **989076448907**. A resposta anterior do suporte apontou um projeto externo e não comprova aprovação GBP deste projeto. Fica retirada a recomendação de reaproveitar qualquer projeto externo. Próximo passo é corrigir essa associação no caso `5-4392000041883`, solicitando análise do projeto próprio. Nenhuma mensagem enviada.

Consulta autenticada no projeto próprio: o painel confirmou nome Connectyhub, número 989076448907 e ID gen-lang-client-0089240657. A tentativa de ler cotas de My Business Business Information API redirecionou à biblioteca com botão **Ativar**. Essa API está desativada; cota e aprovação GBP não foram comprovadas. Não foi ativada nesta limpeza.

## Publicação e resultado observado

Aplicação `99663dbe0e9d272ac00947c001fc0780f7c888d2` publicada no slot **b/3131**, com `5d33f9bb51142449df544fbe975154b8716e462d` preservada em **a/3130**. Branch `codex/connectyhub-api-only-isolation`. Sem mudança de esquema/migration; houve limpeza transacional dos registros descritos acima. O retorno de imagem não restaura registros removidos nem os aliases; eventual recuperação seletiva exige usar o backup privado conforme a necessidade.

Smoke da candidata e do domínio: health/SHA, login, 21 assets, três rotas protegidas, teste Google sem sessão 401, ambos os antigos atalhos operacionais 404 e Inngest autenticado com 71 funções. Caddy validado, IndexNow aceito pelo fluxo normal.

Conferência autenticada às **19:41:45 BRT**: Central Google listou somente as contas Ads próprias 5753432299 (administradora) e 2011480762 (anunciante), Analytics 478860449/G-MN9Q0V72D7 e as duas propriedades Search do domínio connectyhub.com.br. Leitura real de Ads, Analytics e Search continuou conferida. Conexões mostrou contas próprias Meta, WhatsApp oficial, YouTube, TikTok, Threads, X, Google e Bing; LinkedIn Em breve. Não foi iniciada reconexão nem ampliado consentimento.

Limite: exclusões se aplicam aos recursos identificados nesta auditoria e registrados por conexão. O acesso do titular a outras empresas no Google/Meta não foi revogado. Históricos, testes de isolamento, backups de recuperação e o cadastro de consumidor API não são recursos operacionais próprios e foram preservados.
