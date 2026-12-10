# Campanhas e diagnóstico do número — 10/12/2026

## Implementação

- Grade responsiva de até quatro cartões por linha, mantendo os seis contadores, progresso, revisão, acompanhamento, pausa/cancelamento e exportação.
- Busca por nome/modelo e filtro de situação no histórico completo da organização. RPC privada com páginas de 12; contadores agregam apenas destinatários dessas campanhas. A consulta anterior de relatórios mantém seu limite explícito de 50.
- Atualização: 5 s enquanto envia, 1 min quando agendada para mais tarde ou nos primeiros 15 min após terminar, 5 min até 24 h da última alteração da campanha e depois somente manual/ao voltar à aba. Retomada automática pausada: 30 s. Aba oculta interrompe a consulta; erros têm espera progressiva. Recibos por webhook continuam independentes.
- A atualização geral de 30 s fica na aba de conversas. As outras abas carregam ao abrir e após ações.
- Recibo novo de falha 131048 pausa somente a campanha que possui a chave da mensagem, antes ou depois da vinculação ao destinatário. Desativa retomada automática e preserva pendentes; o worker já relê o estado antes de cada envio. Uma solicitação em voo pode terminar. Não reenvia falhas e não reclassifica histórico. 131049 continua individual.
- Meus números: qualidade, limite oficial atual (whatsapp_business_manager_messaging_limit), condição de envio, perfil, estatísticas de 7/30 dias e links. Leitura por seção, cache privado por organização/número/credencial por 10 min e reserva para evitar consultas concorrentes. Campo indisponível não vira zero; falhas parciais são indicadas.

## Limites explícitos

Não é uma reprodução integral do WhatsApp Manager. Histórico anterior de qualidade/limite, edição de regras automáticas, edição do perfil e gestão dos links continuam na Meta. Estatísticas de chamadas e gráficos históricos de qualidade não foram integrados nesta etapa. Custos da Meta são aproximados e em moeda retornada pela conta; não equivalem à carteira da ConnectyHub. O limite oficial é compartilhável no portfólio e não é saldo restante calculado por nós.

## Validação local

34 testes de banco, pausa, cache, projeção, paginação, polling e regressões passaram. 18 verificações de navegação/relógio simulado com 150 campanhas e 46 verificações existentes de revisão/acompanhamento passaram; painel de informações conferido em desktop e celular. TypeScript e lint selecionado passaram. Não houve envio real de teste.

## Publicação

Pendente de build, aplicação das migrations 0273–0275 e conferência na VPS. Atualizar esta seção após observar o resultado.

## Conferência real antes da ativação

Leituras autorizadas da Graph API em 10/12 às 11h33–11h36 (Brasília), sem mensagens: qualidade GREEN, limite TIER_250 e can_send_message BLOCKED. Health informou 141012/141015 (limite de conversas atingido), 141010 (verificação comercial pendente), além de avisos separados sobre SIP e nome de exibição. A qualidade elevada não explicava nem descartava o bloqueio por capacidade.

Perfil retornou campos esperados, estatísticas de saída/entrada e pricing_analytics retornaram pontos reais em BRL; links retornaram lista vazia. Corrigida a sintaxe de dimensions da consulta de custos após resposta 100. Nenhuma consulta fictícia foi registrada como envio ou cobrança.
