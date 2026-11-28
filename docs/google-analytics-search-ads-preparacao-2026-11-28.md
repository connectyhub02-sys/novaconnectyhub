# Analytics, Search Console e Ads — preparação de 28/11/2026

Pedido do titular: conferir pendências e preparar a operação própria e as empresas clientes, sem campanhas, anúncios ou gastos. A revisão OAuth de Merchant/GTM e o interesse AFP permanecem separados.

## Evidência externa

Consulta autenticada da organização interna `c5b8e371-b60d-4a17-94da-0a93e69a285d`, em 28/11:

- GA4 `478860449`, fluxo `10288620382`, ID `G-MN9Q0V72D7`, URL da ConnectyHub. O relatório do fluxo retornou **35 page_view** nos últimos 30 dias e **zero sign_up**; também há session_start, first_visit e user_engagement. Coleta de navegação confirmada, conversão de cadastro não confirmada.
- Nenhum `googleAdsLink` retornado para essa propriedade. Vínculo é opcional para os relatórios independentes. A concessão `analytics.readonly` não permite criá-lo.
- Search Console: `https://www.connectyhub.com.br/` com acesso de proprietário. Inspeção da raiz: **PASS / Enviada e indexada**, canonical Google igual à URL própria, último rastreamento **20/11/2026 02:45:35 UTC**. Não significa que todas as páginas ou lojas estejam indexadas.
- Sitemap `https://www.connectyhub.com.br/sitemap.xml`: cadastrado, zero erros/avisos, última leitura 21/11. A contagem legada `indexed=0` do sitemap não foi tomada como prova de ausência no índice; a inspeção confirmou a raiz.
- Ads anunciante **2011480762**, ENABLED, conversões próprias, tag **AW-18585646946**, nenhuma campanha. Preparada e lida novamente a ação **7921645902**, categoria SIGNUP, nome determinístico por organização, status ENABLED, **primaryForGoal=false**, contagem ONE_PER_CLICK, valor padrão zero. Rótulo obtido do snippet retornado pelo Google e guardado na conexão da própria operação. Nenhum evento foi enviado e nenhuma tag foi instalada.
- O comando de criação é exclusivamente `conversionActions:mutate`. Nenhuma escrita de campanha, orçamento, faturamento, meta de campanha ou publicação de anúncio. Um cabeçalho developer-token vazio retornou erro; a chamada correta o omite quando ausente, conforme já faz o código do aplicativo.

## Implementação

- Central Google compartilhada por admin/cliente ganhou diagnóstico independente de propriedade, fluxo, URL, eventos recebidos, vínculo GA/Ads, propriedade Search, inspeção, sitemaps, conta Ads, campanhas e conversões. Uma falha em um serviço não apaga a evidência dos demais. Consulta sem campanhas é válida; não gera nota de desempenho.
- Relatórios administrativos de Analytics e Search passam a respeitar a conta e propriedade escolhidas na **Central Google da operação interna**. O leitor legado só é usado se essa operação ainda não tiver conexão OAuth. Revogação ou falha não faz fallback silencioso; cliente nunca usa a credencial da plataforma.
- Gestor pode optar por preparar ação secundária de **pedido iniciado** da própria loja, com `BEGIN_CHECKOUT`; não é venda paga. A preparação requer confirmação da conta selecionada, reconcilia tentativas interrompidas pelo nome exclusivo no Google e não repete criação indiscriminadamente. Administradoras, contas inativas e conversões geridas por outra conta não são alteradas.
- ID/rótulo vêm do snippet real, extraindo apenas identificadores; HTML nunca é executado. A configuração é persistida sob a organização autorizada, com comparação de versão para não sobrescrever mudança concorrente de conexão. Trocar conta invalida a preparação anterior no diagnóstico.
- Importação dos IDs para a tag da loja é explícita. Salvar/instalar continua opção do gestor; o visitante mantém consentimento. Nenhuma empresa cliente teve configuração modificada por esta rodada.
- Medição própria de cadastro preparada com ativação independente (`platform_signup_measurement`, desligada por padrão). O cliente recém-cadastrado só recebe a escolha se o banco confirmar conclusão nos últimos 30 minutos; contas antigas, incompletas e administradores são excluídos. Após consentimento individual, um documento de medição separado envia apenas a conversão com URL pública fixa e identificador HMAC do evento, sem campos da conta. A identificação estável e a escolha local evitam reenvios; o Ads recebe `transaction_id` para deduplicação. O script Google só é carregado após consentimento explícito do documento pai. A desativação local independe da renovação do token Google. Não foi ativada nem homologada com cadastro real nesta rodada.

