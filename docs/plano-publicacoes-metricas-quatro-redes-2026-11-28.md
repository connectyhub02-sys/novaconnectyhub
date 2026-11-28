# Plano de publicações e métricas das quatro redes

Data: 28/11/2026. Estado: implementação autorizada e iniciada em branch isolada; nenhuma publicação em produção nesta etapa. Ver [registro de implementação e validação](implementacao-social-insights-2026-11-28.md).

Objetivo: entregar nos painéis administrativo e do cliente uma publicação com destinos Instagram, Facebook, TikTok e YouTube, resultados consolidados e individuais, identificação automática de vídeos e validação das regras reais de cada API e conta.

Andamento: [etapa de upload retomável implementada e testada](upload-retomavel-social-2026-11-28.md), com transferência em blocos pela VPS, validação assíncrona, quotas e canário R2. Ainda sem ativação em produção; vínculos externos, métricas avançadas e piloto completo permanecem pendentes.

## Resultado para o usuário

Uma linha representa um conteúdo, com os ícones dos destinos escolhidos, estado individual, data e métricas disponíveis. Ao abrir, o usuário vê Visão geral e abas das redes vinculadas. Uma rede não selecionada não aparece como publicação concluída nem entra na cobertura dos totais.

O editor recebe o vídeo, identifica suas características, informa a compatibilidade de cada destino e permite personalizar legenda, arquivo e configurações por rede. O usuário revisa os perfis, a visibilidade e o horário antes de aprovar. Uma aprovação organiza as entregas; o processamento de cada plataforma pode terminar em horários diferentes.

Os componentes são compartilhados entre admin e cliente, incluindo celular. A operação própria usa seus próprios ativos; o admin não mistura estatísticas de clientes nesse painel.

## Base existente e lacunas

Referência de código inspecionada: commit 26caaf923783790721a32a91d44051fceb66e71b, registrado no estado operacional como publicado em 28/11. Confirmar novamente a versão ativa antes da implementação. O checkout principal contém trabalho independente e não deve servir como base de release sem reconciliação.

| Área | Existente na referência | Trabalho necessário |
|---|---|---|
| Editor | Quatro destinos, legenda por rede, campos YouTube/TikTok, aprovação e agendamento | Compatibilidade mais clara, arquivos por destino e configurações de formato |
| Entregas | social_posts/social_deliveries, identificadores e resultados independentes | Preservar reconciliação e estender para variantes e arquivos grandes |
| Vídeos | ffprobe/ffmpeg, duração, dimensões, codecs, tamanho e integridade | Rotação, proporção exibida, análise assíncrona, upload retomável e limites por destino |
| Limites internos | MP4, 100 MB e 10 minutos; regras restritivas para Facebook/Instagram | Separar limite operacional da plataforma e atualizar validadores por endpoint |
| Publicações | Lista compartilhada, importação Meta e agrupamento por legenda/horário | Importação YouTube/TikTok e vínculo confiável entre destinos |
| Métricas | Meta: visualizações, alcance e interações; comentários | Detalhamento, YouTube, TikTok, histórico e consolidação com cobertura |
| Autorizações | YouTube readonly/upload; TikTok user.info.basic/video.publish | Analytics YouTube, video.list TikTok, conferência dos insights Meta |

Os registros de 27/11 indicavam insights Meta não submetidos e TikTok em análise. São evidências históricas, não confirmação atual dos portais. Publicação nas quatro redes com cliente real ainda não foi homologada conjuntamente.

## 1 Conferir capacidades e permissões

Criar um catálogo versionado de capacidades por rede, endpoint, tipo de mídia e conta. Registrar duração, bytes, proporções, resolução, codecs, taxa de quadros, restrições de texto, quotas, fonte e data da verificação. Separar requisitos obrigatórios de recomendações visuais.

| Destino | Referência consultada em 28/11 | Aplicação no plano |
|---|---|---|
| Facebook Reels API | 3–90 segundos, 9:16, mínimo 540×960, 24–60 FPS | Corrigir o validador atual, que aceita qualquer vertical; não ampliar a duração com base no anúncio sobre o aplicativo [1] |
| Facebook vídeo horizontal/longo | Precisa de avaliação de endpoint alternativo autorizado | Investigar Video API; habilitar somente após documentação e teste. Se inviável, explicar a limitação do conector e permitir outra variante/destino |
| Instagram Reels API | 3 segundos–15 minutos, até 300 MB; aceita proporções além de 9:16, que é recomendada | Remover bloqueio genérico de horizontal e teto de 3 minutos somente após adequação dos demais requisitos e homologação [2] |
| TikTok | Duração autorizada depende do creator_info; transferência tem limites próprios | Consultar a conta na revisão e revalidar antes do envio. Não assumir que toda conta aceita vídeo longo; diferenciar Direct Post de Upload para conclusão no aplicativo [3][4] |
| YouTube | Shorts depende de proporção e duração; upload tem limites e capacidades próprios | Indicar provável Short ou vídeo convencional, respeitando classificação final e elegibilidade da conta [5] |

