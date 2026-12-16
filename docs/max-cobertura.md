# Cobertura do Max interno por menu

O Max local resolve o caminho com `menu`. Cada linha identifica uma fonte de leitura relacionada e os comandos de alteração disponíveis. Um caminho de cliente requer a organização selecionada. O mapa é testado contra a navegação publicada. A existência de uma fonte não garante dados disponíveis, paridade visual ou acesso a serviços de terceiros. Consulte o [guia operacional](max-interno.md) para as condições e limites.

## Administração

| Caminho | Fonte | Alcance | Alteração com confirmação |
| --- | --- | --- | --- |
| `/admin` | `dashboard` | Indicadores principais, sem o detalhe de cada widget | — |
| `/admin/producao-videos` | `resources videos` | Identificador, rótulo, estado e data | — |
| `/admin/google` | `resources google` | Identificador, rótulo, estado e data | — |
| `/admin/conexoes` | `resources integrations` | Identificador, rótulo, estado e data | — |
| `/admin/analytics` | `analytics` | Site da ConnectyHub, últimos 30 dias | — |
| `/admin/seo` | `seo` | Relatório do Search Console da plataforma | — |
| `/admin/agentes` | `agents` | Lista e busca de agentes, prompt por ID | Prompt |
| `/admin/whatsapp/atendimento/visitantes` | `resources visitors` | Identificador, rótulo, estado e data | — |
| `/admin/whatsapp/atendimento` | `resources attendance` | Identificador, rótulo, estado e data | Prompt do agente |
| `/admin/inteligencia` | `resources intelligence` | Identificador, rótulo, estado e data | — |
| `/admin/conteudo` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/admin/setores` | `resources sectors` | Identificador, rótulo, estado e data | — |
| `/admin/ceo` | `overview` | Conversas, falhas, execuções e pagamentos de hoje | — |
| `/admin/aprovacoes` | `resources approvals` | Identificador, rótulo, estado e data | — |
| `/admin/redes-sociais/publicacoes` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/admin/redes-sociais/calendario` | `resources calendar` | Identificador, rótulo, estado e data | — |
| `/admin/redes-sociais/biblioteca` | `resources social_library` | Identificador, rótulo, estado e data | — |
| `/admin/redes-sociais/contas` | `resources social` | Identificador, rótulo, estado e data | — |
| `/admin/trafego/meta-ads` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/admin/meta` | `resources social` | Identificador, rótulo, estado e data | — |
| `/admin/trafego/google-ads` | `resources traffic` | Identificador, rótulo, estado e data | — |
| `/admin/trafego` | `resources traffic` | Identificador, rótulo, estado e data | — |
| `/admin/clientes` | `clients` | Empresas, titular, situação e plano | Adicionar créditos de IA |
| `/admin/leads` | `resources leads` | Identificador, rótulo, estado e data | — |
| `/admin/automacoes` | `resources automations` | Identificador, rótulo, estado e data | — |
| `/admin/planos` | `resources plans` | Identificador, rótulo, estado e data | — |
| `/admin/contratos` | `resources contracts` | Identificador, rótulo, estado e data | — |
| `/admin/reunioes` | `resources meetings` | Identificador, rótulo, estado e data | — |
| `/admin/campanhas-comerciais` | `resources campaigns` | Identificador, rótulo, estado e data | — |
| `/admin/produtos-connectyhub` | `resources products` | Identificador, rótulo, estado e data | — |
| `/admin/compliance-produtos` | `compliance` | Regras de produtos existentes | Ativação, ação e mensagem |
| `/admin/clientes/whatsapp` | `resources whatsapp` | Identificador, rótulo, estado e data | — |
| `/admin/clientes/integracoes` | `resources integrations` | Identificador, rótulo, estado e data | — |
| `/admin/max` | `operations` | Propostas e recibos do dispositivo | — |
| `/admin/desenvolvedores` | `resources api_clients` | Identificador, rótulo, estado e data | — |
| `/admin/documentacao` | `project docs/` | Pesquisa em documentação local versionada | — |
| `/admin/api-oficial` | `resources official` | Identificador, rótulo, estado e data | — |
| `/admin/api-whatsapp` | `resources api_clients` | Identificador, rótulo, estado e data | — |
| `/admin/api-ia` | `resources ai_projects` | Identificador, rótulo, estado e data | — |
| `/admin/voz` | `resources voice_projects` | Identificador, rótulo, estado e data | — |
| `/admin/infrastructure` | `resources instances` | Identificador, rótulo, estado e data | — |
| `/admin/maintenance` | `resources deployments` | Identificador, rótulo, estado e data | — |
| `/admin/auditoria` | `logs` | Falhas de agentes, eventos de integração e auditoria recente | — |
| `/admin/seguranca` | `logs` | Falhas de agentes, eventos de integração e auditoria recente | — |
| `/admin/financeiro` | `finance` | Pagamentos aprovados, assinaturas, contagem de pedidos e uso mensal | Adicionar créditos de IA |
| `/admin/configuracoes` | `resources billing_settings` | Identificador, rótulo, estado e data | — |
| `/admin/redes-sociais/whatsapp` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/admin/meta/atendimento` | `resources private_channels` | Identificador, rótulo, estado e data | — |

