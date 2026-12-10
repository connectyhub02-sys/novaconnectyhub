# APIBrasil: execução dos contratos revisados

## Escopo implementado

17 conectores HTTPS adicionais, com destinos fixos, validação de entrada, projeção explícita de saída e custo informado pelo fornecedor. O registro único alimenta painel do cliente, uso interno administrativo, API, OpenAPI e ferramentas dos agentes. Não há proxy genérico nem execução de um item apenas porque consta no inventário.

Os quatro conectores anteriores permanecem: CEP/IBGE, FIPE por placa, cadastro público CNPJ e comparação de dados informados pelo titular. Total: 21 contratos implementados entre os 648 produtos do inventário APIBrasil. Os outros 627 não estão integrados; não anunciar todo o portfólio como operacional. Busca reversa de dados privados, perfis financeiros/criminais pessoais e operações de comunicação/escrita não fazem parte desta entrega.

## Evidências de fornecedor

Em 10/12/2026, a partir da VPS e usando a credencial PJ do cofre, 15 novos contratos passaram com `homolog=true`, custo zero e resposta validada:

- Distância entre CEPs; frete ANTT (carga geral, composição veicular, sem retorno vazio/alto desempenho); endereço por coordenadas fornecidas; feriados nacionais; endereços postais; CEP com município IBGE; BIN de seis/oito dígitos.
- Sintegra estadual; Sintegra CCC; Simples Nacional; filiais; cadastro empresarial básico; ficha cadastral; Receita Federal PJ ao vivo; Suframa.

DDD e rastreamento retornaram HTTP 500 do fornecedor, com indicação de falha de comunicação e custo zero. Os conectores foram implementados, mas permanecem desabilitados. Não converter esses erros em sucesso sintético. Os quatro contratos anteriores foram conferidos novamente e passaram sem cobrança.

Saldo externo confirmado: R$ 0,00. Não houve recarga nem consulta real paga. Homologação não comprova conteúdo, latência ou cobrança em produção. O gateway efetivo achata o objeto `dados` em vários serviços; o parser aceita esse formato e o envelope documentado, sempre com os mesmos campos permitidos.

## Configuração e cobrança

Migration 0280 adiciona 17 tarifas e mapeia os 21 produtos ao catálogo, preservando edições existentes. Preços novos usam a referência pública, operação estimada de R$ 0,05, reserva de 12%, desconto máximo de 10% e contribuição-alvo de 50%; continuam editáveis no administrativo. Não equivalem a lucro líquido garantido.

19 políticas verificadas ficam habilitadas, com teto inicial por serviço de R$ 100/dia e R$ 1.000/mês, editável em Planos. Os dois erros externos ficam desabilitados. A consulta e o checkout continuam condicionados ao saldo externo, credencial, carteira e serviços contratados. Os três pacotes Dados em rascunho passam a ativos com os 19 serviços verificados, mantendo preços e créditos. Contratações anteriores, créditos e agentes não são alterados.

Sincronizar o catálogo verifica aumento do custo para todos os contratos mapeados; um custo superior ao configurado pausa o serviço. Não há repetição automática de despacho incerto. O cliente recebe somente os campos revisados, sem conta do fornecedor, custos internos, links de documentos ou registros pessoais adicionais. O diagnóstico administrativo permite conferir um serviço de cada vez com dados fixos e sem cobrança.

## Validação e publicação

123 testes focados passaram, incluindo pagamento confirmado, API autenticada, consulta no executor do painel, ferramenta de agente, repetição idempotente, custo externo e preservação da carteira de IA. Provas externas e simulação de cobrança são evidências separadas. Migration 0280 ensaiada com rollback e aplicada no banco da VPS, com backup e verificação de carteiras/ledger intactos. Release e31ee824 publicada em b/3131, fallback 28759a21 em a/3130. Build, TypeScript e ESLint passaram. Candidata e domínio público passaram nos testes de páginas, assets e Inngest. Os 17 contratos responderam pela API autenticada em sandbox no domínio público, com zero créditos; entrada inválida e chave revogada foram rejeitadas, e as chaves técnicas temporárias removidas. Painel do Ivan conferido: serviços novos presentes, saldo preservado e bloqueio operacional enquanto falta saldo externo. Formulários de distância e frete foram conferidos na prévia local. Não houve teste pago, nem ativação de agente de cliente. O modal de detalhes ainda exibe identificadores técnicos em alguns campos; os formulários têm rótulos traduzidos.
