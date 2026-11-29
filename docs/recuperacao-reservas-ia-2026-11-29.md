# Recuperação de reservas de IA — 29/11/2026

## Diagnóstico e autorização

O titular pediu auditoria e liberação das 407 chamadas antigas sem cobrança duplicada, correção do saldo no topo e prevenção para outras contas. A auditoria atual encontrou reservas em uma das 11 carteiras. As 407 chamadas não tinham resultado, resposta persistida, consumo, débito vinculado nem recurso assíncrono. A maioria se concentrava em 10/11. Os erros históricos genéricos não permitem reconstruir o consumo efetivo do fornecedor.

## Recuperação e proteção

Backup privado de esquema e registros, ensaio com rollback e aplicação transacional da migration 0238. Cada operação é revalidada sob bloqueio da carteira e da chamada. Não se soma uma recarga nem se cria um estorno: apenas se retira a reserva. Nenhum débito é criado, e o consumo acumulado e o saldo total são preservados. Registros e chaves de idempotência permanecem. Uma repetição ou liquidação tardia encontra a operação encerrada, impedindo cobrança posterior pela mesma chamada.

Gerações sem evidência por pelo menos 24 horas podem ser encerradas sem cobrança. O consumo do fornecedor permanece desconhecido e eventual custo é assumido pela plataforma, com marcador explícito no evento e na auditoria financeira. Chamadas recentes, resultados recuperáveis, débitos, consumo registrado e recursos assíncronos ficam protegidos. Recuperação por cron próprio de cinco minutos, sem depender do envio de avisos; resultados conhecidos mantêm sua liquidação normal.

## Painéis

O topo usa créditos disponíveis com duas casas decimais e explica total/reservado. Estimativa de respostas usa a mesma base. A conta mantém total e reservas separados, percentual positivo inferior a 1% e explicação do aviso abaixo de 20% da referência. Contratos, planos, avisos autorizados, cartões e recargas automáticas não são reconfigurados.

## Validação e limites

Testes SQL cobrem repetição, liquidação tardia, idempotência, reserva de outras chamadas/contas, evidência financeira, resultado recuperável, chamada recente, recurso assíncrono, invariantes e privilégios. Testes de status conferem carteira responsável e acesso ao contrato. Auditoria financeira mantém custo desconhecido separado de zero comprovado.

Produção `6d67748583aaefbbf2df4aa128127160a0df22cc` no slot b, às 19h09 BRT; release anterior preservada no a. A primeira compilação detectou texto fora de UTF-8 e foi corrigida antes da ativação. Todos os 17 arquivos alterados foram validados em UTF-8. Build final/TypeScript gerou 141 páginas; 34 testes em 7 arquivos e ESLint passaram. Smoke da candidata e do domínio público conferiu 30 rotas, 25 assets e Inngest assinado com 66 funções.

Recuperação aplicada e relida: 407 chamadas encerradas, 123.658,521600 créditos liberados, zero cobrança/estorno e 407 registros de auditoria. Saldo total e consumo acumulado preservados. Disponível no instante da liberação: 123.673,436812 créditos. Reexecução completa não alterou nada. As demais dez carteiras permaneceram sem reservas no instante da conferência; depois a conta afetada retomou chamadas reais, concluídas com consumo normal.

Observação autenticada em produção confirmou disponível igual no topo e no cartão (120.888,62 na amostra de 19h10), com saldo total 120.989,21 e reserva nova 100,59. Não confundir essa amostra com saldo fixo: a integração está consumindo. Aviso de 20% ficou explícito. Verificação visual em desktop, sem cadastro/login artificial de outro cliente. A rotina foi sincronizada no mesmo app Inngest e registrada com cron `*/5 * * * *`; execução natural às 19h15 BRT concluída, com resultado conferido no trace: `stale={released:0,credits:0,review:0}` e `settlement={completed:0,released:0,uncertain:0,pending:0}`. Esse resultado prova execução da rotina sem pendências; a recuperação financeira das 407 foi a transação auditada anterior. Conferência final manteve as 407 encerradas, sem débitos vinculados e sem reservas incertas. Não há chamada paga ao fornecedor para teste nem comprovação de consumo dos 407 resultados ausentes. As evidências privadas ficam no checkout isolado `ConnectyHub-credit-recovery/.private` e no backup remoto citado no estado operacional.


Evidências sanitizadas: [smoke em produção](evidencias/credit-recovery-20261129/production-smoke.json), [primeira execução automática](evidencias/credit-recovery-20261129/scheduler-result.json) e [valores observados na interface](evidencias/credit-recovery-20261129/ui-verification.json).
