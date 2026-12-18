# Revisão do Threads e do catálogo em 18/12/2026

O [rascunho 1149522367949003](https://developers.facebook.com/apps/1002348522666389/app-review/submissions/?submission_id=1149522367949003&business_id=293619797157346) contém quatro novas permissões. Não há confirmação de envio à Meta. As permissões de leitura de métricas do Facebook e do Instagram foram aprovadas na submissão anterior.

## Condições verificadas

- O portal exigiu demonstração do início ao fim, incluindo o consentimento OAuth, em cada pedido. Os testes da API não substituem o vídeo.
- Apenas a empresa interna está habilitada para o Threads. No código da versão publicada em 18/12, a conta restrita da avaliação anterior não acessa o fluxo de publicação do Threads nem o endpoint de medição e catálogo. Verificar o acesso isolado antes da entrega. Preservar as restrições da conta usada para avaliar Facebook e Instagram.
- Em 18/12, a conexão oficial do WhatsApp da empresa de revisão não tinha a permissão de catálogo nem vínculo com um catálogo. Confirmar no Commerce Manager o catálogo de testes da organização e a associação ao WhatsApp Business. Usar apenas dados e produtos de demonstração.
- A sessão de uma empresa cliente não pode ser usada para o vídeo ou para autorizar uma conexão interna. Não expor credenciais, conversas, códigos ou nomes de clientes no vídeo.

## Gravação do Threads

1. Exibir a URL da ConnectyHub e o painel de teste. Abrir Contas conectadas, escolher Threads e mostrar a tela de permissão. Retornar à plataforma e mostrar o perfil conectado. Essa parte comprova `threads_basic`.
2. Em Publicações, criar um vídeo, escolher somente o perfil Threads de teste, conferir a legenda, prévia e destino. A integração atual envia vídeo com legenda. Obter aprovação do responsável para o conteúdo público antes de publicar.
3. Mostrar o processamento e a confirmação na ConnectyHub. Abrir o link da publicação e confirmar o perfil e vídeo no Threads. Essa parte comprova `threads_content_publish`.
4. Mostrar a análise por rede da publicação, destacando as métricas reais. Se o vídeo for recente demais, abrir um vídeo anterior do mesmo perfil e identificar a troca. Essa parte comprova `threads_manage_insights`.
5. Confirmar a presença do fluxo de autorização e da funcionalidade em cada arquivo anexado. A gravação do TikTok e a demonstração anterior de métricas de Facebook e Instagram não comprovam estes recursos.

## Gravação do catálogo

1. Abrir o painel cliente isolado. Em Chat Meta, conectar a conta oficial de teste e mostrar a autorização do catálogo e o retorno à ConnectyHub.
2. Abrir **Medição e catálogo** e **Catálogo do WhatsApp**. Listar os catálogos da conta e vincular o catálogo de teste.
3. Exibir um produto de demonstração e atualizar um atributo verificável, como a descrição. Salvar, aguardar o processamento e atualizar a lista. Conferir o mesmo SKU e o valor atualizado no Commerce Manager. Não editar inventário em uso por clientes.
4. Anexar a demonstração completa ao pedido de `catalog_management`.

## Fechamento

Conferir as declarações de uso das permissões novas e renovadas, os processadores de dados e as instruções de acesso. Verificar o caminho com o mesmo nível de permissão do revisor. Só registrar envio quando o portal exibir confirmação e estado de análise. Manter os pilotos restritos até a decisão da Meta.
