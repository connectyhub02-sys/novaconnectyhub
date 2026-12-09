# Retomada automática de campanhas oficiais — 09/12/2026

## Comportamento

Após a confirmação inicial, uma campanha que recebe limite temporário 80008 ou espera de atualização de modelos, antes de qualquer reserva de mensagem, aguarda e retoma pelo servidor. O painel exibe motivo, contagem regressiva local e ação **Pausar retomada**. Fechar a janela não interfere. Ao zerar, aguarda o ciclo da fila (cron a cada minuto); não simula sucesso nem entregas.

O prazo é o maior entre a indicação da Meta e a espera progressiva: limite de consultas começa em cinco minutos, dobra nas reincidências e chega a uma hora; espera de atualização começa em um minuto. A indicação da Meta pode exigir prazo maior. Um envio aceito zera a sequência. Não há limite artificial de tentativas para essas duas causas comprovadamente anteriores ao envio. Falta de saldo, desconexão, modelo alterado/reprovado, resultado incerto e outros erros continuam exigindo intervenção. Opt-outs e reservas existentes seguem as regras anteriores.

Migration 0271 acrescenta flag explícita e contador. RPC exclusiva do servidor retoma somente campanhas pausadas elegíveis, no horário, com pendentes e sem destinatário em processamento. Não modifica destinatários ou chaves; registra auditoria. Worker executa a RPC antes de reservar a fila. Pausa manual desarma a retomada inclusive se o scheduler tiver acabado de trocar paused por running. Cancelamento também desarma. Uma mensagem já em processamento pode terminar.

## Validação

22 testes selecionados passaram: SQL real em PGlite, elegibilidade, prazos, idempotência, papéis, interrupção manual, backoff e preservação de reservas. Interface com 46 verificações: contagem local, estado ao zerar, servidor independente do painel, pausa da retomada, foco e desktop/320 px. TypeScript e ESLint passaram. Capturas `output/preview-meta-studio/campaign-auto-*.png` revisadas.

## Publicação e primeiro ciclo real

Release `42562a0ece5dfa741b4bda7589a2a9ca90ffe247` publicada em a/3130; fallback `2af3fb0fccb68441f4a0edbb1c47230c4c03af85` em b/3131. Migration 0271 ensaiada em transação, aplicada e registrada. Backup privado `/opt/connectyhub/app/backups/meta-auto-resume-20261209T2234Z`. Build/162 páginas e smokes candidata/público passaram: biblioteca, interações, listas, autenticação, vinte assets e Inngest assinado/71 funções. Bundle público novo conferido. CUA autenticado confirmou aviso, contagem e ação de pausa.

Retomada habilitada, conforme pedido, somente para a campanha existente do Ivan `d19bfd7e-5960-468c-84c4-b0a16c1d4130`, com 97 pendentes e 153 registros anteriormente processados. Transação conferiu hash de todos os 250 destinatários antes/depois: nenhum alterado. Auditoria `meta.campaign.auto_resume_enabled` às 19:47:48 Brasília. Não foram reenfileiradas as cinco falhas individuais.

O cron retomou naturalmente às **19:49:01 Brasília de 09/12**, registrado em `meta.campaign.auto_resumed`. A consulta prévia ainda recebeu **80008**; sistema voltou à espera automática, tentativa 2, próximo prazo **19:59:01**. Consulta somente leitura às **19:50:39** confirmou 97 pendentes/153 processados, sem reenvio. Valida o ciclo real de retomada e reagendamento; não comprova liberação do limite nem conclusão das entregas. Não houve chamada manual ao worker para forçar o lote.
