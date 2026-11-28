# Publicações e métricas sociais — implementação em 28/11/2026

**Estado posterior:** [piloto restrito, aplicação das migrations e verificações em produção](piloto-upload-social-2026-11-28.md). O restante desta página registra a implementação inicial.

Continuação: [upload retomável, testes nos dois painéis e canário R2](upload-retomavel-social-2026-11-28.md). O registro abaixo descreve a primeira entrega; a pendência de implementação do upload foi atendida na continuação, ainda sem ativação em produção.

## Estado e escopo

Magno autorizou iniciar a implementação por etapas, nos dois painéis, conferindo funcionamento e dependências de aprovação. Trabalho local na branch `codex/social-insights-20261128`, checkout `ConnectyHub-social-insights`, partindo de `26caaf923783790721a32a91d44051fceb66e71b`. O health público confirmou essa base no início. O checkout principal contém outras alterações e foi preservado.

Esta entrega é uma primeira parte do [plano completo](plano-publicacoes-metricas-quatro-redes-2026-11-28.md). Não houve migration aplicada ao servidor, ativação de flags, release, novo consentimento OAuth, publicação social ou gasto. Testes de interface usam dados fictícios; não comprovam autorização de uma organização cliente real.

## Implementado

- Lista compartilhada admin/cliente consulta as quatro redes. Um conteúdo criado aqui mantém as entregas vinculadas pelo identificador interno. Removido agrupamento automático por semelhança de legenda/horário; importados externos permanecem separados até existir vínculo confirmado.
- Detalhes amplos com Visão geral, abas dos destinos escolhidos, prévia, legendas, estado por rede, links originais, números individuais, gráfico de coletas e relatórios diários quando disponíveis. Ações de gerenciamento, retomada e cancelamento permanecem acessíveis.
- Totais de visualizações e ações disponíveis mostram cobertura por métrica. Curtidas + comentários usa uma fórmula explícita comum. Alcance único entre plataformas, médias e interações com definições distintas não são somados. Zero retornado é zero; dado ausente é nulo. Falha numa rede não vira sucesso nem zero.
- YouTube: lista do canal autorizado, contadores básicos da Data API e, quando concedido, Analytics com tempo assistido, média, inscritos ganhos, compartilhamentos e até 12 meses de série diária. Datas Analytics respeitam o Pacífico; contadores totais e valores de período são identificados separadamente.
- TikTok: list/query com `video.list`, lotes de até 20, links retornados pela API e métricas disponíveis. Ausência do grant não revoga a capacidade de publicar. Facebook/Instagram: propriedade do conteúdo conferida e detalhes opcionais independentes; IDs numéricos de vídeos Facebook também exigem confirmação de proprietário.
- Arquivo e título por destino no rascunho aprovado. Descrição YouTube validada em bytes UTF-8, incluindo acentos/emojis e caracteres não aceitos. Salvar verifica todos os arquivos na empresa; aprovação e processamento escolhem a variante correta. Alterações retiram a revisão anterior e o consentimento TikTok quando necessário.
- Diagnóstico v2 com rotação, proporção de pixel e dimensões exibidas, dimensões codificadas, tamanho, bitrate, duração, FPS, codecs e hash. Arquivos antigos podem atualizar a verificação sem análise paga. Validações por endpoint distinguem bloqueio de recomendação; TikTok consulta a duração atual da conta; YouTube indica provável Short ou convencional.
- Catálogo de regras com fontes e versão. Mantidos limites operacionais internos: **100 MB e 10 minutos por arquivo**. Não há corte, transcodificação ou ampliação automática de upload nesta parte.
- Migration `0232_social_insights.sql`: cache privado por organização/rede/conta/post, observação horária, retenção de 30 dias, RLS e RPC restrita ao serviço. Troca de ativo, remoção de grant ou desconexão excluem os dados; respostas tardias não recriam dados apagados. Histórico não é retroativamente inventado.
- Rota de detalhes verifica painel, vínculo à empresa, direito de acesso, rede e limite de IDs. Autorização é revalidada depois de consultas externas e antes de entregar cache. Falta da migration permite consulta ao vivo sem persistência; outras falhas do banco não são silenciosamente tratadas como schema ausente.
- Coleta de fundo preparada, desativada por padrão: somente conteúdos já consultados, até dois por execução, reutilização horária e falhas independentes. Retenção roda mesmo com coleta desligada. Não representa um coletor completo de todos os posts antigos.

## Evidência local