Confirmar grants, revisão do app e ativos por organização. Preparar ampliação mínima: read_insights/instagram_manage_insights para Meta, yt-analytics.readonly para relatórios YouTube e video.list para listar/consultar vídeos TikTok. Preservar permissões de publicação já concedidas. Conectar para publicar e conectar para ler métricas são capacidades distintas [6][7][8].

Preparar instruções de reconexão e evidências para as revisões necessárias. Uma aprovação de upload não comprova aprovação de Analytics. Não bloquear os destinos operacionais por pendência em outro provedor.

Aceite: matriz de capacidades com evidência documental e estado por conta; nenhuma restrição do aplicativo nativo tratada como suporte comprovado da API.

## 2 Unificar conteúdo e entregas

Estender as entidades existentes, evitando uma segunda fila de publicação. Um conteúdo tem uma revisão aprovada e uma ou mais entregas, cada uma com organização, rede, conta, formato, mídia selecionada, texto, configuração, identificador remoto e estado.

Adicionar vínculo entre conteúdo, arquivo original e variantes por destino. Mudanças em mídia, texto, perfil, privacidade ou destino invalidam a revisão anterior dos envios pendentes. Preservar o retrato do que já foi publicado; editar o rascunho não altera posts remotos silenciosamente.

Para conteúdo criado na ConnectyHub, agrupar pelo identificador interno e pelas entregas efetivas, mesmo que as legendas sejam diferentes. Importar conteúdo externo das quatro redes com paginação e cursor; evitar duplicar um post já conhecido pelo seu identificador remoto e conta. No YouTube, usar a playlist de uploads do canal [9].

Para posts externos, legenda e horário são sugestões de correspondência, não prova. Usar vínculo fornecido pela plataforma quando disponível; nos demais casos permitir ao gestor confirmar ou desfazer o agrupamento. Não juntar automaticamente vídeos diferentes nem conteúdos de organizações distintas. Grupos legados baseados em heurística devem conservar a origem e sinalizar associação a conferir.

Aceite: uma publicação em quatro destinos gera uma linha e quatro resultados, sem duplicação após importação, reconexão ou repetição de consulta.

## 3 Identificar vídeos e suportar arquivos maiores

Trocar o carregamento integral do arquivo em memória por upload direto e retomável ao R2, com autorização por organização, partes limitadas e finalização validada no servidor. Analisar o arquivo em worker, fora da requisição web, com limites de CPU, memória, disco e concorrência. Preservar o original.

Ler duração, bytes, contêiner, codecs, resolução, rotação, proporção efetivamente exibida, FPS e faixas de áudio. Aplicar rotação/metadados ao classificar vertical, horizontal ou quadrado. Validar o arquivo real, não só extensão ou MIME. Gerar miniatura e versão da análise; invalidar resultados se o arquivo mudar.

Apresentação: “Horizontal · 1920×1080 · 8 min”, seguida de situação por destino: compatível, recomendação de formato, incompatível, análise pendente ou autorização necessária. “Curto/longo” não será uma escolha que sobrepõe características reais; usar duração exata e indicar Shorts/Reels/vídeo convencional por rede.

Meta inicial proposta de capacidade interna para homologação: arquivos de até 2 GB e 60 minutos no fluxo longo, sempre subordinados aos limites da conta/API. É um teto operacional proposto, não limite oficial nem promessa de suporte já disponível. Medir upload, retomada, processamento e recursos antes de fixar o teto publicado. O limite de uma rede não reduz o envio de outra; cada variante tem sua validação.

Permitir “Usar outro arquivo nesta rede” para distribuir o original horizontal e um corte vertical dentro do mesmo conteúdo. Na primeira entrega, o usuário fornece as variantes. Corte automático, reenquadramento e geração por IA ficam fora do escopo; não são necessários para identificar arquivos ou consolidar resultados.

Aceite: upload grande interrompido retoma, não esgota a aplicação, não deixa partes órfãs indefinidamente e não publica arquivo sem análise válida.

## 4 Atualizar editor e execução

