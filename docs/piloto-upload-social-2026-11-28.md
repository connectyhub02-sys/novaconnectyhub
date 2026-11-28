# Piloto restrito do upload social — 28/11/2026

Continuação no mesmo chat `01a22382-2883-78f3-bd36-2f39a2bd6079` e checkout `ConnectyHub-social-insights`. O proprietário respondeu **“Autorizar o piloto restrito”** à proposta de ativar 8aabd0b2, aplicar 0232/0233 e liberar apenas Buffalo Mass e ConnectyHub Interno. Limite de 250 MiB por vídeo preservado. Após conferir a franquia, autorizou **até US$ 0,10 para os testes**, sem publicação nas redes. O bloqueio de custo descrito na seção histórica abaixo foi superado por essa autorização.

## Resultado atual: piloto real concluído nos dois painéis

Em 28/11, entre **19h43 e 19h54 BRT**, o caminho navegador → endpoint autenticado → reserva → partes → R2 → worker Inngest → biblioteca passou em produção **502a7469**, com um MP4 sintético de **253.170.529 bytes / 241,44 MiB / 20 minutos** em cada empresa. Não houve alteração de código, migration ou novo deploy nesta rodada.

| Verificação | Admin / ConnectyHub Interno | Cliente / Buffalo Mass |
| --- | --- | --- |
| Sessão | Administrativa, operação própria | Luna, acesso assistido oficial |
| Pausa e reload | Retomou com 16 MiB confirmados | Retomou com 56 MiB confirmados |
| Recibo único | `91c66369-3912-45c5-8760-8680eca7e010` | `39cb793b-5973-40a2-9d80-77d17eeea666` |
| Partes concluídas | 31 | 31 |
| Estado `ready` no banco | 19h46min30s | 19h51min28s |
| Resultado de negócio no Inngest | `validation.ready=true` | `validation.ready=true` |
| Biblioteca e diagnóstico | Pronto, horizontal, 640×360, H.264, 20 min, sem áudio | Mesmo resultado |

Os dois arquivos armazenados passaram em HEAD 200, tamanho exato e ETag composto. O hash completo calculado pelo worker foi igual ao arquivo local: `99bb49fe38bf02fe23b4d22d1027f2d3e55dbe2a26e9e32ac94a9c69eb1569a3`. Leases liberados. Apenas dois recibos foram criados; a retomada não criou cópias adicionais. Antes do upload do cliente, sua biblioteca não mostrava a mídia do admin. Os registros de cada mídia mantiveram a organização correta.

A interface indicou os limites implementados para Instagram/Facebook Reels e compatibilidade técnica local com TikTok/YouTube, explicitando validação final pela rede. Análise paga com IA ficou desabilitada acima de 100 MiB. Isso **não comprova aceite de publicação pelas quatro redes**, e nenhum destino foi publicado. Contagem de novos `social_posts` das duas empresas desde o início do teste: **zero**. Sessão assistida encerrada com retorno confirmado ao Admin OS.

**Limpeza concluída:** depois de confirmar ausência de referências em posts e jobs criativos, somente os dois objetos sintéticos desta rodada foram removidos: DELETE 204 e HEAD 404 em ambos. Uma transação com verificação de IDs, organizações, tamanho e hash removeu os dois itens sintéticos da biblioteca e liberou **506.341.058 bytes / 2 arquivos** pela RPC existente. Recibos de auditoria preservados como `cancelled`/`capacity_released=true`; nenhum dado real de cliente foi apagado. Health final: `ok`, SHA 502a7469.

