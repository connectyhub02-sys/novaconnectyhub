# Retomada automática de campanhas oficiais — 09/12/2026

## Comportamento

Após a confirmação inicial, uma campanha que recebe limite temporário 80008 ou espera de atualização de modelos, antes de qualquer reserva de mensagem, aguarda e retoma pelo servidor. O painel exibe motivo, contagem regressiva local e ação **Pausar retomada**. Fechar a janela não interfere. Ao zerar, aguarda o ciclo da fila (cron a cada minuto); não simula sucesso nem entregas.

O prazo é o maior entre a indicação da Meta e a espera progressiva: limite de consultas começa em cinco minutos, dobra nas reincidências e chega a uma hora; espera de atualização começa em um minuto. A indicação da Meta pode exigir prazo maior. Um envio aceito zera a sequência. Não há limite artificial de tentativas para essas duas causas comprovadamente anteriores ao envio. Falta de saldo, desconexão, modelo alterado/reprovado, resultado incerto e outros erros continuam exigindo intervenção. Opt-outs e reservas existentes seguem as regras anteriores.

Migration 0271 acrescenta flag explícita e contador. RPC exclusiva do servidor retoma somente campanhas pausadas elegíveis, no horário, com pendentes e sem destinatário em processamento. Não modifica destinatários ou chaves; registra auditoria. Worker executa a RPC antes de reservar a fila. Pausa manual desarma a retomada inclusive se o scheduler tiver acabado de trocar paused por running. Cancelamento também desarma. Uma mensagem já em processamento pode terminar.

## Validação

22 testes selecionados passaram: SQL real em PGlite, elegibilidade, prazos, idempotência, papéis, interrupção manual, backoff e preservação de reservas. Interface com 46 verificações: contagem local, estado ao zerar, servidor independente do painel, pausa da retomada, foco e desktop/320 px. TypeScript e ESLint passaram. Capturas `output/preview-meta-studio/campaign-auto-*.png` revisadas. Publicação e ativação da retomada da campanha existente serão registradas após conferência.