Fluxo: selecionar arquivo → análise → escolher contas e destinos → ajustar variantes/textos → preencher campos específicos → revisar → publicar/agendar.

No YouTube, preservar título, descrição, visibilidade, público infantil e declaração de mídia alterada. Permitir título específico por destino sem obrigar a mesma apresentação em todas as redes. No TikTok, preservar seleção explícita de privacidade, opções reais da conta, divulgação comercial e consentimento. Nos destinos Meta, explicar formato, público aplicável e recomendações de enquadramento.

Não remover silenciosamente uma rede incompatível. Mostrar a causa e permitir trocar arquivo ou retirar o destino. Impedir aprovação enquanto um destino selecionado tiver bloqueio; permitir aprovar somente os compatíveis após escolha explícita. No resumo, exibir conta, mídia, legenda, visibilidade e data/fuso de cada entrega.

Revalidar conexão, conta, política e capacidades dinâmicas antes do envio. Se mudarem, pedir revisão só do destino afetado, preservando os resultados anteriores. Manter idempotência, leases, consulta de processamento e reconciliação de resultado incerto. Não repetir upload/publicação quando a API pode ter aceitado a operação. Limitar tentativas e concorrência por conta/provedor.

Estados legíveis: rascunho, agendada, na fila, enviando, processando na rede, publicada, requer revisão, falhou, resultado incerto e cancelada. O estado geral distingue conclusão, processamento e publicação parcial. Uma falha individual não apaga nem reenvia as entregas concluídas.

Aceite: agendamento respeita fuso, retomada ocorre apenas no destino necessário e nenhum clique repetido duplica publicação.

## 5 Implementar métricas nas quatro redes

Criar adaptadores com contrato comum e capacidades explícitas. Preservar nome original, unidade, definição, período, origem, escopo orgânico/pago/cruzado e disponibilidade. Consultas não devem depender do número de vezes que a tela abre.

| Rede | Escopo inicial de resultados |
|---|---|
| Facebook | Visualizações, alcance quando disponível, reações, comentários, compartilhamentos; métricas de vídeo por endpoint compatível |
| Instagram | Visualizações, alcance, curtidas, comentários, compartilhamentos, salvamentos e interações; tempo total/médio de Reels quando retornado |
| YouTube | Estatísticas básicas por vídeo e relatórios de visualizações, tempo assistido, duração média, inscritos e retenção quando permitidos pelo relatório e dados disponíveis |
| TikTok | Visualizações, curtidas, comentários e compartilhamentos expostos pela Display API; não prometer retenção, alcance ou tempo assistido sem acesso específico comprovado |

Referências: insights Instagram/Facebook [8][10], relatórios YouTube [6], objeto e consulta de vídeo TikTok [7][11]. Cada cartão é habilitado pela capacidade real; não reproduzir todo o Studio/Business Suite com dados indisponíveis. Dados demográficos, tráfego, seguidores/não seguidores e tempo real entram somente onde documentados e retornados, com proteção de limiares de audiência.

## 6 Consolidar sem distorcer resultados

| Indicador | Regra |
|---|---|
| Visualizações | Soma das contagens de origem, identificada como “visualizações informadas pelas redes”; sem equivalência presumida entre definições |
| Alcance/espectadores únicos | Exibir por rede; não produzir alcance único entre plataformas |
| Curtidas, comentários e compartilhamentos | Somar componentes correspondentes com cobertura informada; não confundir atividade com pessoas únicas |
| Interações | Preservar total nativo por rede. No consolidado, definir a composição e não somar o total nativo novamente aos seus componentes |
| Salvamentos, cliques e seguidores atribuídos | Mostrar apenas onde há dado por publicação; não imputar crescimento da conta a um post |
| Tempo total assistido | Somar somente quando unidade, período e semântica forem compatíveis; senão manter separado |
| Retenção e duração média | Individuais na primeira versão; nunca somar médias/percentuais |

Evitar dupla contagem em métricas Instagram que já incluam Facebook ou promoção. Identificar o escopo de cada contador antes de consolidar; se não for separável, manter o dado individual e explicar a cobertura. As variantes mantêm sua identificação porque resultados de um corte não são retenção do vídeo original.

Ausência não é zero. Distinguir zero retornado, não suportado, sem permissão, em processamento, amostra insuficiente, falha de consulta e dado desatualizado. Mostrar “total parcial — dados de 2 de 4 redes” por indicador, e data de atualização de cada origem. O alcance 62 do exemplo não pode aparecer como alcance completo quando Facebook está indisponível.