- `SOCIAL_VIDEO_BINARY_TESTS=true npx vitest run tests/social- tests/meta-organic-runner.test.ts --reporter=dot`: **123 testes / 22 arquivos**, incluindo SQL real em PGlite, autorização e isolamento, contratos de provedores simulados, regras de vídeo, variantes e fila existente.
- Teste de mídia gera e decodifica MP4 real com FFmpeg/FFprobe, inclusive rotação. Confirma dimensões exibidas e rejeição de arquivo corrompido antes de armazenamento; não é teste de upload nas redes.
- `node scripts/test-social-insights-ui.mjs`: componentes reais em Vite com APIs de teste, shells admin/cliente em 1440 e 390 px, cinco abas, total parcial correto, abas individuais, retorno à tela após gerenciamento, bloqueio de original incompatível e liberação por variante. **Quatro cenários, sem overflow ou erro de JavaScript/console**. Capturas e relatório ficam em `tmp/social-insights-ui/`, fora do Git.
- O teste SQL encontrou e corrigiu invalidação ao passar de seleção Meta ausente para explicitamente nula. O teste de interface encontrou e corrigiu bloqueio de cliques após abrir gerenciamento a partir do menu.
- TypeScript e ESLint direcionado aprovados (ESLint emite aviso interno de jsx-ast-utils, sem erro de regra). Build final `next build --webpack` aprovado: **137 páginas**, compilação, tipos e geração estática concluídos. A primeira tentativa parou por falta de configuração Supabase no checkout isolado; a execução final usou em memória somente as variáveis necessárias para as leituras do catálogo público, sem copiar credenciais para arquivos ou mudar produção.

## Dependências externas verificadas

| Rede | Evidência de 28/11 | Próximo passo |
|---|---|---|
| Meta | Portal real: app publicado; solicitação adicional de `read_insights` e `instagram_manage_insights` em **Not submitted**, submissão anterior de 21/11 aprovada | Preparar demonstração e enviar os insights para revisão; após aprovação, conferir configuração de login e novos grants por empresa |
| TikTok | Portal real: Production **In review**. Versão submetida contém `user.info.basic`, `video.publish`, `video.upload`; não contém `video.list` | Concluir revisão de publicação e incluir leitura/Display API com `video.list`; validar o fluxo conforme decisões do portal |
| YouTube | Código e grants base previstos usam readonly/upload; Analytics adicional preparado atrás de flag | Conferir habilitação da API e status do escopo no projeto Google, completar eventual revisão e obter consentimento. Não há confirmação de aprovação Analytics nesta etapa |

Novas flags, todas desligadas por padrão:

```dotenv
YOUTUBE_INSIGHTS_OAUTH_ENABLED=false
TIKTOK_INSIGHTS_OAUTH_ENABLED=false
SOCIAL_INSIGHTS_SYNC_ENABLED=false
```

As duas primeiras só devem ser ligadas após a liberação correspondente. Negar os grants opcionais não invalida uma conexão com os grants de publicação necessários. O cartão de contas mostra a diferença entre grant registrado, habilitação para solicitar e estatísticas disponíveis. Nenhuma flag comprova aprovação externa.

## Etapas ainda necessárias

1. Upload retomável para R2 com sessões, partes, quotas, limpeza de abandonados e inspeção em worker; envio YouTube por leitura em blocos sem carregar todo o arquivo em memória. Só depois ampliar 100 MB/10 minutos com testes de interrupção e consumo de recursos. CORS e configuração R2 exigem validação no ambiente.
2. Vínculo confirmado de conteúdos importados; ainda não há ação manual para unir posts externos. Avaliar suporte autorizado de Facebook vídeo convencional/horizontal, sem prometer limites do aplicativo nativo para a API Reels.
3. Completar cobertura avançada conforme métricas efetivamente liberadas: retenção, origem de tráfego, audiência e relatórios próprios de cada rede. O painel ainda não replica integralmente Meta Business Suite ou YouTube Studio.
4. Homologar a leitura real de cada adaptador com os grants corretos; testar atualização e indisponibilidade do provedor. Ajustar capacidade de coleta para o volume contratado antes de habilitar polling amplo.
5. Revalidar SHA ativo e numeração da migration, preparar slot candidato, aplicar migration, smoke de rotas/autorização/histórico e testar sessão real de cliente. Nesta etapa não houve acesso de cliente real para a interface nova.
6. Fazer publicação piloto explicitamente autorizada em quatro destinos, validar IDs/resultados remotos e comportamento parcial, depois acompanhar histórico e quotas. Testes simulados da fila não comprovam publicação real.

## Referências

- [Plano e fontes de limites por rede](plano-publicacoes-metricas-quatro-redes-2026-11-28.md).
- [YouTube Analytics — períodos e fuso do Pacífico](https://developers.google.com/youtube/analytics/dimensions).
- [YouTube Analytics — consultas e disponibilidade do período](https://developers.google.com/youtube/analytics/reference/reports/query).
- [YouTube Data API — limites de título e descrição](https://developers.google.com/youtube/data/reference/rest/v3/videos?hl=pt).