## Painel do cliente

| Caminho | Fonte | Alcance | Alteração com confirmação |
| --- | --- | --- | --- |
| `/dashboard` | `overview` | Conversas, falhas, execuções e pagamentos de hoje | — |
| `/dashboard/meus-videos` | `resources videos` | Identificador, rótulo, estado e data | — |
| `/dashboard/google` | `resources google` | Identificador, rótulo, estado e data | — |
| `/dashboard/trafego/google-ads` | `resources traffic` | Identificador, rótulo, estado e data | — |
| `/dashboard/analytics` | `resources visitors` | Identificador, rótulo, estado e data | — |
| `/dashboard/seo` | `resources google` | Identificador, rótulo, estado e data | — |
| `/dashboard/meus-produtos` | `resources orders` | Identificador, rótulo, estado e data | — |
| `/dashboard/empresa` | `clients` | Empresas, titular, situação e plano | — |
| `/dashboard/whatsapp` | `resources whatsapp` | Identificador, rótulo, estado e data | Prompt do agente |
| `/dashboard/whatsapp-business` | `resources official` | Identificador, rótulo, estado e data | — |
| `/dashboard/atendimento` | `resources attendance` | Identificador, rótulo, estado e data | Prompt do agente |
| `/dashboard/agenda` | `resources bookings` | Identificador, rótulo, estado e data | — |
| `/dashboard/redes-sociais/publicacoes` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/dashboard/redes-sociais/calendario` | `resources calendar` | Identificador, rótulo, estado e data | — |
| `/dashboard/redes-sociais/whatsapp` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/dashboard/redes-sociais/biblioteca` | `resources social_library` | Identificador, rótulo, estado e data | — |
| `/dashboard/redes-sociais/contas` | `resources social` | Identificador, rótulo, estado e data | — |
| `/dashboard/meta` | `resources social` | Identificador, rótulo, estado e data | — |
| `/dashboard/trafego/meta-ads` | `marketing` | Entregas sociais, conteúdo, WhatsApp e campanhas | — |
| `/dashboard/chat-meta` | `resources traffic_drafts` | Identificador, rótulo, estado e data | — |
| `/dashboard/meta/analise` | `resources traffic` | Identificador, rótulo, estado e data | — |
| `/dashboard/atendimento/visitantes` | `resources visitors` | Identificador, rótulo, estado e data | — |
| `/dashboard/meta/atendimento` | `resources private_channels` | Identificador, rótulo, estado e data | — |
| `/dashboard/links` | `resources links` | Identificador, rótulo, estado e data | — |
| `/dashboard/loja` | `resources orders` | Identificador, rótulo, estado e data | — |
| `/dashboard/campanhas-comerciais` | `resources campaigns` | Identificador, rótulo, estado e data | — |
| `/dashboard/automacoes` | `resources followups` | Identificador, rótulo, estado e data | — |
| `/dashboard/produtos` | `resources catalog` | Identificador, rótulo, estado e data | — |
| `/dashboard/integracoes` | `resources integrations` | Identificador, rótulo, estado e data | — |
| `/dashboard/infraestrutura` | `resources instances` | Identificador, rótulo, estado e data | — |
| `/dashboard/consultas` | `resources intelligence` | Identificador, rótulo, estado e data | — |
| `/dashboard/voz` | `resources voices` | Identificador, rótulo, estado e data | — |
| `/dashboard/creditos` | `balance` | IA da pagadora e Consultas da empresa | Adicionar créditos de IA à pagadora |
| `/dashboard/planos` | `resources subscriptions` | Identificador, rótulo, estado e data | — |
| `/dashboard/minha-conta` | `clients` | Empresas, titular, situação e plano | — |

Outras consultas de recursos disponíveis em `resources` incluem `invoices`, `payments`, `credit_movements`, `usage`, `webhooks`, `messages`, `history`, `mcp`, `voice_usage`, `billing_cycles`, `whatsapp_threads`. O filtro de empresa deve ser fornecido em todas as consultas sobre uma organização específica. Os resultados de serviços externos e dos recursos dependem da conexão da conta, dos registros e do funcionamento do fornecedor.

As próximas ampliações devem reutilizar a mesma autorização e regra de negócio das telas correspondentes, testar os efeitos de cada alteração e persistir comprovante antes de anunciar sucesso. Ações de custo, envio, publicação ou acesso a credenciais não devem ser inferidas de uma consulta.
