# Fila de campanhas por conta comercial

## Comportamento

Uma campanha por BUSINESS da Meta envia por vez, mesmo com vários números ou organizações conectados à mesma conta. A identidade é resolvida no servidor pelas conexões; sem identificação, o envio não é liberado. A campanha já iniciada conserva prioridade durante a espera por capacidade. Pausa manual conserva a vez até retomar ou cancelar; mensagem já em processamento pode terminar, e a próxima espera sua conclusão.

Nova campanha consulta fila e capacidade. Se o envio imediato estiver indisponível, abre diálogo com motivo, campanha anterior quando pertencente à organização, contatos pendentes, disponibilidade estimada e próxima redução estimada. Permite preparar rascunho ou programar na fila. Rascunho não entra na fila; a revisão continua exigindo confirmação explícita de destinatários, modelo, horário e cobrança. Uma programação define o horário mínimo de início e aguarda campanha anterior/capacidade. Campanhas futuras ainda não iniciadas não bloqueiam envios atuais. A listagem inclui filtro Na fila.

## Implementação

Migration 0278 adiciona identificação da conta e timestamps de entrada/início. RPCs privadas serializam confirmação e reserva de lote, escolhem a campanha prioritária e conferem a vez novamente antes de cada envio. Chaves de envio por destinatário permanecem estáveis. O servidor verifica a condição atual mesmo quando a interface está desatualizada. A prévia esconde nome/id de campanha de outra organização.

O worker existente resolve as contas, aguarda capacidade e processa somente a cabeça de cada fila. Limites, pausas, retomada por capacidade, recibos e recuperação revisada da etapa anterior são preservados. Falhas anteriores não são reenviadas por esta mudança.

## Validação anterior à publicação

- 24 testes de SQL real em PGlite e worker: ordem, pausa, retomada, campanha futura, cancelamento com envio em andamento, contas independentes, isolamento entre organizações e bloqueio antes de cada envio.
- TypeScript sem erros. Conferência de interface isolada: conta bloqueada/ocupada/indisponível/livre, rascunho sem iniciar, confirmação explícita e modal em celular.
- Ensaio transacional no PostgreSQL de produção, revertido: estados e chaves de 3 campanhas e 501 destinatários preservados; RPC não executável por authenticated. Backup público anterior em `/opt/connectyhub/app/backups/meta-number-health-20261210/schema-before-queue.sql`.

Publicação, aplicação definitiva da migration e conferência autenticada ainda pendentes neste registro. Nenhum envio real, reenvio, nova campanha ou cobrança foi usado para testar. A retomada real após liberação da Meta não foi observada nesta etapa.
