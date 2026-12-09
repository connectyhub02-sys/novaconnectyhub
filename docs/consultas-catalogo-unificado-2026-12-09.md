# Consultas — catálogo unificado em Planos

Implementação autorizada pelo titular em 09/12/2026. Centraliza a configuração em Admin → Planos → Consultas e Pesquisa, sem ativar fornecedores, mudar preços já cadastrados, comprar créditos ou executar pesquisas pagas.

## Comportamento

- Fornecedores e serviços: catálogo completo, busca, categorias, detalhes, referência externa, custo contratado e operação, venda em reais, créditos calculados, contribuição e margem estimadas, pacotes associados, sandbox e uso interno real quando disponível.
- Pacotes de créditos preserva seleção de serviços, valores, descontos e snapshots contratados. Consumo e custos incorpora os controles da antiga administração: saldos, limites, credenciais, franquia, conciliação e uso das fontes. /admin/consultas redireciona para a área em Planos; menu antigo removido.
- O cliente recebe um único catálogo com grupos, categoria, disponibilidade, busca, descrição e tarifa em créditos. Custos, fornecedor e links de documentação do fornecedor não fazem parte da projeção pública. Códigos técnicos existentes são preservados por compatibilidade. O catálogo reutilizado na página comercial e documentação usa a mesma projeção sem marca de fornecedor; textos legados fora desse catálogo ainda precisam de revisão editorial.
- 648 produtos do inventário mais 13 serviços anteriores, sem duplicar os quatro conectores APIBrasil: 661 itens. Inventário permanece em preparação; precificar não cria um conector nem concede permissões. Preços ainda não configurados usam a sugestão anterior onde há custo e unidade por consulta conhecidos, claramente como prévia. Assinaturas e unidade desconhecida exigem preço próprio.
- 1 crédito = R$ 0,01 nominal; o preço por serviço define consumo, não a quantidade de créditos concedida numa compra. Contribuição estimada = venda − fornecedor − operação; não inclui taxas, tributos, custos fixos ou descontos de pacotes. Margem-alvo é sugestão editável, não trava fixa de 50%.

## Persistência e isolamento

Migration 0267 adiciona intelligence_catalog_prices (RLS, acesso somente service_role), gravação transacional auditada por administrador e controle de versão para catálogo, tarifa e política. Serviços conectados atualizam a mesma tarifa consumida por painel/API/agentes e o custo usado na reserva do fornecedor. Inventário salva apenas proposta, sem adicionar tarifas executáveis.

São retiradas as duas travas fixas de 50% da migration 0266. Permanecem orçamento, saldo, credencial, disponibilidade, proteção de valor dos pacotes e pausa por divergência de custo. Políticas não editam mais custos: o editor de serviço é a origem dessa configuração. Histórico e saldos não são reescritos.

Uso interno só aceita administrador real, confere origem, valida entrada e autorização, resolve organização própria do operador (não a conta impersonada), usa idempotência, limite de requisições e orçamento global do fornecedor. Canal admin_internal registra custo e resultado cifrado, sem carteira ou venda. Resultado incerto mantém reserva e tem conciliação específica; nova tentativa não repete a chamada.

## Verificação

63 testes de catálogo/admin, banco, gateway, produto, adaptadores e regressão das campanhas Meta passaram; depois da proteção final de histórico, 23 testes de catálogo/admin e lançamento foram repetidos com sucesso. Incluem migração PostgreSQL em PGlite, preços abaixo da antiga margem fixa, conflitos de edição, falta de autorização, inventário sem execução, uso interno sem débito e repetição de chamada incerta. ESLint e TypeScript passaram. Prévia local com componentes reais e dados simulados: salvar preço, conversão 8,50 → 850 créditos, filtro de disponibilidade, desktop 1440 e celular 390, sem transbordamento horizontal. Capturas em tmp/catalog-*.png (locais, não versionadas).

Publicado em d9268bf3, slot b/3131, com migration 0267 aplicada. Build final, smoke candidato/público e inspeção administrativa autenticada aprovados; detalhes e limites registrados no estado operacional. Nenhuma consulta externa foi executada nos testes de UI ou banco.
