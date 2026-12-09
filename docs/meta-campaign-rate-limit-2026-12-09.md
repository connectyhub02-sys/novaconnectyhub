# Pausa por consultas Meta e retomada segura — 09/12/2026

## Diagnóstico e correção

A campanha parou com código Meta 80008 durante a consulta de modelos, antes da reserva de uma mensagem. O envio consultava a biblioteca novamente para cada destinatário. A atualização visual dos contadores consulta somente o banco local.

Migration 0270 cria cache privado compartilhado por organização, WABA e credencial, válido por dois minutos. Uma concessão exclusiva coordena atualizações concorrentes; alterações de modelo e webhooks invalidam a aprovação armazenada. Dados vencidos não autorizam envio. O intervalo de espera usa Retry-After e estimated_time_to_regain_access; na ausência deles, cinco minutos. O painel continua atualizando contadores locais sem multiplicar consultas à Meta.

Pausas registram código, motivo, horário e próxima tentativa. O motivo aparece no cartão, acompanhamento e revisão; confirmação fica bloqueada durante o intervalo informado. A liberação efetiva continua dependendo da Meta. Falha temporária antes de qualquer reserva mantém o destinatário pendente. Aceitos, falhas individuais e resultados incertos preservam as reservas e as chaves de idempotência.

## Recuperação autorizada

A operação de manutenção da migration é exclusiva do servidor e exige campanha pausada, sem destinatário em processamento. Só recupera registros não enviados com erro exato 80008, sem message_id e sem mensagem correspondente à chave. Preserva a chave, registra auditoria e não inicia a campanha. Não recupera falhas individuais 131049, opt-outs nem entregas incertas. Execução em produção e publicação serão registradas após verificação.

## Verificação

Testes SQL com PGlite e harness de servidor verificam 250 destinatários compartilhando uma consulta, concorrência, separação de contas e credenciais, expiração, invalidação durante atualização, cooldown e recuperação idempotente restrita. Testes do worker preservam reservas existentes. A interface tem 39 verificações, incluindo motivo da pausa e bloqueio durante espera em desktop e 320 px. TypeScript e ESLint passaram. Não foram enviadas mensagens reais de teste.
