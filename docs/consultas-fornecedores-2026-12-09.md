# Consultas — fornecedores mantidos e retirados

Decisão de 09/12/2026: manter APIBrasil, SerpApi, BrasilAPI, ViaCEP e validações locais. Retirar BigDataCorp, Twilio Lookup, ZeroBounce e Serpro apenas do produto Consultas e Pesquisa. Nenhuma mudança nos fornecedores de outros módulos.

## Implementação

Catálogo, documentação OpenAPI, pacotes, painel de cliente, agentes, configuração de operação e Sala de Manutenção passam a oferecer somente as fontes mantidas. O catálogo unificado passa de 661 para 657 itens; serviços conectados/documentados passam de 17 para 13 (nove anteriormente disponíveis e quatro conectores APIBrasil desabilitados).

A decisão não amplia SerpApi: permanece uma página de resultados orgânicos do Google, usando o conector e a franquia existentes. Recursos como Maps, avaliações, notícias, Shopping e outros mecanismos não foram implementados nesta etapa. Nenhuma recarga ou assinatura foi contratada.

Migration 0269 desabilita cinco políticas retiradas e impede sua reativação e novas reservas de fornecedor. Ofertas futuras deixam de selecionar serviços retirados; snapshots de compras, contratos, carteiras, entitlements e históricos são preservados. Definições históricas são mantidas somente para conciliação; execuções rejeitam serviços retirados antes de rede ou débito. Credenciais cifradas permanecem armazenadas, mas saem dos campos configuráveis e não são carregadas para consultas.

Textos legados da página comercial foram alinhados à projeção do cliente: nomes de serviço sem fornecedor, destaque genérico de pesquisa web e descrição de CEP corrigida.

## Verificação

76 testes distintos de consultas, manutenção e regressão Meta aprovados; ESLint, TypeScript e build de produção com 162 páginas passaram. Migration 0269 ensaiada com ROLLBACK, aplicada e registrada; saldo 1.000 e reserva zero preservados, nenhuma oferta precisou de alteração. Backup privado em `/opt/connectyhub/app/backups/provider-retirement-20261209T200757Z`.

Release `1e2c09f1b3c44689229bfde34ac90554b7084d84` publicada no slot b/3131, preservando as listas Meta de `d326f5c4` no código e no fallback a/3130. Smokes candidata e público confirmaram 657 itens, 13 serviços, nove disponíveis, ausência de fontes retiradas, pesquisa web preservada, preços privados protegidos, cinco OpenAPI, 20 assets e 71 funções Inngest autenticadas.

Painel de cliente observado em produção com filtro de nove disponíveis, busca web por 79 créditos e saldo de consulta 1.000. A sessão disponível estava como cliente, portanto o administrativo final não foi conferido visualmente após a publicação. Nenhuma consulta externa, mensagem, pagamento, recarga ou assinatura realizada nesta etapa. Os quatro conectores APIBrasil continuam desativados; 644 itens restantes são inventário sem conector.
