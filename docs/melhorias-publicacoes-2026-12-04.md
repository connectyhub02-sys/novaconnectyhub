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
- Navegador com dados fictícios: cliente removeu/reincluiu Facebook, salvou grupo, desagrupou e reagrupou quatro redes com comprovantes locais TikTok/YouTube. Cancelamento admin preservou o grupo. Player com readyState 4, avanço 0,0641 s e sem erro; abas e público conferidos, sem erros de console. Admin também salvou o grupo em viewport de 400 px, com destaque Grupo salvo e sem overflow horizontal.
- Piloto real Facebook: arquivo técnico de 96 s enviado como `published:false`, propriedade da Página conferida, processamento `ready`, duração retornada 96 s e `published:false`. Vídeo não publicado e arquivo R2 removidos com confirmação. Não houve postagem pública.
- Consulta real de métricas da operação interna: Instagram retornou 87% de pulos, tempos assistidos, reposts e contadores cruzados sem permissões faltantes; Facebook retornou retenção com 41 pontos. Demografia e países Facebook indisponíveis para o conteúdo consultado.
- Migration 0249 aplicada após backup privado das tabelas de grupos e registro de migrations, ensaio transacional com rollback e confirmação de bloqueio de execução para authenticated. Os 30 grupos existentes foram preservados. Backup: `/var/backups/connectyhub/manual/social-group-edit-20261204/pre-0249.dump`.

## Limites e operação

- Homologação remota do formato completo comprovou upload/processamento, não postagem pública de um cliente. Cada conta ainda exige permissões próprias; a confirmação de entrega agora exige `published:true`, além de processamento pronto.
- Rótulo IA no conector está homologado para Reels; vídeos completos com rótulo IA devem usar Meta Business Suite nesta etapa. A opção não é silenciosamente descartada ao trocar formato.
- Retenção e demografia dependem do retorno das APIs, formato e volume mínimo. Não há sobreposição de escalas incompatíveis de retenção Facebook/YouTube.
- Aprovações Threads, LinkedIn e TikTok não mudaram; X permanece exclusivo do admin.
- Preparação de release pendente; completar com SHA, smoke e ativação após build.

## Fontes oficiais

- [Page Videos](https://developers.facebook.com/docs/graph-api/reference/page/videos/): arquivo por URL, publicação e envio não publicado.
- [Instagram Media Insights](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights): taxa de pulos, reposts e visualizações cruzadas.