No filtro de período, somar apenas séries com intervalo compatível. Contadores acumulados não respondem automaticamente a “últimos 7 dias”. Se houver somente total acumulado, rotular “desde a publicação” ou “variação observada desde o início do acompanhamento”, conforme o caso.

Aceite: casos de dados ausentes, crosspost, diferenças de período e variantes não geram totais completos falsos.

## 7 Criar histórico e sincronização

Adicionar tabelas de métricas atuais, observações históricas, séries fornecidas pela rede e estado da sincronização, com chaves por organização/conta/post/rede/métrica/período. Campos mínimos: valor, unidade, definição/versionamento, período do provedor, instante da coleta, origem e motivo de indisponibilidade. Índices e unicidade evitam duplicar pontos durante repetição de jobs.

Coletar histórico nativo quando existir. Para contadores sem série, registrar observações daqui em diante. Não interpolar um passado inventado, nem rotular diferença entre coletas como distribuição exata de visualizações por dia. Preservar revisões e quedas legítimas de contadores; gráficos não devem forçar crescimento monotônico.

Cadência inicial proposta: a cada hora nas primeiras 48 horas, a cada 6 horas até 7 dias e diariamente até 90 dias; conteúdo antigo sob demanda e revalidação conforme regras do provedor. Ajustar por quota, escala e atraso real da API. Atualização manual solicita coleta controlada, sem criar tempestade de chamadas. Data de coleta não significa dado em tempo real.

Usar o Inngest existente, filas por provedor, backoff, limites por organização e alertas de falha/revogação. Paginar importações e retomar de cursores. Separar disponibilidade da interface do sucesso do coletor.

Integrar retenção e exclusão às regras já existentes, inclusive migration 0222: desconexão/revogação deve tratar métricas, snapshots e caches derivados. Workers tardios não podem recriar dados apagados. Política de retenção depende das regras de cada API; não fixar conservação indefinida de dados sociais.

Aceite: séries indicam cobertura real, cotas são respeitadas e a limpeza alcança todos os dados novos.

## 8 Construir as telas compartilhadas

Lista: miniatura, título, redes, formato/duração, data, estado e indicadores com cobertura. Filtros por rede, estado, formato e período. Preservar histórico, calendário, biblioteca e formatos legados.

Detalhe em página própria, com URL navegável e retorno que conserva filtros. No desktop, resultados à esquerda e prévia à direita; no celular, conteúdo empilhado e abas acessíveis. Exibir resumo, evolução disponível, composição das interações, métricas de vídeo e resultado de cada entrega. Legenda recolhível, prévia correta da variante, link original e conexão com comentários onde suportada.

Abas: Visão geral e redes vinculadas. Redes pendentes/falhas continuam visíveis com seu estado. Estados de carregamento, vazio, autorização, falta de amostra e indisponibilidade devem ser distintos. Evitar cartões sem significado e usar rótulos/ajuda para definições e totais parciais.

Acesso no servidor por organização e papel. Admin usa a mesma experiência, com contexto de empresa explícito; acesso assistido não substitui validação com usuário comum. Permissão de visualizar resultados não concede permissão de publicar.

Aceite: mesmo conjunto de recursos nos dois painéis, teclado e leitores de tela utilizáveis, sem transbordamento em 390 px e prévia sem deformação em horizontal/vertical.

## 9 Validar e publicar por etapas

| Ordem | Entrega verificável | Dependência |
|---|---|---|
| 1 | Matriz oficial de capacidades, conexões e lacunas | Reconferência de produção e apps |
| 2 | Modelo de conteúdo/variantes, regras e migrações compatíveis | Etapa 1 |
| 3 | Upload retomável, análise e editor nos dois painéis | Etapas 1–2 |
| 4 | Entregas e importação das quatro redes | Etapas 2–3 e grants de cada rede |
| 5 | Adaptadores, consolidação e histórico | Etapa 2 e permissões de leitura |
| 6 | Lista e detalhe completos | Etapas 4–5; protótipo pode ser preparado antes |
| 7 | Homologação com admin e cliente real | Recursos anteriores e contas autorizadas |
| 8 | Candidata, piloto e liberação progressiva | Critérios de aceite cumpridos por capacidade |

Preparação de revisões externas pode ocorrer enquanto o código é implementado; não estimar o prazo de aprovação como prazo de engenharia. Recursos ainda não aprovados permanecem identificados e não impedem o funcionamento dos demais.

Testes necessários:

