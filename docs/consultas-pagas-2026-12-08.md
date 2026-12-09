# Expansão do catálogo de Consultas — 08/12/2026

## Implementado

Quatro serviços adicionais, com adaptadores HTTP reais, mas sem chamadas reais nesta entrega:

| Código | Fonte | Entrada / resultado |
| --- | --- | --- |
| br.phone.carrier | Twilio Lookup | Telefone brasileiro; operadora e tipo de linha |
| br.phone.identity_match | Twilio Lookup | Telefone, primeiro nome, restante do nome e endereço fornecidos pelo titular; CPF opcional; retorna correspondências, sem revelar dados pessoais associados |
| email.deliverability | ZeroBounce | E-mail; validade, MX e sinais de entregabilidade; sem dados auxiliares de pessoa |
| br.cpf.registration | Serpro Consulta CPF v3 | CPF, nascimento AAAA-MM-DD e nome informado; retorna situação cadastral e comparação exata do nome normalizado, sem divulgar o nome da base |

Painel Admin → Planos → Consultas e Pesquisa → Serviços pagos explica cada serviço, fonte e pendências. Tarifas iniciais de 25/199/49/99 créditos são propostas editáveis, não custos cotados nem ofertas ativas. Sala de Manutenção recebe Twilio Lookup, ZeroBounce e Serpro CPF, com segredos no cofre existente. Twilio usa dois controles de custo/orçamento separados. Custos externos permanecem nulos até contratação. Pacotes existentes não são alterados; novos serviços podem ser selecionados em rascunhos. A API/admin e trigger SQL impedem ativação de pacote pago sem disponibilidade/configuração; checkout confere enabled.

Catálogo público, painel, documentação/OpenAPI e seletor dos agentes mostram serviços em preparação; execução real bloqueada independentemente da franquia SerpApi. Nenhum fornecedor novo, assinatura, recarga ou compra foi ativado. Agentes só oferecem ferramentas disponíveis e incluídas no pacote; verificações pessoais exigem autorização e finalidade, sem ativação automática.

## Cobrança, limites e dados

Migration 0265 adiciona quatro políticas desabilitadas e quatro tarifas. Concessões manuais e compras legadas preservam os nove serviços anteriores; aquisição explícita de pacote com novos serviços acrescenta permissões. Não altera saldo ou condições existentes.

Timeout e resposta externa ambígua seguem conferência sem repetir a chamada. ZeroBounce unknown retorna resultado inconclusivo, débito zero e custo externo conciliado em zero. Serpro 200/206/404 são bilhetados; 404 retorna ausência de correspondência, com tarifa informada; falha de token não despacha consulta. URLs fixas, redirects bloqueados, limites de resposta, credenciais exclusivas do servidor. Cache desativado nesses novos serviços. Sandbox local é sintético; testes não comprovam acesso contratado.

Não há descoberta de CPF/endereço privado a partir do telefone, consulta de patrimônio, renda ou score financeiro. Comparação de cadastro não prova posse de telefone ou capacidade financeira. Dados extras retornados pelas fontes não são repassados nem armazenados no resultado. A comparação NationalId na Twilio depende de aprovação KYC; diferenças entre address_line_match e address_lines_match da documentação são normalizadas.

## Fontes conferidas

- https://www.twilio.com/docs/lookup/v2-api/line-type-intelligence
- https://www.twilio.com/docs/lookup/v2-api/identity-match
- https://www.twilio.com/en-us/user-authentication-identity/pricing/lookup — referência US$ 0,008 para operadora/tipo; não convertida automaticamente em custo contratado.
- https://www.zerobounce.net/docs/email-validation-api-quickstart/v2-validate-emails — POST, add-ons explicitamente desligados; custo conforme pacote contratado.
- https://apicenter.estaleiro.serpro.gov.br/documentacao/consulta-cpf/pt/consulta_cpf/
- https://apicenter.estaleiro.serpro.gov.br/documentacao/consulta-cpf/pt/quick_start/
- https://apicenter.estaleiro.serpro.gov.br/documentacao/consulta-cpf/pt/codigos_retorno/

## Evidências e pendências

171 testes selecionados passaram (170 na bateria e um teste adicional de bloqueio dos quatro serviços pela API); TypeScript e ESLint de todos os arquivos TypeScript alterados aprovados. Migration ensaiada com rollback e aplicada/registrada. Backup privado /opt/connectyhub/app/backups/intelligence-paid-20261209T021817Z. Conferência após aplicação: quatro fontes novas desabilitadas, custo desconhecido; zero plano ativo inclui serviços novos; carteira 1.000, reserva zero, nove permissões preservadas.

Publicado: release `1abbaa313e2cdb6c6a5e8e863afb7420afe7f6bb` em a/3130, fallback `7ff2cc39c4c4de7405317e787f429be0649104f0` em b/3131. Builds Docker/Next, smokes de candidata e HTTPS público aprovados: 13 serviços (nove disponíveis e quatro pagos bloqueados), cinco OpenAPI, autenticação privada, 20 assets e Inngest assinado com 71 funções. Suíte adicional de manutenção/Google: 14 testes aprovados. A versão final também classifica os três novos fornecedores na área Consultas e Pesquisa da manutenção e remove o teste genérico inadequado.

CUA autenticado em produção confirmou os quatro cartões, tarifas de referência e campos de credenciais na primeira versão publicada. A conferência visual posterior do filtro corrigido não foi concluída: o navegador perdeu a conexão com a aba. O mapeamento corrigido foi testado e a publicação final passou no smoke público; isso não substitui a revisão visual desse filtro.

Pendências externas: contratar fontes e confirmar uso integrado no produto, cadastrar chaves, informar custo em reais e limites, homologar com dados autorizados, então liberar fornecedor e selecionar serviços nos pacotes. Não houve homologação real nem gasto. A ativação global de fornecedor pago permanece false.
