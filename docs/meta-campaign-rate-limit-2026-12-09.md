# Pausa por consultas Meta e retomada segura — 09/12/2026

## Diagnóstico e correção

A campanha parou com código Meta 80008 durante a consulta de modelos, antes da reserva de uma mensagem. O envio consultava a biblioteca novamente para cada destinatário. A atualização visual dos contadores consulta somente o banco local.

Migration 0270 cria cache privado compartilhado por organização, WABA e credencial, válido por dois minutos. Uma concessão exclusiva coordena atualizações concorrentes; alterações de modelo e webhooks invalidam a aprovação armazenada. Dados vencidos não autorizam envio. O intervalo de espera usa Retry-After e estimated_time_to_regain_access; na ausência deles, cinco minutos. O painel continua atualizando contadores locais sem multiplicar consultas à Meta.

Pausas registram código, motivo, horário e próxima tentativa. O motivo aparece no cartão, acompanhamento e revisão; confirmação fica bloqueada durante o intervalo informado. A liberação efetiva continua dependendo da Meta. Falha temporária antes de qualquer reserva mantém o destinatário pendente. Aceitos, falhas individuais e resultados incertos preservam as reservas e as chaves de idempotência.

## Recuperação autorizada

A operação de manutenção da migration é exclusiva do servidor e exige campanha pausada, sem destinatário em processamento. Só recupera registros não enviados com erro exato 80008, sem message_id e sem mensagem correspondente à chave. Preserva a chave, registra auditoria e não inicia a campanha. Não recupera falhas individuais 131049, opt-outs nem entregas incertas.

Executada uma vez em produção, com transação e verificações: 96 pendentes passaram a 97; 153 registros com tentativa anterior permaneceram protegidos. Hashes dos outros 249 registros e de todas as chaves permaneceram iguais. Um registro de auditoria foi criado. Campanha permaneceu pausada, sem destinatários em processamento. As cinco falhas individuais não foram recolocadas na fila. Backup privado anterior: `/opt/connectyhub/app/backups/meta-cache-20261209T2220Z`.

## Verificação

Testes SQL com PGlite e harness de servidor verificam 250 destinatários compartilhando uma consulta, concorrência, separação de contas e credenciais, expiração, invalidação durante atualização, cooldown e recuperação idempotente restrita. Testes do worker preservam reservas existentes. A interface tem 39 verificações, incluindo motivo da pausa e bloqueio durante espera em desktop e 320 px. TypeScript e ESLint passaram. Não foram enviadas mensagens reais de teste.

## Publicação e limite atual

Release `2af3fb0fccb68441f4a0edbb1c47230c4c03af85` ativa em **b/3131**, fallback `ac2a7cdc1fe7699e1be6124e45bf549bae0b1066` em a/3130. Build Docker/Next com 162 páginas aprovado. Migration 0270 ensaiada com rollback, aplicada e registrada. Cache e recuperação negados a anon/authenticated. Smokes candidata/público passaram: biblioteca, rotas protegidas, listas, interações, vinte assets e Inngest assinado com 71 funções. Bundle público `1537-7285553b6ebdbd66.js` contém o motivo da pausa.

CUA autenticado confirmou motivo no cartão e revisão, 97 aguardando retomada, confirmação desmarcada e botão desabilitado. A consulta real ainda recebeu limite da Meta; o cache gravou espera até **09/12/2026 22:47:50 UTC / 19:47:50 Brasília**. Esse horário foi associado à campanha pausada e conferido no modal; é a próxima tentativa estimada, não garantia de desbloqueio. Abertura da revisão deixou a campanha pausada, sem qualquer disparo de teste. Entregas e leituras anteriores continuam chegando por webhook. Próximo passo: titular confirmar a retomada após a espera; homologação dos envios restantes depende dessa ação e da liberação da Meta.
