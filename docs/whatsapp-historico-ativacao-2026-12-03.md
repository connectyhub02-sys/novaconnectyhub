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

Release **33274835f3e1d81b58da0578c4489621244c4641** publicada em **a/3130** às **16h52 BRT** de 03/12/2026. Health HTTPS confirmou o SHA. Fallback **bbb4f6435d0f5c63b44b224c550399b02b8108ee** saudável em **b/3131**, preservado. Fonte: branch `codex/whatsapp-history-safety-20261203`, checkout `C:/Users/conne/Documents/ConnectyHub-whatsapp-history`, publicada no GitHub. `master` remoto diverge da linhagem da produção; não foi sobrescrito nem incluído nesta correção isolada.

**309 testes em 15 arquivos passaram**, cobrindo histórico, fila, transporte simulado, desativação/cancelamento antes do próximo envio, horários configurados, opt-out, persistência de preferências, criação/cópia e criação/recuperação da instância. ESLint aprovado. Build Docker, TypeScript e geração das 142 páginas passaram. Candidata e HTTPS público: health/home/login 200; dashboard/chat-meta 307 sem sessão; APIs WhatsApp/oficial 401 sem sessão; GET Inngest assinado autenticado, 66 funções, sem disparar eventos.

Um teste textual adicional de interface já falha na base `33624544`: procura a antiga aba `channels` após `behavior`, que não existe mais. Comprovado contra a fonte da base; não é falha introduzida no atendimento. Não foi alterado nesta correção.

Banco às **16h52min35s BRT**: agente e instância do Ivan com `agentEnabled=false`; execução solicitada em `cancelled` desde 16h07min46s; **zero execuções queued/running** na organização. Mantidos 23 registros de saída da IA; último em **16h02min57s**, sem nova saída até a conferência. Backup anterior ao cancelamento em `/var/backups/connectyhub/manual/ivan-history-20261203/`, privado, sem segredos no Git.

**Limites:** Ivan permanece desligado por pedido do titular. Nenhuma mensagem real, geração paga, campanha, cobrança ou reconexão foi executada para testar esta publicação. O próximo atendimento real depende de ativação explícita após terminar a configuração. Consumo indicado nos metadados do incidente não foi conciliado nem estornado nesta intervenção. Nenhuma migration. Em eventual rollback, manter o Ivan desligado e a execução cancelada; a versão anterior não contém as novas proteções.
