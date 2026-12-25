# Cobertura do Max interno por menu

Esta relação responde o que o Max pode consultar de imediato e quais alterações têm comandos próprios. Segue a navegação da ConnectyHub em 16/12/2026.

## Como interpretar

- A leitura relacionada usa dados da plataforma ou do projeto local. Um resumo de recursos pode conter apenas identificadores e estados.
- As alterações exigem ordem e confirmação do titular. Bloquear suspende recursos pagos e mantém o acesso ao painel.
- A coluna “Sessão” indica que o Max pode tentar inspecionar botões e campos da página após login no perfil integrado. O teste local verificou a construção do comando e a exigência de empresa. A sessão real precisa ser homologada página por página.
- “Sem comando dedicado” significa que não há alteração específica cadastrada para este menu. Um clique no perfil integrado não comprova gravação. Verifique o estado final antes de concluir ou repetir.
- [Inventário de código](../src/lib/panel-map/inventory.json) registra as páginas, rotas de API e operações HTTP. Inclui páginas desativadas, redirecionamentos e caminhos dinâmicos. As referências entre páginas e APIs vêm de análise estática e podem ser parciais.

## Painel administrativo · 48 entradas

| Caminho | Leitura relacionada | Alteração com comando próprio | Sessão |
| --- | --- | --- | --- |
| `/admin` | `dashboard` | Sem comando dedicado | A validar |
| `/admin/producao-videos` | `resources / videos` | Sem comando dedicado | A validar |
| `/admin/google` | `resources / google` | Sem comando dedicado | A validar |
| `/admin/conexoes` | `resources / integrations` | Sem comando dedicado | A validar |
| `/admin/analytics` | `analytics` | Sem comando dedicado | A validar |
| `/admin/seo` | `seo` | Sem comando dedicado | A validar |
| `/admin/agentes` | `agents` | Consultar agentes e alterar prompt. | A validar |
| `/admin/whatsapp/atendimento/visitantes` | `resources / visitors` | Sem comando dedicado | A validar |
| `/admin/whatsapp/atendimento` | `resources / attendance` | Ligar ou desligar atendimento de um agente específico. Editar prompt. | A validar |
| `/admin/inteligencia` | `resources / intelligence` | Sem comando dedicado | A validar |
| `/admin/conteudo` | `marketing` | Sem comando dedicado | A validar |
| `/admin/setores` | `resources / sectors` | Sem comando dedicado | A validar |
| `/admin/ceo` | `overview` | Sem comando dedicado | A validar |
| `/admin/aprovacoes` | `resources / approvals` | Sem comando dedicado | A validar |
| `/admin/redes-sociais/publicacoes` | `marketing` | Sem comando dedicado | A validar |
| `/admin/redes-sociais/calendario` | `resources / calendar` | Sem comando dedicado | A validar |
| `/admin/redes-sociais/biblioteca` | `resources / social_library` | Sem comando dedicado | A validar |
| `/admin/redes-sociais/contas` | `resources / social` | Sem comando dedicado | A validar |
| `/admin/trafego/meta-ads` | `marketing` | Sem comando dedicado | A validar |
| `/admin/meta` | `resources / social` | Sem comando dedicado | A validar |
| `/admin/trafego/google-ads` | `resources / traffic` | Sem comando dedicado | A validar |
| `/admin/trafego` | `resources / traffic` | Sem comando dedicado | A validar |
| `/admin/clientes` | `clients` | Suspender ou reativar recursos pagos. Adicionar créditos de IA na carteira pagadora. | A validar |
| `/admin/leads` | `resources / leads` | Sem comando dedicado | A validar |
| `/admin/automacoes` | `resources / automations` | Sem comando dedicado | A validar |
| `/admin/planos` | `resources / plans` | Sem comando dedicado | A validar |
| `/admin/contratos` | `resources / contracts` | Sem comando dedicado | A validar |
| `/admin/reunioes` | `resources / meetings` | Sem comando dedicado | A validar |
| `/admin/campanhas-comerciais` | `resources / campaigns` | Sem comando dedicado | A validar |
| `/admin/produtos-connectyhub` | `resources / products` | Sem comando dedicado | A validar |
| `/admin/compliance-produtos` | `compliance` | Editar regra de compliance. | A validar |
| `/admin/clientes/whatsapp` | `resources / whatsapp` | Sem comando dedicado | A validar |
| `/admin/clientes/integracoes` | `resources / integrations` | Sem comando dedicado | A validar |
| `/admin/max` | `operations` | Sem comando dedicado | A validar |
| `/admin/desenvolvedores` | `resources / api_clients` | Sem comando dedicado | A validar |
| `/admin/documentacao` | `project / docs/` | Sem comando dedicado | A validar |
| `/admin/api-oficial` | `resources / official` | Sem comando dedicado | A validar |
| `/admin/api-whatsapp` | `resources / api_clients` | Sem comando dedicado | A validar |
| `/admin/api-ia` | `resources / ai_projects` | Sem comando dedicado | A validar |
| `/admin/voz` | `resources / voice_projects` | Sem comando dedicado | A validar |
| `/admin/infrastructure` | `resources / instances` | Sem comando dedicado | A validar |
| `/admin/maintenance` | `resources / deployments` | Sem comando dedicado | A validar |
| `/admin/auditoria` | `logs` | Sem comando dedicado | A validar |
| `/admin/seguranca` | `logs` | Sem comando dedicado | A validar |
| `/admin/financeiro` | `finance` | Consultar e ajustar preços de IA, tarifas unitárias e custos mensais. | A validar |
| `/admin/configuracoes` | `resources / billing_settings` | Sem comando dedicado | A validar |
| `/admin/redes-sociais/whatsapp` | `marketing` | Sem comando dedicado | A validar |
| `/admin/meta/atendimento` | `resources / private_channels` | Sem comando dedicado | A validar |

