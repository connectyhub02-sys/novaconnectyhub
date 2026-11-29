# Status do WhatsApp oficial nos cartões de Conexões — 29/11/2026

## Causa confirmada

`SocialAccountsConsole` (admin e contas sociais) e `ClientIntegrationsConsole` (cliente) exibiam literalmente “Conexão independente”, sem consultar os números oficiais. Isso não indicava falha no OAuth ou desconexão. Consulta somente leitura ao servidor confirmou o número interno terminado em 8233: status connected, coexistence true e webhook_subscribed true. Buffalo Mass não possui número na tabela de conexões oficiais; não se deve confundir seu WhatsApp por QR com Cloud API.

## Correção

O resumo consulta `meta_whatsapp_connections`, restrito aos IDs de empresas já autorizados. Não lê tokens nem conteúdo de mensagens. Admin usa a organização interna; cliente recebe um resumo por empresa e a troca do seletor troca também o cartão. Os dois componentes usam a mesma classificação:

- Conectada · Coexistência ou Conectada · Cloud API, com nome/número.
- Vários números: quantidade de conexões ativas e distribuição por modo, sem contar histórico desconectado.
- Configuração pendente em amarelo quando falta assinatura de webhook, preservando a informação de conexão.
- Não conectada somente após consulta bem-sucedida sem número ativo.
- Consulta indisponível em falha de leitura, sem afirmar desconexão.

O cartão representa o estado registrado da conexão. Não implica financiamento, saldo, aprovação de modelo nem sucesso de entrega de mensagem. Nenhuma reconexão, envio, campanha, alteração de permissões ou migration foi necessária.

## Validação

27 testes direcionados aprovados (resumos, escopo entre empresas, coexistência, acesso social e integrações); TypeScript, ESLint direcionado e diff-check aprovados. Commit de implementação `10093d09`, entregue na versão conjunta `a9ad04ce`, ativa no slot a desde 09h32 BRT. Build VPS/139 páginas e smoke da candidata/público aprovados.

Conferência autenticada em produção: `/admin/conexoes` mostra **Conectada · Coexistência**, nome e número terminado em 8233. No cliente Buffalo Mass/Luna via acesso administrativo assistido, `/dashboard/integracoes` mostra **Não conectada**, coerente com a ausência de número oficial nessa organização. O WhatsApp por QR não foi contado como API oficial. Acesso assistido encerrado e URL admin/clientes reconfirmada. Coexistência/Cloud API, falha de consulta e múltiplos números possuem testes de classificação; não foi criada uma conexão Cloud API real só para testar esse estado.

Evidência visual local: `output/interface-upload-20261129/admin-whatsapp.jpg`. Nenhuma mensagem de WhatsApp foi enviada nesta validação. [Registro da entrega conjunta e dos uploads reais](upload-interface-2026-11-29.md).
