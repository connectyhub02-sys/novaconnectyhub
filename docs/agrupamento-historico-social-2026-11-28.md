# Agrupamento histórico social — 28/11/2026

## Correção dos dados existentes

Pedido do proprietário: manter publicações antigas do mesmo conteúdo em uma linha, com total e abas por rede, nos dois painéis; preparar TikTok sem publicar nas redes.

Resultado final: **30 grupos persistidos / 68 publicações**, todos na operação **ConnectyHub Interno**: oito grupos de três redes e 22 de duas redes. Os vínculos não alteram os posts originais. A primeira etapa manteve estes 13 grupos Facebook + Instagram:

1. O segredo de vender na internet tem nome: DADOS.
2. A substituição já começou. Sua empresa está preparada? (novembro).
3. É formado em quê? A IA está mudando o trabalho.
4. Edição com IA: o que transforma uma gravação em um serviço.
5. A IA está saindo do chat e entrando nas empresas.
6. 3 serviços com IA que você pode oferecer para empresas.
7. O Google quer mudar suas compras com IA.
8. Sua marca já aparece nas buscas das IAs?
9. A IA NÃO VAI TE SUBSTITUIR… MAS ALGUÉM QUE USA, VAI.
10. Você não precisa de mais sorte para trabalhar remoto.
11. A SUBSTITUIÇÃO JÁ COMEÇOU (março).
12. A maioria das pessoas acredita que marketing é apenas postar nas redes sociais.
13. Se você não faz parte da solução / A maioria reclama. Poucos resolvem (legendas adaptadas, mesmas prévias e publicação no mesmo minuto).

Os sete pares dos últimos 90 dias passaram de 14 linhas para sete. Lista inteira desse período: **19 → 12 linhas**, sem remoção de conteúdo. Reload confirmou persistência; primeiro grupo apresentou **367 visualizações = 115 Instagram + 252 Facebook**, **8 curtidas + comentários**, **2 comentários**, com visão geral e abas individuais. Alcance e interações próprias permanecem por rede; ausência de dados é distinta de zero. Em “Todo o período”, também foi carregada a página adicional disponível do Instagram; publicações sem correspondência comprovada permaneceram separadas.

### Inclusão autorizada do YouTube

O proprietário autorizou selecionar o canal ConnectyHub também na conexão já existente da ConnectyHub Interno. Seleção salva pela interface, sem novo OAuth. A seleção e a versão da conexão da Buffalo Mass permaneceram iguais às do backup anterior à alteração. O mesmo canal já estava autorizado nessa empresa; isso não constitui evidência de vazamento entre empresas.

Os sete primeiros grupos acima e o conteúdo de marketing de 11/03 receberam a versão correspondente do YouTube. As URLs e prévias foram conferidas na interface; a ampliação transacional exigiu resultado recente de leitura com conta/versão válidas e reutilizou a RPC de confirmação, preservando IDs, autores e datas dos grupos existentes. Backup privado local anterior preservado. O primeiro grupo passou a **368 visualizações = 115 Instagram + 252 Facebook + 1 YouTube**, **9 curtidas + comentários** e **2 comentários**. Aba individual YouTube conferida com 1 visualização e 1 curtida. Compartilhamentos permanecem parciais, 1 de 3 redes.

Mais 17 pares Instagram + YouTube foram revisados e confirmados pela interface, com validação de propriedade pela API:

- Eles não querem comprar. Querem sua estratégia; Corretor, seu próximo vídeo; Kodak; 5 profissões para ganhar em dólar (novembro/2026).
- 5 estratégias de marketing; 5 profissões online; 5 formas de ganhar dinheiro com IA; cinco profissões digitais; 5 formas reais de ganhar dinheiro online com IA; 5 formas reais de ganhar em dólar — episódio 2.
- Ganhar dinheiro com celular; sites que pagam em dólar; seis estratégias das grandes marcas; tráfego pago; neuromarketing — parte 2; cinco gatilhos/segredos da psicologia; primeiro episódio de trabalhar online.

Foram carregadas páginas antigas do Instagram e YouTube para revisar os pares disponíveis, inclusive de 2025. Títulos adaptados foram conferidos junto às datas e ao conteúdo; não foi introduzida regra automática de equivalência por legenda. Posts sem correspondência comprovada continuam separados. Os totais iniciais de linhas (19 → 12) são a etapa Facebook/Instagram, antes de importar o canal YouTube, e não a contagem final de todo o catálogo.