## Painel do cliente · 35 entradas

| Caminho | Leitura relacionada | Alteração com comando próprio | Sessão |
| --- | --- | --- | --- |
| `/dashboard` | `overview` | Sem comando dedicado | A validar |
| `/dashboard/meus-videos` | `resources / videos` | Sem comando dedicado | A validar |
| `/dashboard/google` | `resources / google` | Sem comando dedicado | A validar |
| `/dashboard/trafego/google-ads` | `resources / traffic` | Sem comando dedicado | A validar |
| `/dashboard/analytics` | `resources / visitors` | Sem comando dedicado | A validar |
| `/dashboard/seo` | `resources / google` | Sem comando dedicado | A validar |
| `/dashboard/meus-produtos` | `resources / orders` | Sem comando dedicado | A validar |
| `/dashboard/empresa` | `clients` | Sem comando dedicado | A validar |
| `/dashboard/whatsapp` | `resources / whatsapp` | Ligar ou desligar atendimento de um agente específico. Editar prompt. | A validar |
| `/dashboard/whatsapp-business` | `resources / official` | Sem comando dedicado | A validar |
| `/dashboard/atendimento` | `resources / attendance` | Sem comando dedicado | A validar |
| `/dashboard/agenda` | `resources / bookings` | Com sessão, ligar ou desligar agenda. | A validar |
| `/dashboard/redes-sociais/publicacoes` | `marketing` | Sem comando dedicado | A validar |
| `/dashboard/redes-sociais/calendario` | `resources / calendar` | Sem comando dedicado | A validar |
| `/dashboard/redes-sociais/whatsapp` | `marketing` | Sem comando dedicado | A validar |
| `/dashboard/redes-sociais/biblioteca` | `resources / social_library` | Sem comando dedicado | A validar |
| `/dashboard/redes-sociais/contas` | `resources / social` | Sem comando dedicado | A validar |
| `/dashboard/meta` | `resources / social` | Sem comando dedicado | A validar |
| `/dashboard/trafego/meta-ads` | `marketing` | Sem comando dedicado | A validar |
| `/dashboard/chat-meta` | `resources / traffic_drafts` | Sem comando dedicado | A validar |
| `/dashboard/meta/analise` | `resources / traffic` | Sem comando dedicado | A validar |
| `/dashboard/atendimento/visitantes` | `resources / visitors` | Sem comando dedicado | A validar |
| `/dashboard/meta/atendimento` | `resources / private_channels` | Sem comando dedicado | A validar |
| `/dashboard/links` | `resources / links` | Sem comando dedicado | A validar |
| `/dashboard/loja` | `resources / orders` | Sem comando dedicado | A validar |
| `/dashboard/campanhas-comerciais` | `resources / campaigns` | Sem comando dedicado | A validar |
| `/dashboard/automacoes` | `resources / followups` | Com sessão, configurar janela de contato. | A validar |
| `/dashboard/produtos` | `resources / catalog` | Sem comando dedicado | A validar |
| `/dashboard/integracoes` | `resources / integrations` | Sem comando dedicado | A validar |
| `/dashboard/infraestrutura` | `resources / instances` | Sem comando dedicado | A validar |
| `/dashboard/consultas` | `resources / intelligence` | Sem comando dedicado | A validar |
| `/dashboard/voz` | `resources / voices` | Sem comando dedicado | A validar |
| `/dashboard/creditos` | `balance` | Concessão de créditos de IA pelo administrador na conta pagadora. | A validar |
| `/dashboard/planos` | `resources / subscriptions` | Sem comando dedicado | A validar |
| `/dashboard/minha-conta` | `clients` | Sem comando dedicado | A validar |

## Limites práticos

Em formulários simples o Max verifica a empresa, os controles e os valores aprovados antes de executar. Uma página que recarrega, uma ação que abre outra janela ou uma sequência de diálogos pode exigir intervenção. Operações de autenticação, segredos, upload, arquivos, pagamentos com dados sensíveis e desafios de terceiros não têm cobertura geral. O Max não pode afirmar que concluiu uma ação só por encontrar o menu.

O inventário é refeito a cada build (`prebuild`) e o Max baixa a versão publicada pela operação `panel_map`. A cópia em `src-tauri/src/connectyhub-inventory.json` só vale para a primeira abertura e para o computador sem internet. Atualize esta tabela e o mapa de menus ao alterar a navegação.

## O Max usa as ações do painel (25/12/2026)

A porta assinada ganhou `panel_actions`, `panel_open`, `panel_change`, `panel_confirm`, `panel_cancel` e `panel_receipts` (`src/lib/max-panel/gateway.ts`). Ela executa a mesma rota que a tela usa, dentro do servidor, com a identidade do administrador dono do aparelho (`src/lib/supabase/acting-admin.ts`). Nenhum cabeçalho ou cookie abre essa identidade. Só aparelho com acesso total usa.

- Níveis em `policy.ts`: leitura, livre, pede confirmação e só na tela. O que não está classificado pede confirmação.
- Quem pede confirmação espera 5 minutos em `max_panel_changes` e executa uma única vez. No Max, a confirmação é pela intenção: o programa confere que a pessoa falou depois da pergunta.
- Respostas chegam sem chaves e encolhidas; `pick` abre uma parte por inteiro. Limite de 120 mudanças por hora.
- Escopo: sede e unidades da ConnectyHub. Clientes continuam nas operações próprias (créditos, bloqueio, atendimento).
- Não alcança: envio de arquivos (exceto texto para o conhecimento), respostas que são arquivos e rotas com identificação própria.
