# Revisão e acompanhamento das campanhas oficiais — 09/12/2026

## Mudança

A tela de revisão tinha três filhos em um grid de duas colunas: resumo, aviso de personalização e prévia. Isso criava um painel vazio e empurrava a mensagem para baixo. A revisão passa a ser um modal com resumo e prévia agrupados, rodapé de confirmação e ação azul evidente. Rascunhos ficam como **Aguardando confirmação**, com **Revisar e enviar**, inclusive após atualizar a página. Preparar não inicia disparos.

A preparação mostra imediatamente uma janela de espera e bloqueia cliques repetidos. A confirmação exige o aceite existente, indica processamento e mostra falhas no próprio modal. Depois da confirmação, abre **Acompanhar campanha**, também acessível nos cartões.

## Dados reais e limites

O acompanhamento consulta o endpoint autenticado de campanhas a cada cinco segundos enquanto a aba está visível, sem sobrepor as consultas periódicas. Respostas antigas não substituem dados novos; requisições têm limite de 15 segundos. Falhas mantêm os últimos contadores e exibem aviso, com recuperação automática. A confirmação recebida do servidor não vira erro de envio quando apenas a leitura seguinte falha.

A barra conta destinatários processados: aceitos, falhas, não enviados e resultados inconclusivos. Não significa taxa de entrega. Aceitas pela Meta incluem entregues e lidas; estas duas métricas dependem das notificações recebidas da Meta. A contagem pode avançar em grupos; não há animação fabricando um envio por segundo. A fila, cobrança, consentimento, opt-out, nomes por destinatário e agendamento permanecem no fluxo existente. Nenhuma nova migration.

O modal usa diálogo nativo, foco contido, Escape, retorno de foco, fundo inerte e suporte a movimento reduzido. O conteúdo rola dentro da janela; confirmação permanece visível no celular. Fechar o acompanhamento não pausa a campanha.

## Validação local

- 36 verificações de UI com componentes reais e servidor simulado: rascunho persistente, carrossel com oito cartões, consentimento, foco, desktop/390/320 px, preparação lenta, erro, preservação do formulário, confirmação lenta, falha da atualização após sucesso, contadores via polling, resposta antiga, término e retomada.
- 17 verificações existentes de agendamento e 11 de personalização passaram com o novo diálogo.
- 19 testes de worker, agenda, personalização e listas passaram.
- ESLint e TypeScript passaram. Capturas locais revisadas em `output/preview-meta-studio/campaign-review-*.png` e `campaign-progress-*.png`.

Publicação e verificações da VPS ainda pendentes neste registro inicial. Nenhuma campanha real foi criada, iniciada, pausada ou cancelada para teste; nenhuma mensagem de teste foi enviada.
