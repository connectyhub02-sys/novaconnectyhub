# Serviços Google opcionais — 28/11/2026

Pedido de Magno: oferecer Merchant Center, AdSense e Tag Manager no administrativo e aos clientes, com configuração assistida. Cada operação escolhe o serviço. Permissão OAuth não ativa anúncios, tags, publicação ou sincronização. AdSense permanece sem anúncios na ConnectyHub; não instalar automaticamente.

## Implementação em validação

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

Código e testes não comprovam aprovação, sincronização real, receita ou publicação de tags. Publicação desta revisão, migration no destino, concessão OAuth administrativa e descoberta real dos serviços ainda em andamento neste registro. Nenhum anúncio/campanha/gasto iniciado.
