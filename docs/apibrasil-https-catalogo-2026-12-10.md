# APIBrasil HTTPS e catálogo — 10/12/2026

## Escopo implementado

Os quatro conectores existentes (CEP com IBGE, FIPE por placa, cadastro público de CNPJ e conferência dos dados fornecidos pelo titular) passam a usar a API HTTPS diretamente. Destinos e tipos de consulta são fixos, a credencial fica no servidor e o identificador persistido da solicitação acompanha o envio. Não há repetição automática de chamadas ambíguas.

Saldo do fornecedor é consultado em `/api/v2/balance`, com cache de 60 segundos. O gateway real responde HTTP 402 e saldo zero quando a conta está vazia; isso não é interpretado como credencial inválida. Rejeições definitivas sem cobrança liberam a reserva, enquanto respostas incertas continuam aguardando conferência.

O diagnóstico administrativo usa somente quatro amostras fixas com `homolog: true`. Registra status, horário e motivo sanitizado, sem resultados pessoais nem token. A migration 0279 adiciona `connection_check` às políticas, sem alterar habilitação, orçamento, planos ou saldo.

O catálogo ganhou cards com ícones, efeitos de interação, filtros, paginação e modal de detalhes acessível. Saldo insuficiente, ausência do serviço no pacote e indisponibilidade operacional têm mensagens distintas. Fornecedores e custos internos continuam ausentes da resposta pública.

## Evidências externas

Cadastro PJ da APIBrasil preenchido e salvo com dados do documento fornecido pelo usuário; valores conferidos após recarregar a tela. Contatos existentes preservados. Nenhum documento ou dado fiscal foi copiado para este relatório.

Após salvar o cadastro, as quatro rotas responderam HTTP 200 em homologação, com custo informado zero. CNPJ deixou de retornar a recusa de acesso PJ. A conta continuou com saldo R$ 0,00. Nenhuma recarga ou consulta real paga foi realizada.

## Limites e pendências

O inventário tem 648 produtos; quatro têm conectores implementados. Os demais 644 não se tornam executáveis por importar documentação, ajustar preço ou cadastrar uma credencial. Assinaturas, comunicação e consultas com contratos de resposta distintos exigem implementação própria. O catálogo distingue os itens ainda sem execução.

Conferência cadastral retorna correspondência dos dados informados pelo titular. Não revela outros cadastros nem comprova posse atual de telefone. Não há conclusão automática de capacidade financeira.

As políticas dos quatro serviços pagos e seus pacotes permanecem na configuração anterior. Consulta real depende de saldo, habilitação, orçamento e acesso do cliente. Homologação não comprova cobrança, resultado real ou venda concluída.

## Verificação local

65 testes passaram: contratos de resposta, ausência de dados internos, persistência de idempotência, rejeição sem cobrança, saldo, homologação e fluxos de lançamento. TypeScript (`--noEmit --incremental false`) e ESLint passaram. Filtros e modal conferidos em desktop e largura de 390 px, em prévia com dados fictícios; isso não é evidência de consulta externa.

Migration 0279 aplicada em transação após backup do schema e ensaio com rollback. Comparação das 12 políticas confirmou que nenhum valor anterior foi alterado. Publicada na release conjunta `28759a21a9e54f00e74c584cbc0e4b47d315681f`, que incorpora `14a03b00` e as mudanças da loja/seleção de empresa. Ativa em a/3130; fallback `057b8509` preservado em b/3131. Health público, páginas, 20 assets, endpoints protegidos e Inngest autenticado/71 funções passaram. Catálogo público: 657 itens, 9 executáveis, motivos de disponibilidade em todos, sem campos de fornecedor/custo. Painel do cliente conferido ao vivo: cards, filtro, modal, motivo de integração pendente e saldo de 1.000 créditos preservado. Nenhuma consulta executada nesse painel. O botão de diagnóstico administrativo não foi acionado em produção: a sessão aberta estava autenticada como cliente, e o admin recusou o acesso corretamente. Os quatro testes externos de homologação foram feitos pela verificação operacional independente; não afirmar que o novo botão administrativo foi homologado ponta a ponta. O texto antigo da manutenção ainda menciona MCP e precisa ser alinhado em próxima revisão de interface.