## Limites e próximos passos

1. **Conversão própria:** ação e caminho de envio preparados, medição desligada. Pendente ativação opcional e piloto de cadastro real com consentimento, seguido de validação do recebimento/atribuição Google. Não representar ação criada ou testes como conversão observada. Esse caminho envia uma conversão Ads, não evento sign_up ao GA4; o Analytics da raiz continua com seu carregador existente e consentimento, sem medir navegação privada do painel.
2. **Cliente:** fluxo de leitura/preparação/importação coberto por testes; precisa de piloto com login real do gestor, propriedade/fluxo/conta próprios, consentimento e evento real de checkout. Não disparar eventos artificiais de compra ou lead para preencher métricas.
3. **Analytics:** criação de propriedades/fluxos e vínculo com Ads exigem `analytics.edit`, fora dos grants atuais. Não ampliados nesta rodada, nem alterado o pedido Merchant/GTM em análise. Cliente com ativos existentes pode selecioná-los/importar o G-; cliente sem ativos ainda precisa da configuração Google.
4. **Search:** criação de propriedade e envio de sitemap exigem `webmasters`, e comprovação de titularidade é uma etapa distinta. A concessão atual é `webmasters.readonly`. Não foi implementada emissão automática de propriedade/verificação para subpastas das lojas; não conceder a um cliente controle da raiz compartilhada. Cadastro de sitemap não garante indexação ou ranking.
5. **Ads:** campanhas e gastos continuam desligados. Sem campanha, não há atribuição paga a homologar. Ação secundária preparada não altera a otimização padrão, mas também não prova que a tag disparou.

## Validação e publicação

65 testes relevantes aprovados antes da publicação: autorização por empresa e função, seleção concorrente, reuso/reconciliação da ação, sem mutações em contas inadequadas, falhas parciais, ausência de atividade, seleção própria do admin, leitura de clientes e privacidade da tag. Tipos e lint aprovados, build de 136 páginas. Diagnóstico novo executado com sucesso contra Google real antes do deploy.

Release **26caaf923783790721a32a91d44051fceb66e71b** publicada no slot b às **15h19 BRT**, em 28/11/2026; c85fc5b preservada no a para rollback. Sem migration. Smoke candidata e público confirmou 34 rotas, 25 assets, SHA e Inngest autenticado/63 funções. A configuração do proxy aplica o CSP de checkout somente às rotas de checkout; não sobrescreve o CSP próprio do documento de medição.

UI autenticada real confirmou a Central com todos os diagnósticos, ação preparada e medição de cadastro **desligada**. Analytics exibiu 14 usuários/31 sessões na janela de 30 dias; Search exibiu 22 impressões/1 clique; Ads mostrou conectado, sem atividade e sem nota artificial. O cartão legado de rastreamento ainda indica conversão pendente porque a instalação/medição está desligada; a ação criada aparece na tabela e na Central. Nenhum piloto real de cliente ou envio de conversão foi feito. Nenhuma campanha ou gasto ativado.

Fontes oficiais: [criação e leitura de conversões](https://developers.google.com/google-ads/api/docs/conversions/getting-started), [criação de fluxo GA4](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/properties.dataStreams/create), [cadastro de propriedade Search Console](https://developers.google.com/webmaster-tools/v1/sites/add), [envio de sitemap](https://developers.google.com/webmaster-tools/v1/sitemaps/submit), [migração de developer tokens](https://developers.google.com/google-ads/api/docs/api-policy/developer-token).
