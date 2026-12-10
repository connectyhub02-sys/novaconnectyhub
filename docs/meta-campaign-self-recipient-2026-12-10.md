# Campanha Lista 02 — autoenvio e diagnóstico Meta, 10/12/2026

## Evidência e limite

Consulta somente leitura identificou que o destinatário da mensagem recusada com código 100 é exatamente o telefone remetente da conexão, após remover a formatação. O corpo contém uma variável de nome comum, sem quebras, tabs ou espaços repetidos. O sistema não barrava autoenvio. A resposta detalhada da recusa antiga foi descartada pela implementação anterior; não é possível reconstruir seu texto original nem seu trace ID.

A campanha tem 227 pendentes, 18 mensagens aceitas e cinco falhas: uma recusa síncrona 100, três recibos 131048 e um 131049. Autoenvio é um problema verificável corrigido; a proteção antispam/marketing da Meta é uma condição separada, não removida por este código. Nenhum envio real de teste nem retomada automática foi autorizado nesta etapa: preparar para o titular retomar.

## Correção

Antes de consultar modelos, reservar cobrança ou chamar o envio, o transporte rejeita destinatário igual ao remetente. Confere também identidades já comprovadas pela Meta; não inventa equivalências entre telefones com/sem nono dígito. Idempotência anterior continua tendo precedência. No worker, esse erro local, somente sem reserva existente, marca o contato como não enviado e continua com o próximo, sem pausar toda a campanha.

Respostas síncronas guardam código, descrição, tipo, detalhes, trace ID, status HTTP, método e caminho. Recibos assíncronos guardam erros e os conciliam mesmo se chegarem antes do identificador do envio. Pausas preservam os diagnósticos anteriores à reserva. Tokens, segredos, URLs e código OTP enviado são removidos; cabeçalhos e corpo da requisição não são armazenados no diagnóstico. Migration 0272 adiciona campos compatíveis com a versão anterior e preserva a precedência de leitura/entrega.

Falhas, aceites e resultados incertos nunca são recolocados automaticamente na fila. A preparação da Lista 02 mantém os 250 registros e suas chaves, incluindo a falha antiga de autoenvio, e apenas esclarece o motivo da pausa. A próxima confirmação usa somente os 227 pendentes.

## Validação

Testes do transporte/worker cobrem autoenvio, continuidade do próximo contato, alias confirmado, reserva existente, erros reais simulados, persistência e mascaramento de OTP. SQL real em PGlite confere recibo antecipado, isolamento por remetente, idempotência, permissões e ausência de regressão de entregas. Publicação, aplicação da migration e estado final serão registrados após verificação na VPS.
