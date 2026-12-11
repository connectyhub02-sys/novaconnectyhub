# Recuperação única e resultados agrupados — 10/12/2026

## Escopo

Uma recuperação por contato de cada campanha original, histórico agrupado no mesmo cartão e resultados consolidados por destinatário. Mantidos o azul ConnectyHub, a fila por conta Meta e a confirmação explícita antes de iniciar qualquer envio.

## Implementação

- Migration 0282 adiciona `recovery_parent_id`, identifica a recuperação existente pelo fingerprint exato registrado pelo servidor e valida empresa, origem e telefone dos vínculos. Nenhuma campanha é iniciada e nenhum destinatário é reenfileirado pela migration.
- O índice único de `recovery_source_id`, combinado ao telefone único na campanha original, reserva uma única recuperação por contato. Uma recuperação não pode ser recuperada novamente. Abrir a conferência não reserva nada; preparar o rascunho reserva os contatos. Cancelar esse rascunho não libera uma segunda recuperação, de forma conservadora. Pausas e falta de capacidade continuam a mesma tentativa e a mesma chave de envio.
- A seleção continua excluindo erros permanentes, aceites sem falha confirmada, resultados incertos, entregas/leitura e tentativas já reservadas. O intervalo de 24 horas para 131049 foi preservado. O worker continua conferindo a situação original antes do envio para impedir repetição após entrega tardia.
- Nova RPC `meta_whatsapp_campaign_group_page`, exclusiva de service_role, pagina campanhas originais, inclui as recuperações e filtra também o histórico. A RPC antiga continua disponível para compatibilidade com a versão anterior da aplicação e rollback.
- O resumo considera cada destinatário original uma vez. Leituras/entregas confirmadas por mensagem ou recibo prevalecem sobre falhas antigas. As contagens do envio inicial continuam intactas nos detalhes. Exportações CSV do envio inicial e de cada recuperação permanecem separadas e explicitamente identificadas.
- Cartão: percentual real de entrega, entregues/público, lidas, aguardando envio, aceitas ainda sem entrega, não entregues e sem confirmação. Histórico recolhível; recuperação ativa pode ser revisada, acompanhada, pausada ou cancelada dentro do cartão original. A atualização observa também recuperações ativas, sem adicionar consultas à Meta.
- Revisão de uma recuperação em página antiga mantém os filtros/página da campanha original. Busca e filtro se empilham no celular.

## Validação

- 65 testes focados de recuperação, isolamento, fila, worker, polling e compatibilidade com a correção de consultas passaram; mais 13 verificações após a integração com a versão de loja candidata, incluindo entrega da loja.
- TypeScript e ESLint passaram. Playwright local com dados fictícios verificou cartão único, totais, detalhes, revisão sem envio implícito e larguras de 1440, 390 e 320 pixels. Screenshots inspecionados.
- Ensaio transacional no banco real (ROLLBACK): um vínculo recuperado, quatro registros de campanha preservados; Lista 02 com 250 contatos únicos, 212 entregues (194 na recuperação), quatro aceites ainda sem entrega, 34 falhas; oito falhas repetidas. Contagens são uma fotografia do ensaio e podem evoluir por recibos.
- Backup privado da estrutura e campanhas em `/opt/connectyhub/app/backups/meta-recovery-groups-20261210`.

## Publicação

Pendente ao registrar esta versão: aplicar a migration revisada, build candidato, ativação e conferência pública. Nenhuma campanha real foi criada, iniciada ou recuperada para testes desta alteração.
