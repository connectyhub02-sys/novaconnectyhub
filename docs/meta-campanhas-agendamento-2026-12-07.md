# Agendamento de campanhas oficiais — 07/12/2026

## Fluxo entregue

Nova campanha → número/modelo aprovado e público → Quando enviar? → Após confirmar ou Programar data e hora. Atalho Amanhã preenche o dia seguinte no fuso do dispositivo; horário inicial sugerido 09:00, editável. A UI mostra o identificador do fuso e o início resumido. O instante é enviado/salvo em UTC, sem depender do fuso do servidor.

Revisar campanha salva um rascunho e abre sua revisão automaticamente. Só Confirmar agendamento, após aceite de destinatários/modelo/horário/cobrança, libera a fila. Campanhas futuras autorizadas aparecem como Programada, com data/hora e opção de pausar/cancelar. Rascunhos futuros avisam que ainda falta confirmar. Várias campanhas podem compartilhar o mesmo dia/horário. Campos da criação são limpos após salvar para evitar reutilização involuntária da lista anterior.

Se a data de um rascunho já passou antes da confirmação, a revisão informa explicitamente que os envios poderão começar agora e usa Confirmar e iniciar agora. Não há reagendamento automático para outro dia. A criação rejeita datas passadas, ausentes no modo programado, inválidas, sem offset no servidor ou acima de 365 dias. Uma hora local inexistente em mudança de horário de verão é rejeitada.

## Execução existente preservada

A base de agendamento já existia em scheduled_at e no cron connectyhub-meta-whatsapp-campaigns. Esta mudança torna a opção visível, melhora revisão/status e validação e acrescenta defesa contra envio antecipado no worker. Nenhuma migration ou função/cron paralelo é necessário.

Banco só reserva destinatários de campanhas running com scheduled_at <= now(); início é verificado a cada minuto, em lotes de 20, concorrência 1. Agendar significa iniciar a partir do horário, não entregar simultaneamente todos os destinatários. Fila acumulada/limites do provedor podem atrasar. Execução independe de manter o navegador aberto. A aplicação revalida conexão, modelo, acesso, cobrança e opt-out no envio. Falha incerta não é reenviada automaticamente. Pausa/cancelamento interrompe pendentes, sem recolher mensagem já em processamento.

Data/hora aparecem no fuso do dispositivo que consulta; o instante salvo não muda se a conta for aberta em outro fuso. Não há recorrência nesta entrega. Modelos em análise não são elegíveis: é preciso aprovação antes de preparar a campanha.

## Validação

28 testes em quatro arquivos: UTC/offset, calendário, data futura, contratos com/sem nomes, três campanhas futuras na mesma data, pausa/cancelamento/retomada, reserva única, opt-out, recuperação de execução incerta e guarda adicional do worker. Navegador local com componentes reais e transporte simulado verifica conversão São Paulo → UTC, escolha Amanhã, consentimento de revisão, várias campanhas, status Programada, pausa/cancelamento, data passada, troca para envio imediato, fuso Manaus e larguras 1440/390/320. Nenhuma campanha real foi criada ou autorizada para homologar o agendamento.

Conferência somente leitura da VPS: definição real de claim_meta_whatsapp_campaign_batch mantém scheduled_at <= now(), status running e reserva com SKIP LOCKED. Função Inngest connectyhub-connectyhub-meta-whatsapp-campaigns ativa (não arquivada), cron a cada minuto. Três execuções recentes concluíram com processed: 0; isto comprova a rotina rodando sem destinatários elegíveis, não entrega real de uma campanha agendada.

## Publicação verificada

Release `0e3d3a67333b5ce2cb0198200f6f3b84bbb58a81` ativa em a/3130. Fallback `7bbc6a43e37356425203aef074f8700d2f80358a` saudável em b/3131. Sem migration, atualização de permissões ou alteração de campanhas reais. TypeScript/ESLint, build de 150 páginas, 17 verificações de agendamento e 24 regressões do editor passaram. Smokes da candidata e domínio público confirmaram health/SHA, páginas, vinte assets, autenticação das rotas e Inngest assinado/68 funções. Caddy validado e IndexNow aceito.

CUA autenticado na conta do Ivan confirmou Nova campanha → Programar data e hora → Amanhã, resumo com America/Sao_Paulo e horário editável. Tela móvel de 390 px sem overflow e campos de data/hora legíveis. Formulário de conferência cancelado sem salvar/autorizar; viewport restaurado e aba original preservada. Nenhum envio real para testar o agendamento. Modelo aprovado e confirmação do titular continuam necessários para homologar a entrega.