Na recarga final, o grupo DADOS apareceu em uma linha com três redes. Enquanto a consulta Facebook ainda carregava, a lista mostrou 116 e a indicação “Parcial”; ao concluir, mostrou 368 (115/252/1), igual ao modal. Não é contagem de pessoas únicas. Grupos históricos completos aparecem quando todos os membros foram carregados; para conteúdo fora das primeiras páginas, usar os botões de carregar publicações antigas. O vínculo persistido não é perdido por paginação.

## Ajuste compartilhado dos painéis

Código **9cab97fd8be545d8505ec6694d1313bab5cc9b7d**: o agrupamento confirmado também reúne comprovantes locais válidos com os importados. A falta de listagem do TikTok não elimina um membro cuja publicação, conta e vínculo já sejam conhecidos. Não infere identidade por título/legenda, não altera entregas e não oculta destinos adicionais de um post. Grupo incompleto, conta diferente, dados de API removidos ou entrega não publicada preservam as linhas originais.

O TikTok participa das mesmas quatro redes/abas. Sem `video.list`, seus números ficam indisponíveis e o total é parcial. Aprovação externa, consentimento e homologação real continuam necessários; a existência da aba não significa publicação ou acesso liberado.

## Verificação

- **177 testes / 37 arquivos aprovados**, incluindo binários reais, agrupamento de recibos locais/importados, quatro redes, conta divergente, retenção/exclusão de dados API, grupo incompleto e preservação de múltiplos destinos. TypeScript e ESLint direcionado aprovados.
- Prévia com APIs sintéticas (`SOCIAL_HISTORY_FIXTURE=true node scripts/preview-social-remaining.mjs`): admin e cliente mostraram **uma linha / quatro redes**; modal com Visão geral + Instagram + Facebook + TikTok + YouTube. Total **600 visualizações / 16 curtidas + comentários / 5 comentários**, todos com cobertura **3 de 4 redes**. TikTok indicou permissão `video.list`, com valores indisponíveis, sem zeros fabricados. No cliente móvel 390×844, cinco abas dentro da largura e documento de 390 px, sem overflow. Console observado sem erros.
- Cliente real **Buffalo Mass/Luna** acessado somente pelo fluxo administrativo assistido, preservando isolamento e restaurando admin ao terminar. Os três registros locais antigos foram inspecionados sem modificá-los. Depois de terminar a consulta ao provedor, a lista mostrou **28 entradas**, incluindo importadas; a impressão inicial de três conteúdos não representava o catálogo carregado.
- Limite concreto no par “Teste técnico ConnectyHub” de 03/11: mesmo arquivo local e títulos correspondentes, porém o YouTube está com `api_data_deleted_at` preenchido, sem ID/conta da entrega; TikTok guarda recibo `v_pub_url`, não ID numérico de vídeo. **Esse par não foi vinculado à conta atual nem usado como prova de métricas das duas redes.** O outro vídeo YouTube de 24/11 reutiliza a mídia, mas é publicação distinta e permaneceu separado. Recuperação/vinculação desse histórico requer IDs/proveniência válidos e acesso autorizado; não publicar novamente para “corrigir”.
- SQL final: **30 grupos / 68 membros / uma organização**; zero novos posts e entregas sociais desde 22h20 BRT. Nenhum upload, chamada paga, campanha, OAuth ou permissão alterado. A seleção do canal interno foi a configuração expressamente autorizada.

## Ativação

**9cab97fd ativa no slot a/3130 desde 22h56min08s BRT**, em 28/11. Slot b mantém faea4464 saudável para retorno. Build VPS aprovado, 139 páginas. Smoke candidato e público aprovados: SHA exato, duas páginas protegidas/307, seis APIs/401, 20 assets/200, Inngest autenticado/64 funções. Smoke público repetido depois dos vínculos com o mesmo resultado.

Não houve nova migração: usa a 0234 existente. Piloto de upload preservado exclusivamente em ConnectyHub Interno e Buffalo Mass, 250 MiB/arquivo; Facebook convencional, sync e escopos adicionais desligados.

## Dependências externas e limites

TikTok está preparado no agrupamento compartilhado e testado com dados sintéticos nos dois painéis. Na operação interna não há conta TikTok selecionada; na Buffalo Mass falta `video.list`. Não há prova real de quatro redes publicadas juntas. Aprovação do aplicativo, leitura autorizada e homologação remota continuam necessárias. YouTube Analytics/consentimento pendentes, embora contadores básicos estejam disponíveis. Insights Meta não submetidos e TikTok em análise conforme a última conferência registrada; portais de aprovação não foram reconsultados nesta rodada. Nada foi publicado nas redes.
