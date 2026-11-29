# Arrastar vídeos e retenção de arquivos sociais — 29/11/2026

## Regra solicitada e comportamento

O proprietário pediu arrastar arquivos na área de upload e escolher se o criativo deve permanecer armazenado. O arquivo ocupa a cota desde o envio/reserva; a escolha de manter continua ocupando espaço. Sem essa escolha, a limpeza só fica elegível **24 horas após a última publicação confirmada em todos os destinos**, e nunca antes de 24 horas da seleção dessa política. O agendamento atual é executado pela fila da ConnectyHub no horário previsto: não equivale a um arquivo já entregue à rede.

Rascunhos, arquivos ainda não publicados, agendamentos futuros, falhas, resultados incertos e outra publicação que reutilize a mesma mídia preservam o arquivo e a cota. Cancelar uma pendência não é confirmação de entrega; nessa situação a rotina é conservadora. Usos em outros trabalhos de criativos também bloqueiam a limpeza. A exclusão mantém publicação, links externos e métricas, mas remove a cópia local e sua opção de reutilização. Não cancela planos de armazenamento nem gera estorno de mensalidade.

Arquivos antigos não foram cadastrados para exclusão. Os novos controles enviam uma escolha explícita; integrações antigas sem esse campo mantêm os arquivos. Imagens/vídeos do formulário Meta e vídeos do formulário multiplataforma compartilham o controle. No vídeo já selecionado, é possível alterar a opção enquanto ele estiver disponível. Após a limpeza, é necessário reenviar o arquivo para reutilizá-lo.

## Cloudflare e contabilização

Não foi instalada uma expiração global no bucket: ela apagaria também arquivos mantidos ou agendados. A ConnectyHub coordena a exclusão no R2 com recibos por rede e opção por arquivo. A documentação de [ciclo de vida do R2](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) informa que a remoção por lifecycle normalmente ocorre dentro de 24 horas após a expiração, podendo demorar mais; não é uma garantia de exclusão exata 24 horas após uma postagem.

O worker executa a cada cinco minutos, com bloqueio e recibo de exclusão. Ele verifica chave/empresa/tamanho, solicita DELETE ao R2 e exige HEAD 404 antes de liberar bytes e um arquivo na cota. Falha de rede ou de banco mantém a conciliação pendente; a repetição não desconta a cota duas vezes. O histórico de remoção permanece no banco. A disponibilidade no painel depende da atualização da consulta; objetos pequenos podem não mudar um contador arredondado em MB.

## Implementação e verificação

- Código `85441f47`; migração aditiva `0236_social_media_retention`, com tabela protegida, RPCs somente service_role e travas contra reutilização durante exclusão.
- Migração ensaiada com rollback; aplicada em 29/11 às 10h05 BRT após backup de schema em `/opt/connectyhub/app/backups/social-retention-20261129/schema-before-0236.sql.gz`. Confirmado zero arquivos antigos inscritos. Histórico `supabase_migrations.schema_migrations` registrado e conferido após verificar tabela, RLS e seis funções.
- 70 testes direcionados aprovados (incluindo Analytics e isolamento de credenciais) e um teste grande opt-in não executado. TypeScript e ESLint direcionado aprovados. SQL transacional cobre rascunho, agendamento, entrega parcial/incerta, prazo, reutilização, opção manter, isolamento de empresa, reserva concorrente, falha de exclusão, liberação única, histórico e imagem Meta referenciada por URL.
- Componente de drop testado para MP4, vários arquivos, arquivo não suportado, vazio e desabilitado. Prévia local admin confirmou a alternância da opção manter e o texto de armazenamento. A ferramenta de navegador não oferece dispatch de drag com arquivo por CDP; isso não foi tratado como teste real de arraste do Windows.

## Publicação e ensaio de armazenamento

Versão `1083e33c` ativada no slot b às 10h37 BRT. Build VPS/139 páginas; smoke público e candidato com quatro páginas protegidas/307, seis APIs/401, vinte assets/200 e Inngest autenticado/65 funções. Piloto continua duas empresas/250 MiB. Registro PUT Inngest confirmou Successfully registered.

Dois uploads reais de mídia sintética `connectyhub-teste-retencao-20261129.mp4`, 6.707 bytes cada, foram enviados pelo formulário do admin (ConnectyHub Interno) e biblioteca do cliente (Buffalo Mass/Luna, acesso administrativo assistido). Ambos chegaram a ready, com hash original e MP4/H264/720×1280/4 s sem áudio. No admin, a opção manter foi gravada e depois alterada para exclusão; no cliente, a escolha padrão de exclusão foi preservada. Nenhuma postagem, análise paga ou mensagem foi criada.

O teste real identificou escolha prematura no componente temporário antes de carregar capacidades de upload. Correção `9685a331` desabilita a escolha até os dados estarem prontos; quatro testes de regressão cobrem os estados de carregamento/indisponibilidade/disponibilidade. Versão final ativada no slot a/3130 às 10h52 BRT, com `1083e33c` no slot b para rollback. Build final/139 páginas, smoke candidato e público aprovados e registro Inngest confirmado. A escolha foi marcada, conferida e desmarcada após carregar a tela nos dois painéis autenticados; botão de upload habilitado. Nenhum novo arquivo ou rascunho foi criado nessa última conferência.

Às 13:45:00 UTC, a rotina automática atualizou checked_at dos dois registros e manteve available/due_at nulo, pois não havia publicação. Em seguida, o ensaio controlado marcou **somente os dois recibos sintéticos** para remoção, simulando a elegibilidade: não houve publicação real nem espera real de 24h. As condições de prazo e entrega foram testadas em SQL transacional com rollback.

A rotina real excluiu os dois objetos: HEAD 200 antes e 404 depois. A segunda execução não removeu nem descontou novamente. Cota interna voltou de 28.294.243 para 28.287.536 bytes e de 160 para 159 arquivos; Buffalo de 214.622.083 para 214.615.376 bytes e de 757 para 756 arquivos. Os números voltaram exatamente ao baseline anterior ao ensaio. As duas bibliotecas autenticadas deixaram de oferecer o arquivo removido e mantiveram o arquivo antigo do teste de interface. Contadores arredondados em MB podem aparentar não mudar.

Recibos: [upload](evidencias/retencao-20261129/uploaded.json) e [remoção](evidencias/retencao-20261129/removed.json). Capturas locais em `output/mobile-retencao-20261129`. Acesso assistido encerrado depois da conferência.
