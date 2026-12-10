# Capacidade e recuperação de campanhas — 10/12/2026

## Comportamento

Indicador compacto ao lado de Nova campanha: disponibilidade/teto, relógio local e botão de interrogação. Hover no botão ou clique/toque abre diálogo nativo central, com fechamento e foco contido. Adaptação a 320/390 px; relógio não faz chamadas ao servidor.

Fila confirmada: consulta a capacidade agrupada por BUSINESS da Meta antes do envio, compartilhando uma reserva conservadora entre números no lote. O worker existente tem concorrência 1. Limite atingido preserva destinatários pendentes e chaves e registra pausa automática. Próxima checagem usa a redução observada da janela móvel, com intervalo entre 5 e 60 minutos; sem dado confiável, espera progressiva. Cache de diagnóstico existente de 10 min permanece. Cron checa em até cerca de um minuto após o prazo, sujeito à disponibilidade do servidor. Não promete envio no instante em que o relógio zera.

131048 genérico continua sem retomada automática até o diagnóstico da conta confirmar limite 141012/141015. Outros bloqueios, pausas manuais, cancelamentos, custos e alterações de modelo seguem as proteções existentes. Se a Meta aceitar e rejeitar posteriormente, o webhook pausa a campanha; a mensagem rejeitada fica no histórico, e apenas pendentes continuam após liberação.

Recuperar falhas: prévia tenant-scoped e criação idempotente de um novo rascunho, sem iniciar envios. Copia somente falhas confirmadas 131048 ou 131049 com 24h decorridas desde o registro da falha; exclui recibos entregues/lidos, incertos, falhas permanentes e destinatários já recuperados. Chaves novas e vínculo único ao original. Requer revisão/confirmação padrão. Antes de enviar, confere novamente o original e os recibos. Não modifica nem elimina a campanha original.

## Verificações

39 testes em dez arquivos: capacidade compartilhada, fila, cooldown, isolamento, idempotência, permissões SQL, rascunhos e pausas. TypeScript e lint selecionado. Prévia desktop/mobile: hover, clique/toque, teclado, Escape, tempo vencido/ausente, modal central sem overflow; recuperação prepara rascunho sem ação de início. Mais 46 verificações de revisão e 18 de catálogo/paginação existentes aprovadas.

Migration 0277 ensaiada com rollback e aplicada/registrada na VPS. Comparação transacional preservou os estados/chaves de 3 campanhas e 501 destinatários; funções negadas a anon/authenticated. Backup privado em `/opt/connectyhub/app/backups/meta-number-health-20261210/schema-before-recovery.sql`; scripts de ensaio/aplicação no mesmo diretório. Nenhuma fila real executada para teste.

Prévia SQL real às 14h55 BRT: Lista 02 tem 206 elegíveis e 26 excluídos; Lista 01 tem 0 elegíveis e 15 excluídos. Contagens dependem do horário e de novos recibos. Nenhum rascunho de recuperação criado em produção e nenhuma mensagem reenviada nesta verificação.

## Publicação

Release `683cbf3b121476d9460b1ec6df80015aff547dd8` publicada no slot b/3131 às 15h17 BRT. Fallback a/3130 mantém `dee8335bb6e85ef585836228b037b733f3f76cf3`. Build completo, TypeScript, 162 páginas, health/SHA público, 20 assets, páginas e rotas privadas, Inngest autenticado/71 funções conferidos.

UI real do Ivan via acesso administrativo às 15h18: contador visível junto ao relógio (0/250; próxima redução estimada 18:45:37), diálogo central com interrogação e fechamento; conferido em desktop e 390 px. Recuperar falhas da Lista 02 mostrou 206 elegíveis/26 excluídos. Somente a prévia foi aberta, sem criar rascunho nem confirmar envio; tamanho do navegador restaurado.

Retomada real após liberação de capacidade depende de campanha confirmada pelo titular e não foi provocada para testar. A conta ainda estava sem capacidade na conferência. Pausa/retomada e recuperação foram verificadas em testes; isso não comprova entrega de nova campanha.
