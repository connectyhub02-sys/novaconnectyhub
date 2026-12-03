# Histórico WhatsApp e ativação explícita — 03/12/2026

## Incidente confirmado

Após conectar o atendimento QR do Ivan, o provedor enviou lotes `event=messages` com `batchHistoryStatus=loading`. A ingestão confundiu histórico com mensagem nova. Uma entrada de 07/10 acionou resposta em 03/12. Houve 23 registros de saída da IA em 11 conversas entre 16h01 e 16h02min57s BRT. O usuário desligou o agente às 16h02min25s; execuções previamente iniciadas ainda enviaram respostas. Recebimentos por WhatsApp oficial eram espelhamento, não um segundo motor de IA.

## Contenção autorizada

Execução pendente do Ivan cancelada condicionalmente enquanto ainda estava `queued`; backup privado prévio em `/var/backups/connectyhub/manual/ivan-history-20261203/`. Agente e instância mantêm `agentEnabled=false`. Nenhuma mensagem enviada por esta intervenção, nenhum histórico excluído e nenhum crédito estornado. O custo do incidente aparece nos registros, mas conciliação financeira não fez parte desta correção.

## Correção

- Lotes de histórico, inclusive identificados como `messages` ou chamadas, ficam sem efeitos de atendimento. Mensagens antigas permanecem no arquivo e não geram IA, opt-in, notificações, convites de enquete ou retomada por handoff. Opt-out explícito continua sendo respeitado, sem reinscrever contatos a partir de mensagens antigas.
- Mensagens sem horário válido, anteriores à criação da instância ou recebidas com mais de 15 minutos de atraso não iniciam respostas. O envio de execuções antigas também é barrado. Exceção preservada: execução adiada explicitamente para a janela de IA só pode usar mensagem que era nova quando chegou; marcador de histórico nunca recebe essa exceção. Catch-up não inicia respostas ao histórico.
- Antes de gerar ou enviar, recarregar agente, instância e execução; desativação, desconexão e cancelamento barram o próximo envio. Requisição já aceita pelo provedor não pode ser desfeita por esta verificação.
- Criação de agentes cliente/interno e cópia de agente ativo salva desligado; demais preferências são preservadas. Fluxos auxiliares Meta começam pausados. Mensagem de criação explica configurar e ativar em Comportamento.

## Verificação e publicação

309 testes direcionados em 15 arquivos passaram, incluindo histórico, fila, transporte simulado, persistência de configuração e criação/cópia. ESLint e TypeScript local aprovados. Um teste textual adicional de interface já falha na base `33624544`: procura a antiga aba `channels` após `behavior`, que não existe mais. Não é falha do atendimento; comprovado contra a fonte da base. Build Docker e smoke finais pendentes. Publicação ainda pendente nesta versão do registro. Não reativar o Ivan como parte do deploy. A verificação não envia mensagens a contatos reais nem homologa atendimento externo.
