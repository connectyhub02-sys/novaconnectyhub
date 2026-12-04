# Publicações, reagrupamento e análises — 04/12/2026

## Escopo implementado

- Ação de agrupar/salvar junto à seleção, barra aderente, marcação de linhas, chips removíveis e destaque do grupo salvo.
- Editar grupo / adicionar conteúdo: expansão dos membros, inclusão, remoção e substituição de rede; cancelar preserva o grupo. Uma publicação por rede, entre duas e sete redes; X somente admin.
- Salvamento atômico com comparação da versão anterior. Conflito, mudança de conexão ou falha de validação preservam o grupo anterior. Grupos nunca são inferidos por título ou legenda.
- Comprovantes de publicação de destino único continuam selecionáveis depois de desagrupar, mesmo sem listagem externa. Backend aceita comprovante próprio publicado, não apagado, da mesma empresa/conta; conteúdo importado exige propriedade consultada na rede. Rascunhos e múltiplos destinos mantêm sua gestão.
- Análises em Visão geral, Engajamento e Público, com prévia em celular, controles de vídeo, ícones/contadores, comparativo entre redes e distribuição de interações. Prévia de outro destino do mesmo grupo é identificada explicitamente.
- Instagram: consultas independentes de reposts, taxa de pulos, visualizações Facebook e visualizações cruzadas, além dos tempos já existentes. Valores cruzados não são somados outra vez ao total; percentuais não são somados. Cache Meta antigo é renovado.
- Gráficos de retenção, origem e público usam somente dados disponíveis por conteúdo. Instagram e TikTok não recebem curvas ou demografia fictícias. Ausente não significa zero.
- Formato Facebook visível: Reel até 90 s ou vídeo completo até 20 min/250 MiB, sem corte. Categoria/tags YouTube também ficam expostas. Legendas por rede, capas, agendamento e revisão final existentes são preservados.

## Evidências

- 273 testes sociais aprovados (54 arquivos, mais 1 arquivo/2 casos pulados), incluindo 62 testes direcionados. TypeScript e ESLint sem erros.
- Navegador com dados fictícios: cliente removeu/reincluiu Facebook, salvou grupo, desagrupou e reagrupou quatro redes com comprovantes locais TikTok/YouTube. Cancelamento admin preservou o grupo. Player com readyState 4, avanço 0,0641 s e sem erro; abas e público conferidos, sem erros de console. Admin também salvou o grupo em viewport de 400 px, com destaque Grupo salvo e sem overflow horizontal. Compositor cliente: vídeo horizontal de 96 s deixou de exigir corte/proporção Reel ao escolher Vídeo completo; revisão e prévia identificaram o formato e mantiveram a confirmação final desmarcada.
- Piloto real Facebook: arquivo técnico de 96 s enviado como `published:false`, propriedade da Página conferida, processamento `ready`, duração retornada 96 s e `published:false`. Vídeo não publicado e arquivo R2 removidos com confirmação. Não houve postagem pública.
- Consulta real de métricas da operação interna: Instagram retornou 87% de pulos, tempos assistidos, reposts e contadores cruzados sem permissões faltantes; Facebook retornou retenção com 41 pontos. Demografia e países Facebook indisponíveis para o conteúdo consultado.
- Ensaio adicional no banco real: edição do grupo com grants atuais executada dentro de transação revertida; identidade do grupo preservada e contagem final 30.
- Migration 0249 aplicada após backup privado das tabelas de grupos e registro de migrations, ensaio transacional com rollback e confirmação de bloqueio de execução para authenticated. Os 30 grupos existentes foram preservados. Backup: `/var/backups/connectyhub/manual/social-group-edit-20261204/pre-0249.dump`.

## Limites e operação

- Homologação remota do formato completo comprovou upload/processamento, não postagem pública de um cliente. Cada conta ainda exige permissões próprias; a confirmação de entrega agora exige `published:true`, além de processamento pronto.
- Rótulo IA no conector está homologado para Reels; vídeos completos com rótulo IA devem usar Meta Business Suite nesta etapa. A opção não é silenciosamente descartada ao trocar formato.
- Retenção e demografia dependem do retorno das APIs, formato e volume mínimo. Não há sobreposição de escalas incompatíveis de retenção Facebook/YouTube.
- Aprovações Threads, LinkedIn e TikTok não mudaram; X permanece exclusivo do admin.
- Release final `d60c013e0e68901f64d86e9277a86809439650b6` publicada em 04/12/2026, aproximadamente 13h18 BRT, em b/3131. Fallback `5e7b94560e7ba32a3dbdeb1fd4808efe7d70c938` preservado em a/3130. Build de produção concluído, com 144 páginas estáticas; flag `FACEBOOK_VIDEO_PUBLISHING_ENABLED=true` confirmada na versão ativa.
- Candidata e HTTPS público: health com versão correta, páginas públicas 200, publicações admin/cliente sem sessão 307, APIs de grupos e insights sem sessão 401, asset 200 e Inngest assinado 200 com 67 funções. Ativação e configuração Caddy concluídas sem erro.
- Conferência autenticada do admin em produção: seleção exibe ação Agrupar conteúdo junto ao contador, cancelamento sem salvar, novas abas e métricas reais Instagram visíveis (34 visualizações, 20 de alcance, 10 s de tempo médio e 87% de pulos). Prévia em celular carregada, controles presentes, readyState 4 e sem erro de vídeo/console. Nenhum grupo real foi alterado nesta conferência. Testes de salvamento/reagrupamento e sessão cliente permanecem identificados acima como fixtures, não sessão cliente de produção.

## Fontes oficiais

- [Page Videos](https://developers.facebook.com/docs/graph-api/reference/page/videos/): arquivo por URL, publicação e envio não publicado.
- [Instagram Media Insights](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights): taxa de pulos, reposts e visualizações cruzadas.

## Complemento — adicionar a um grupo existente

O botão **Adicionar conteúdo** agora fica na própria linha do grupo, fora do menu de três pontos. No modo Agrupar conteúdo também é possível marcar um grupo existente: seus membros são preservados e combinados com os posts já selecionados. A tela identifica o tamanho original do grupo e a seleção atual; nenhuma alteração é persistida antes de Salvar alterações e confirmar. Conflito de duas publicações da mesma rede pede correção da seleção sem substituir silenciosamente os membros. Não há alteração de schema nem de permissões.

Validação desta alteração: 23 testes de modelo, histórico, autorização e persistência em quatro arquivos; TypeScript e ESLint aprovados. Fixture cliente reproduziu um grupo com três redes e Facebook separado: selecionou Facebook, marcou o grupo existente, confirmou os quatro e exibiu Grupo salvo, sem desagrupar. Fixture admin confirmou o botão direto, todos os membros selecionados e cancelamento preservando o grupo. Sem erros de console no fluxo cliente. Salvamento de grupos reais não foi executado para teste.

Publicado em 04/12/2026 às 15h28 BRT: `0ab2f56b99be8b7dbc9bccabaeba3d2addc92041`, slot a/3130; fallback d60c013e em b/3131. Build, smoke da candidata e do domínio público aprovados, incluindo autenticação e Inngest assinado (67 funções). Botão Adicionar conteúdo observado em grupos reais de três e quatro redes no admin; nenhum grupo de produção alterado para teste.