**Custo:** a franquia de armazenamento já estava excedida antes do teste (US$ 0,11 observado anteriormente). O proprietário autorizou até US$ 0,10 adicionais. O teste acrescentou temporariamente cerca de 0,507 GB e poucas dezenas de operações, muito abaixo da franquia remanescente de operações. Pela [tarifa Standard oficial](https://developers.cloudflare.com/r2/pricing/), mesmo a hipótese conservadora de um GB-mês faturável adicional corresponde a US$ 0,015; os objetos foram removidos no mesmo dia. Essa é uma estimativa de limite de armazenamento, **não uma leitura de cobrança final** nem orçamento das outras cargas da conta. Não houve uso de IA paga, compra de plano ou serviço adicional.

Evidências: [recibos e HEAD/hash](evidencias/social-upload-20261128/pilot-real-uploads.json), [limpeza](evidencias/social-upload-20261128/pilot-synthetic-cleanup.json), [UI e worker](evidencias/social-upload-20261128/pilot-ui-worker.json). A forma de pagamento Cloudflare foi atualizada por solicitação expressa do proprietário e confirmada na interface; dados do cartão não foram gravados neste repositório.

**Limites restantes:** esta homologação do cliente foi por acesso assistido, não por login direto de Luna. O arquivo real de 241 MiB levou cerca de 30 s de processamento por worker: não exercitou uma resposta Inngest acima de 120 s. A inspeção isolada de 1,89 GiB/60 min em 339 s continua evidência separada; o teto comercial do piloto permanece 250 MiB. Não houve E2E de publicação social, ampliação OAuth ou liberação geral. Meta insights não submetidos; TikTok em análise/`video.list` pendente; YouTube Analytics/consentimento pendentes. Vínculo manual de importados, Facebook convencional e métricas avançadas continuam etapas abertas do plano integral.

## Infraestrutura e banco

- Backup privado de esquema/configuração/slot em `/var/backups/connectyhub/manual/social-upload-20261128-8aabd0b2/`. Esquema SHA-256 `5b498022cee6af676b8f7f9973c13aa17264182fb4da4ae8b2a33e0fb7db9a13`. Nenhuma credencial copiada para Git.
- Migrations 0232/0233 executadas primeiro em transação com rollback, depois aplicadas com histórico. Timeout de lock de 5 s e de instrução de 90 s. Migrações aditivas preservadas no rollback da aplicação.
- RLS habilitado nas três tabelas novas; SELECT de anon/authenticated negado e de service_role permitido. As três RPCs de upload negam EXECUTE a anon/authenticated e permitem service_role.
- Flags: `SOCIAL_LARGE_UPLOADS_ENABLED=true`; allowlist exata das duas organizações. `SOCIAL_INSIGHTS_SYNC_ENABLED`, `YOUTUBE_INSIGHTS_OAUTH_ENABLED` e `TIKTOK_INSIGHTS_OAUTH_ENABLED` desligadas.
- Primeiro build real na VPS aprovado. Candidata e domínio passaram nas rotas protegidas admin/cliente, 4 consultas sem sessão recusadas (401), 20 assets carregados e Inngest autenticado com 64 funções declaradas. Isso não comprova execução do worker nem registro efetivo no agendador.

## Falha encontrada na validação real e retorno seguro

8aabd0b2 foi ativada no slot a às 19h06 BRT. O domínio confirmou o SHA e a interface nova. O slot b anterior foi preservado. A rotina existente de release notificou IndexNow; nenhum conteúdo social foi publicado.

- **ConnectyHub Interno/admin:** formulário retomável mostrou 250 MB; detalhes Instagram exibiram 115 visualizações, alcance 62, 6 curtidas, 2 comentários, 2 compartilhamentos, 0 salvamentos, 11 interações próprias da rede, 0,5 h assistida e média 22,2 s. Números observados na consulta das 19h07, sujeitos a atualização. Não representam aprovação de insights para todos os clientes.
- **Buffalo Mass/Luna, acesso assistido oficial:** formulário retomável mostrou 250 MB. Três publicações técnicas existentes preservadas. Detalhe YouTube distinguiu zeros informados pela rede de métricas avançadas ausentes; exibiu necessidade de autorização adicional. TikTok informou pendência `video.list`. Não equivale a login direto do cliente.
- **Pizzaria Macedo&Dias, controle fora do piloto:** a API recusava upload retomável, mas o overview do editor usava a flag global sem empresa. Isso mostrava o formulário novo desabilitado com “0 MB”, em vez do upload convencional. Nenhum arquivo enviado. Acesso assistido devolvido ao Admin OS.
- Retorno imediato ao slot b confirmado pelo health `26caaf923783790721a32a91d44051fceb66e71b`, às 19h10. Zero registros em `social_uploads` nesse ponto. Não houve perda de dados de upload.
- Correção **502a7469db2f237c02e40fef62782a59feeff43c** passa a organização autorizada ao gate do overview. Teste de regressão exercita o overview e a função real de allowlist para empresa permitida, excluída e flag desligada. **153 testes / 30 arquivos**, lint direcionado, build VPS com TypeScript/138 páginas e quatro cenários UI locais aprovados.

## Ativação corrigida confirmada

**502a7469 está ativa no slot a desde 19h20 BRT**, com a revisão anterior 26caaf92 mantida no b para retorno. Candidata e domínio passaram novamente: health com SHA exato, proteção das duas áreas, 401 nas quatro consultas sem sessão, 20 assets e Inngest autenticado/64 funções declaradas. Recibos: [candidata](evidencias/social-upload-20261128/candidate-502a7469.json), [domínio](evidencias/social-upload-20261128/public-502a7469.json), [ACL/RLS](evidencias/social-upload-20261128/database-access.json) e [UI simulada](evidencias/social-upload-20261128/ui-regression-502a7469.json).

Reconferência real após ativação, às 19h21–19h22:

- **Pizzaria Macedo&Dias:** upload convencional de 100 MB/10 minutos, botão habilitado e biblioteca existente preservada. Falha de “0 MB” corrigida.
- **Buffalo Mass:** upload retomável habilitado, 250 MB/60 minutos condicionados à validação. Sessão assistida Luna identificada; nenhum arquivo enviado.
- **ConnectyHub Interno/admin:** upload retomável habilitado com o mesmo limite comercial de 250 MB. Sessão administrativa restaurada ao fim.

Registro do SDK atualizado pelo endpoint PUT existente, sem disparar eventos de negócio, após confirmar destino Inngest self-hosted e modo produção. Resposta `Successfully registered`, `modified=true`; banco do agendador confirmou **64 funções ativas**, incluindo `connectyhub-connectyhub-social-uploads`, sem erro da aplicação. Execução com um arquivo real ainda pendente da franquia R2.

Execuções automáticas das **19h23 e 19h24 BRT** concluídas com resultado de negócio `cleanup.checked=0` e `validation.pending=0`, conferido no histórico do Inngest. Isso comprova agendamento, chamada da aplicação publicada e leitura da fila vazia; **não comprova transferência R2, processamento de vídeo nem heartbeat de uma execução longa através do proxy**.

## Histórico: bloqueio inicial do teste com armazenamento

A consulta inicial somente leitura de métricas R2 respondeu HTTP 200 com erro GraphQL `authz` / `not authorized for that account`. Após o proprietário informar login concluído, a sessão autenticada foi localizada no perfil Chrome connectyhub02. Nenhuma permissão foi ampliada.

**Conferência real de faturamento em 28/11:** período 13/11–13/12, uso observado 13/11–28/11. R2 Data Storage informa **16,68 GB-mês totais**, primeiros **10 GB-mês incluídos**, **7 GB-mês faturáveis** e **US$ 0,11**. Operações de classe A: 4,08 mil de 1 milhão incluído; classe B: 5,65 mil de 10 milhões incluídos; ambas com custo zero. O overview mostra 36,38 GB armazenados atualmente: 483,8 MB no bucket privado e 35,89 GB em connectyhub02. Diferenças pequenas entre contadores de operações do overview e faturamento refletem os snapshots apresentados; não foram tratadas como consumo do teste.

**Franquia de armazenamento excedida**, portanto o teste não satisfaz a condição de ausência de custo adicional. Nenhum upload executado. Solicitada decisão do proprietário sobre até US$ 0,10 adicionais exclusivamente para os testes sintéticos; teto proposto não é custo já autorizado nem previsão de cobrança. O login deixou de ser bloqueio. Produção reconferida saudável em 502a7469 e tabela `social_uploads` ainda com zero registros. Recibo da leitura: [faturamento R2](evidencias/social-upload-20261128/r2-billing-observed.json).

Arquivo sintético preparado localmente: 253.170.529 bytes (241,44 MiB), MP4 H.264, 640×360, 30 fps, 20 minutos, sem áudio; SHA-256 `99bb49fe38bf02fe23b4d22d1027f2d3e55dbe2a26e9e32ac94a9c69eb1569a3`. **Não enviado ao R2**. O ensaio anterior de 1,89 GiB/60 minutos em disco não substitui esse fluxo completo.

Naquele momento faltavam autorização de custo e E2E com R2 nos dois painéis; ambos foram resolvidos na rodada descrita no início deste relatório. Sessão comum de cliente e execução acima de 120 s pelo Inngest continuam sem essa cobertura. Não marcar o projeto integral concluído.

Pendências externas mantidas: Meta insights não submetidos, TikTok em análise e leitura de vídeos pendente, YouTube Analytics/consentimento pendentes. Nenhuma nova submissão ou alteração de escopo feita. Vínculo manual de importados, suporte Facebook convencional e métricas avançadas continuam etapas do plano.

Evidências de servidor em `/opt/connectyhub/validation/social-upload-20261128-d0284b01/`; recibos públicos sanitizados ficam em `docs/evidencias/social-upload-20261128/`. O aviso local precede eventual videochamada; contato segue com Max. Nenhuma chamada iniciada.
