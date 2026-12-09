# Consultas — fornecedores mantidos e retirados

Decisão de 09/12/2026: manter APIBrasil, SerpApi, BrasilAPI, ViaCEP e validações locais. Retirar BigDataCorp, Twilio Lookup, ZeroBounce e Serpro apenas do produto Consultas e Pesquisa. Nenhuma mudança nos fornecedores de outros módulos.

## Implementação

Catálogo, documentação OpenAPI, pacotes, painel de cliente, agentes, configuração de operação e Sala de Manutenção passam a oferecer somente as fontes mantidas. O catálogo unificado passa de 661 para 657 itens; serviços conectados/documentados passam de 17 para 13 (nove anteriormente disponíveis e quatro conectores APIBrasil desabilitados).

A decisão não amplia SerpApi: permanece uma página de resultados orgânicos do Google, usando o conector e a franquia existentes. Recursos como Maps, avaliações, notícias, Shopping e outros mecanismos não foram implementados nesta etapa. Nenhuma recarga ou assinatura foi contratada.

Migration 0268 desabilita cinco políticas retiradas e impede sua reativação e novas reservas de fornecedor. Ofertas futuras deixam de selecionar serviços retirados; snapshots de compras, contratos, carteiras, entitlements e históricos são preservados. Definições históricas são mantidas somente para conciliação; execuções rejeitam serviços retirados antes de rede ou débito. Credenciais cifradas permanecem armazenadas, mas saem dos campos configuráveis e não são carregadas para consultas.

Textos legados da página comercial foram alinhados à projeção do cliente: nomes de serviço sem fornecedor, destaque genérico de pesquisa web e descrição de CEP corrigida.

## Verificação

Testes de catálogo, retirada, ausência de dispatch, cofre, APIBrasil, APIs, planos e banco executados. Migration ensaiada na VPS com ROLLBACK; saldo 1.000 e reserva zero preservados, nenhuma oferta precisou de alteração. Publicação e resultados finais serão registrados no estado operacional.
