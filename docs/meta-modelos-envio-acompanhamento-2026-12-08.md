# Envio e acompanhamento de modelos Meta — 08/12/2026

## Experiência

Editor personalizado e biblioteca Prontos da Meta abrem um diálogo modal imediatamente após confirmar o envio. Indicador indeterminado e etapas reais (dados conferidos, aguardando confirmação, recebimento) não simulam porcentagem nem aprovação. Ao receber o ID da Meta, a interface abre Meus modelos com confirmação sobreposta. Falha definitiva preserva campos; resultado incerto bloqueia reenvio. Falha de atualização da biblioteca após confirmação não transforma criação concluída em erro de envio.

Modal acessível com foco nativo, bloqueio de Escape enquanto envia, rolagem em telas pequenas. Mantém azul ConnectyHub e marca Meta. A Meta informa que a decisão pode levar até 24 horas; decisão exclusivamente da Meta. Fonte: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review/ . O prazo não é promessa de aprovação nem SLA da ConnectyHub.

## Acompanhamento e avisos

Novas criações confirmadas pelo provedor são registradas em meta_whatsapp_template_reviews (migration 0256). Sem importação retroativa dos modelos existentes, sem repetição de POST, sem disparos de campanhas. Erro ao registrar acompanhamento devolve monitoring=false e aviso honesto na UI; não perde recibo de criação nem induz duplicação.

Função Inngest connectyhub-meta-template-reviews consulta pendentes a cada cinco minutos, concorrência 1, até 40 registros por execução e orçamento de 40 segundos. Webhook assinado message_template_status_update antecipa elegibilidade, mas a rotina relê o estado na Meta, evitando decisões baseadas em eventos fora de ordem. Funciona por consulta mesmo sem inscrição nesse campo de webhook. Conexão é conferida por organização/número/WABA; ID, nome e idioma retornados precisam corresponder.

A decisão APPROVED/REJECTED é persistida antes de enfileirar o aviso. RPC transacional com bloqueio de linha e dedupe único registra uma notificação e encerra a consulta desse modelo. Falhas de consulta têm espera progressiva até uma hora; modelos pendentes por 30 dias ou removidos/desativados encerram acompanhamento sem aviso de aprovação. O aviso usa o telefone do titular da conta responsável e respeita opt-out. Telefone ausente aguarda cadastro; conexão institucional indisponível mantém entrega pendente.

Reutiliza fila de avisos de conta, claim atômico, proteção contra entrega incerta, registros de transporte e descadastro. Somente os eventos meta_template_approved/rejected usam obrigatoriamente o canal institucional da ConnectyHub; preferência dos avisos financeiros existentes permanece intacta. Não usa o agente comercial do lead. Transporte institucional existente é UAZAPI; isso não altera a API oficial usada para criar/consultar os modelos. A fila institucional já é processada a cada cinco minutos; o aviso não é instantâneo nem depende do navegador aberto.

Migração restringe tabela e RPC ao service_role; navegador não pode consultar nem enfileirar notificações diretamente. Não muda preço, permissões Meta ou configuração de campanhas. Falha incerta no WhatsApp não gera repetição automática.

## Evidências locais e limites

69 testes em oito arquivos passaram, incluindo SQL/PGlite: criação única do aviso, validação/rollback, RLS, isolamento WABA, decisão conferida, pendência, falha de consulta, preferência do titular e roteamento institucional. TypeScript e ESLint passaram. Navegador com componentes reais e transporte simulado: 22 verificações do envio/biblioteca/erros e 24 regressões do editor, mídia, autenticação, relatório e CSV. Modal conferido em 1440/390/320 px, sem erro de execução ou overflow.

Na VPS, somente leitura confirmou avisos institucionais habilitados, agente configurado e conexão connected com credencial presente. Não comprova entrega ao WhatsApp. Migration ensaiada com BEGIN/ROLLBACK. Nenhum modelo real, campanha ou mensagem de teste foi criado/enviado. Entrega real após decisão da Meta permanece para homologação do titular.

## Publicação

Release `af1a35622e1a2334add72add9074928a45adb814` ativa em b/3131, confirmada por health HTTPS público. Fallback `0e3d3a67333b5ce2cb0198200f6f3b84bbb58a81` saudável em a/3130. Migration 0256 aplicada/registrada atomicamente após ensaio com rollback; PostgREST notificado. RLS e negação de leitura/execução para authenticated verificadas no banco real; service_role autorizado.

Build webpack/TypeScript e 150 páginas passaram. Smokes candidata e domínio público confirmaram autenticação das rotas, vinte assets, health/SHA e Inngest assinado com 69 funções. O chunk público que contém template-submission-title foi baixado por HTTPS/200 e conferido. Caddy validado; IndexNow aceito. Registro Inngest retornou Successfully registered, modified=true; função não arquivada com cron */5 * * * *. Primeira execução automática confirmada em 08/12/2026 03:49:59 UTC, status Completed. Tabela de acompanhamento sem registros/avisos enfileirados na conferência: a execução comprova a rotina no servidor, não entrega real de uma decisão.

Nenhum modelo real foi enviado para testar a interface; nenhum aviso WhatsApp de teste foi disparado. A inspeção visual foi local, com dados fictícios; a conferência pública verificou aplicação, assets e registro da rotina. A aba e o rascunho do usuário não foram manipulados.
