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

Publicação, smoke e observação autenticada em andamento. Não há chamada paga ao fornecedor para teste nem comprovação de consumo dos 407 resultados ausentes. As evidências privadas ficam no checkout isolado `ConnectyHub-credit-recovery/.private` e no backup remoto citado no estado operacional.
