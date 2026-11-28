# Google Ads: conexão, atividade e conversões — 28/11/2026

## Problema confirmado

O painel dizia que o Google não estava pronto mesmo com a conta anunciante habilitada e as fontes online. A orientação de conexão usava `status !== online || !trackingConfigured`, misturando falta de identificador de conversão com falha de leitura. O gestor também classificava a conta sem atividade como configuração pendente quando não havia tag.

Consulta real da operação própria confirmou conta **201-148-0762**, Ads online, zero campanhas retornadas no período e zero impressões/cliques/gastos/conversões. O identificador de conversão salvo continua ausente. Esses resultados não permitem produzir uma análise de desempenho; também não representam falha de conexão.

## Correção

- Conta Google Ads que responde mostra **Google Ads conectado · leitura disponível**, tanto no componente administrativo quanto no compartilhado com clientes.
- Conta online sem atividade recebe `assessment=waiting_data`, nota nula e **Sem atividade de anúncios**, independentemente da existência de tag. Falhas reais de API e necessidade de selecionar anunciante continuam distintas.
- Conversões são apresentadas separadamente como pendentes, sem bloquear leitura de campanhas, cliques e gastos. Identificador informado não é tratado como prova de coleta.
- Relatório executivo e gestor explicam que não há atividade de anúncios para analisar. Diagnósticos mostram conexão, campanhas, conversões e análise em campos próprios. A geração de IA continua indisponível sem dados; nenhuma nota é inventada.
- No Google, o antigo cartão **Alcance / pago + leitura orgânica** passa a **Impressões orgânicas / Google Search Console**, usando somente a fonte orgânica. Não representa pessoas únicas nem resultados de anúncios.
- A recomendação de conversão deixa de prometer uma importação de eventos pela Central que ainda não está implementada. Explica a necessidade de ação de conversão, tag e evento no site.

## Verificação

- 44 testes aprovados em `admin-traffic-own-scope`, `traffic-tracking-readiness` e `traffic-routine`; tipos e lint aprovados.
- Casos novos verificam conta online sem atividade com/sem ID, atividade disponível apesar de tag ausente e falha real da API preservada. O fixture inicial sem Customer ID foi corrigido antes da rodada final.
- Novo código consultado com dados reais retornou `waiting_data`, `score=null`, conexão Online, campanhas 0, conversões Pendentes e análise Sem nota.
- Release `5185712d56e031ede8cea7ec6fda8baaf4545561` publicada no slot a em 28/11/2026, às 10h42 BRT. Release anterior `121b732a04d4d66af1f92708cfaff4faf8908362` preservada no slot b. Build com 136 páginas concluído, sem migration.
- Smoke na candidata e no endereço público confirmou a versão, 26 rotas, 25 assets e Inngest GET autenticado com 62 funções. Nenhuma execução de job foi usada como teste.
- Painel administrativo autenticado, após recarga em produção, confirmou **Google Ads conectado · leitura disponível**, **Sem atividade de anúncios**, conversões pendentes separadas, análise **Sem nota** e 22 **Impressões orgânicas / Google Search Console**. Botão de análise indisponível explica ausência de atividade. Conta anunciante 201-148-0762 permanece ENABLED, sem ações de conversão retornadas. Apresentação visual do gestor conferida.
- Componente compartilhado admin/cliente; validação autenticada desta rodada foi somente administrativa, sem simular sessão de cliente comum.

## Limites

Esta correção não cria campanhas, não adiciona saldo e não configura a medição de conversões. Tag, ações/eventos e validação de disparo/atribuição continuam pendentes. Analytics e Search Console possuem relatórios próprios, independentes do desempenho pago. Nenhuma alteração de credenciais, permissões Google ou banco foi necessária.
