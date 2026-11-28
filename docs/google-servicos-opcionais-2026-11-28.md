# Serviços Google opcionais — 28/11/2026

## Atualização após conexão real

Merchant 5919581629 e Tag Manager 6408796632 estão selecionados no painel e confirmados na API/banco. Registro do projeto na Merchant API concluído. Quatro grants GTM concedidos pelo titular, termos da conta aceitos com autorização expressa. Contêiner inicial GTM-PHBHHSZP criado vazio e sem instalação no site. Dez escopos totais preservam Ads 2011480762 e serviços anteriores; AdSense ainda não autorizado. Automação Merchant desligada e nenhuma tag/anúncio instalado nesta etapa.

Produção atual: 93c4b7d97fae1355ea21b3043957f94b57fb6675 no slot a; corrigido bootstrap do registro Merchant e mensagem GCP_NOT_REGISTERED. 18 testes adicionais de validação desta correção, tipos/lint/build e smoke candidata/público aprovados. Os registros abaixo descrevem a implantação inicial e devem ser lidos com esta atualização.

Ainda faltam vídeo obrigatório e envio/aprovação da revisão dos escopos sensíveis, homologação de operações de catálogo/tags e implementação/aprovação da monetização no domínio compartilhado. Grants e conexão não significam publicação ou instalação. AdSense segue opcional e desligado na operação própria.

Pedido de Magno: oferecer Merchant Center, AdSense e Tag Manager no administrativo e aos clientes, com configuração assistida. Cada operação escolhe o serviço. Permissão OAuth não ativa anúncios, tags, publicação ou sincronização. AdSense permanece sem anúncios na ConnectyHub; não instalar automaticamente.

## Implementação publicada

- OAuth incremental por serviço preserva permissões anteriores e seleção Ads. Merchant e GTM sensíveis bloqueados para clientes até verificação; piloto restrito à operação interna. Variáveis GOOGLE_MERCHANT_OAUTH_VERIFIED e GOOGLE_TAGMANAGER_OAUTH_VERIFIED somente após aprovação real. AdSense readonly não confidencial no Cloud.
- Contas e configurações separadas por organização, acesso somente a gestores; tokens no cofre existente. Migration 0230 contém configuração, recibos e reserva concorrente com RLS e RPC exclusiva service_role.
- Merchant: seleção, diagnóstico de site/produtos/frete/devoluções, fonte API dedicada, envio/preço/estoque, remoção somente de produtos com recibo desta operação. Lotes de oito, rotação contra bloqueio por erros, renovação semanal e fila opcional. Produtos com variações ou campos obrigatórios incompletos ficam pendentes. Site do cliente deve corresponder à loja; não reivindicar domínio compartilhado para cliente.
- Registro do projeto Merchant é uma etapa administrativa única, dependente de conta Merchant própria, administrador e site verificado. Frete, devoluções e exceções de identificação precisam refletir o negócio real.
- AdSense: contas/sites e estado de aprovação, relatórios diários por domínio (receita estimada, páginas, impressões, cliques, RPM, CTR), código oficial como texto. Não instala anúncios. Monetização de lojas no domínio compartilhado depende de uma arquitetura AdSense for Platforms/aprovação específica, ainda pendente; não há botão que simule anúncios ativos.
- GTM: contêiner dedicado, tags Google e consentimento, versão com fingerprint, revisão antes da publicação. Instalação opcional dos IDs na loja, nunca JavaScript livre de terceiros no domínio compartilhado. A instalação da raiz administrativa continua separada da medição existente da plataforma.
- Desativar interrompe automação e tags instaladas pela integração; preserva produtos/versões externos. Código colocado num site externo deve ser removido nesse site.

## Google Cloud observado

Projeto gen-lang-client-0089240657: Merchant API, AdSense Management API e Tag Manager API ativadas. Termos Tag Manager aprovados por Magno e ativação confirmada no console. Seis escopos adicionais salvos com autorização explícita: content, adsense.readonly, tagmanager.readonly, tagmanager.edit.containers, tagmanager.edit.containerversions, tagmanager.publish. Cinco sensíveis ainda não verificados; antigos escopos verificados preservados. Justificativa salva. Vídeo de demonstração exigido pela Central de verificação ainda não fornecido, revisão não enviada.

## Limites de evidência

Release **f6708ee7752171a353e1488c5d5fde810dcb913e**, slot b, publicada em 28/11 às 11h51 BRT. Anterior 5185712d56e031ede8cea7ec6fda8baaf4545561 preservada no a. Migration 0230 aplicada e registrada após ensaio transacional; backup de esquema /var/backups/connectyhub/manual/pre-0230-20261128T143515Z-schema.sql, SHA-256 5404c4e735f80a4e59cceff776d40154ae7f8ff344d5026f336428ae90dbeaac.

39 testes em sete arquivos passaram; tipos, lint e build de 136 páginas aprovados. Smoke candidata e público: SHA, 30 rotas, 25 assets e GET Inngest assinado com 63 funções. PUT no endpoint existente do Inngest retornou Successfully registered/modified=true, registrando a função de sincronização na aplicação existente, sem criar outro app. Com zero automações habilitadas, nenhum envio de catálogo foi solicitado. Admin autenticado mostrou os três serviços opcionais, com autorização individual. Consulta real preservou Ads 2011480762 e os cinco escopos anteriores; os três novos serviços ainda sem grant e sem configuração/automação no banco. Não houve teste com cliente comum autenticado.

**Merchant próprio criado: 5919581629**, ConnectyHub, Brasil, venda online, sem loja física. Site www.connectyhub.com.br verificado e reivindicado. Endereço comercial salvo com autorização expressa de Magno; contato de suporte público configurado. Nenhum produto, fonte, campanha ou sincronização ativada. A autorização incremental do Merchant abriu confirmação de identidade por chave de acesso do Google; depende do titular. Depois serão necessários grant content, seleção da conta e registro do projeto na Merchant API. Código e testes não comprovam essa homologação externa.

Os planos atuais Start97/Pro247/Scale497 são mensais. Não foram transformados em produtos de Shopping nem foi inventada oferta anual. Para assinatura de software, a política Google exige pagamento antecipado de pelo menos 12 meses, em incrementos anuais, com preço integral e condições correspondentes: https://support.google.com/merchants/answer/7169130?hl=pt-BR .

**Pendências externas:** vídeo de demonstração e envio da revisão OAuth dos cinco escopos sensíveis; homologação real de Merchant e GTM, incluindo registro do projeto Merchant; concessão/descoberta AdSense se desejada; monetização no domínio compartilhado ainda sem implementação/aprovação específica. Sem anúncios AdSense na ConnectyHub, sem publicação GTM, campanha ou gasto. Não equivale à paridade integral Site Kit/Google for WooCommerce.