- Arquivos vertical, horizontal, quadrado, com rotação, sem áudio, corrompido e codec incompatível; casos logo abaixo/no/acima de cada limite.
- Original horizontal de 8 minutos com corte vertical; vídeo YouTube acima de 10 minutos; arquivo acima de 100 MB; upload interrompido e processamento concorrente.
- YouTube privado/não listado/público e campos obrigatórios; TikTok com limites e opções diferentes por creator_info; rejeição de rede incompatível antes do envio.
- Quatro entregas, falha parcial, timeout após aceite remoto, reinício do worker, reconexão, conta trocada e clique repetido, sem duplicações.
- Somatórias com zero/null, dados cruzados Meta, períodos distintos, contadores revisados, atualização antiga e amostra insuficiente.
- Usuário comum de duas organizações, consulta por identificador de outra empresa, troca de contexto, revogação e apagamento com worker concorrente.
- Listagem/importação paginada, agrupamento confirmado/desfeito, legendas diferentes e mídia específica por destino.
- Conferência visual admin/cliente em desktop e celular; comparação de posts de referência com painéis nativos, considerando atraso e definição da métrica.

Executar testes focados, tipos, lint e build; consultar os guias Next.js instalados antes de escrever código. Ensaiar migrations aditivas e rollback de aplicação. Só considerar integração homologada após resultado remoto confirmado com a conta de teste autorizada; simulações verificam lógica, não aprovação/publicação externa.

Usar worktree isolado a partir da versão de produção reconfirmada e branch codex/. Seguir deploy/README.md: imagem de commit, slot inativo, smoke de saúde/versão, autenticação, assets e Inngest antes da ativação. Preservar slot anterior; rollback de aplicação não desfaz banco nem publicação externa. Flags de leitura, novo editor e provedores permitem liberar por capacidade e retornar sem apagar posts.

O pedido atual autoriza este plano. Deploy, alteração de permissões e publicações externas de homologação serão executados na etapa correspondente, dentro da autorização aplicável. Nenhum anúncio, gasto, envio ou cobrança é necessário para elaborar o plano.

## Conclusão e acompanhamento

Concluído significa: ambos os painéis utilizam o editor e detalhe comuns; as quatro redes suportadas possuem entregas e consultas homologadas nas condições liberadas; incompatibilidades são explicadas antes do envio; métricas totais têm cobertura e definição; históricos não são inventados; isolamento e revogação passam nos testes. Se uma aprovação externa impedir uma rede, registrar entrega parcial e pendência, sem anunciar as quatro como concluídas.

Registrar ao fim de cada etapa: implementado, testado localmente, publicado, observado externamente e pendências. Atualizar docs/estado-operacional.md somente após alterações verificadas; este plano não muda o estado operacional.

Fora desta entrega: geração automática de cortes/roteiros, edição por IA, campanhas pagas, monetização e cópia integral de todas as funções dos painéis nativos. O planejamento cobre publicação de vídeos e análise das quatro redes, preservando fotos/carrosséis/stories já existentes.

## Fontes oficiais

Consultadas em 28/11/2026; revalidar versões e requisitos na implementação.

1. [Facebook Reels Publishing API](https://developers.facebook.com/documentation/video-api/guides/reels-publishing)
2. [Instagram IG User Media e especificações de Reels](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media)
3. [TikTok Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-get-started)
4. [TikTok Media Transfer Guide](https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide)
5. [YouTube Shorts de três minutos](https://support.google.com/youtube/answer/15424877?hl=pt-BR)
6. [YouTube Analytics Reports Query](https://developers.google.com/youtube/analytics/reference/reports/query)
7. [TikTok Query Videos e video.list](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-query)
8. [Instagram Media Insights](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights)
9. [YouTube importação dos vídeos do canal](https://developers.google.com/youtube/data/guides/implementation/videos)
10. [Facebook Video Insights](https://developers.facebook.com/docs/graph-api/reference/video/video_insights/)
11. [TikTok Video Object](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-object)

Referências internas: docs/contexto-projeto.md, docs/estado-operacional.md, docs/publicacoes-unificadas-2026-11-24.md e docs/aprovacoes-apps-2026-11-27.md. Pontos de implementação: src/components/connectyhub-os/social-workspace-page.tsx, social-publishing-console.tsx, social-content-browser.tsx; src/lib/social/media.ts, publishing-policy.ts, publishing.ts, publishers.ts, policy.ts, maintenance.ts; src/lib/meta/content-metrics.ts; src/app/api/dashboard/social; migrations 0221/0222 e novas migrations sem reutilizar números já existentes.
