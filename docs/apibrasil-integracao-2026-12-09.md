# APIBrasil — catálogo, MCP e lançamento comercial

Pedido: integrar o portfólio APIBrasil ao painel, aos agentes e à API ConnectyHub, com preços que cubram custos. Publicação autorizada; cartão e recarga são configurados pelo titular diretamente no fornecedor. Não há compra ou recarga automática feita pela ConnectyHub.

## Escopo entregue no código

- Snapshot oficial com 648 produtos, categorias, fontes, modalidade e custo observado. Admin → Planos → Consultas → Catálogo APIBrasil permite pesquisa, atualização de metadados e diagnóstico MCP sem consulta tarifada. Valores desconhecidos não viram zero; cinco assinaturas não são tratadas como consumo unitário.
- Cliente → Consultas → Portfólio, página comercial e documentação pública apresentam todo o inventário e distinguem produto catalogado, conector em configuração e serviço operacional. O inventário não implica que todos os 648 produtos sejam executáveis.
- Quatro conectores revisados: FIPE por placa, CEP/IBGE, cadastro público CNPJ e comparação cadastral autorizada. Os demais 644 produtos permanecem inventário: ainda exigem implementação dos parâmetros, retornos, permissões e cobrança. Não existe encaminhamento arbitrário do usuário/agente para qualquer ferramenta MCP.
- Chave `APIBRASIL_BEARER_TOKEN` no cofre criptografado da Sala de Manutenção, categoria Consultas. Não armazenar cartão ou senha do fornecedor. Serviços compartilham a credencial, mas possuem políticas de custo e limites separadas.
- MCP SSE com SDK oficial, destino fixo, sem redirecionamento para outro host, limite de resposta, timeout, sessão fechada após chamada e nenhuma repetição automática. `tools/list` verifica o transporte; não prova autenticação, saldo ou qualidade das respostas. Foram observadas 23 ferramentas; a descoberta é genérica, não uma ferramenta por produto.
- O gateway existente mantém autorização, carteira, idempotência, reserva, orçamento, limite por agente e retorno cifrado por organização. Executores não expõem credenciais, dados da conta do fornecedor ou dados privados de terceiros que apareçam no retorno bruto.
- `br.identity.match` compara nome/CPF fornecidos; o telefone é enviado na conferência, mas o resultado **não comprova posse atual da linha**. Retorno `phoneOwnership: not_verified`. Não exporta cadastros alternativos, cartões ou endereços particulares. FIPE não identifica proprietário e capital social não comprova capacidade de compra.

## Preço e margem

Hipóteses iniciais: R$ 0,05 de custo operacional por consulta, reserva de 12% da receita para taxas/tributos, contribuição de 50% após essa reserva, crédito vendido por pelo menos R$ 0,01 e desconto de consumo de no máximo 10%.

`créditos mínimos = teto((custo fornecedor + operação) / (0,01 × 0,90 × 0,38))`

| Serviço | Custo público de referência | Tarifa nominal | Créditos |
|---|---:|---:|---:|
| CEP/IBGE | R$ 0,04 | R$ 0,27 | 27 |
| CNPJ | R$ 0,04 | R$ 0,27 | 27 |
| FIPE por placa | R$ 0,06 | R$ 0,33 | 33 |
| Conferência cadastral | R$ 0,84 | R$ 2,61 | 261 |

Pacotes novos em rascunho, sem modificar compras existentes:

| Pacote | Valor | Créditos | Desconto de consumo |
|---|---:|---:|---:|
| Dados · Recarga | R$ 49 avulso | 4.900 | 0% |
| Dados · Profissional | R$ 199/mês | 19.900 | 5% |
| Dados · Escala | R$ 499/mês | 49.900 | 10% |

Não é promessa de lucro líquido: custos fixos, impostos efetivos, pagamento, reembolsos, créditos concedidos e alterações do fornecedor afetam o resultado. Administração pode aumentar tarifas e selecionar serviços dos pacotes; o banco rejeita tarifas/pacotes abaixo dos pisos definidos para APIBrasil. A hipótese de R$ 0,01 se refere aos novos pacotes; créditos antigos e concessões não representam receita nova. Carteira mista exige análise contábil do consumo real.

Custos confirmados são extraídos do retorno do fornecedor, incluindo vírgula decimal. Custo acima da reserva desabilita o serviço para futuras consultas. Atualizar o catálogo não altera tarifas aceitas e pausa conectores cujo preço público subiu ou desapareceu, até revisão. Consultas processadas dos quatro novos serviços são cobradas inclusive sem correspondência; resposta truncada, contraditória ou incerta fica para conciliação.

## Caminho para operação real

1. Titular cadastra token em Sala de Manutenção → Consultas → APIBrasil; conclui cadastro PJ quando exigido e configura saldo/recarga no fornecedor.
2. Testar MCP no catálogo administrativo. Esse teste não consome consulta, não autentica a conta e não valida resultados reais.
3. Conferir custos, parâmetros e retorno no modo homologação documentado do fornecedor; os testes locais usam respostas simuladas. CEP/IBGE não anuncia `homolog` no exemplo revisado, portanto não deve ser testado como gratuito por suposição.
4. Em Admin → Consultas, registrar limites e marcar configuração/homologação conferidas; habilitar cada serviço. Depois ativar o pacote desejado em Planos. Sem credencial/política válida, checkout permanece indisponível.
5. Cliente compra créditos; a confirmação de pagamento usa o fluxo existente. API própria usa `/quotes` e `/execute`; agente precisa de verificação opt-in e saldo. Não se oferece acesso direto à credencial APIBrasil.

Não foi criada exigência de uma licença adicional de revenda. Interpretações comerciais dos termos do fornecedor não foram transformadas em uma proibição automática. Cadastro, disponibilidade da conta, condições por serviço e homologação continuam verificações operacionais concretas.

## Fontes técnicas

- Catálogo: https://doc.apibrasil.io/apis.md
- FIPE: https://doc.apibrasil.io/apis/creditos/12ac7a9-ecaf-44b7-a765-99b6741f2dbc.md
- CEP: https://doc.apibrasil.io/apis/creditos/18278ca2-3601-4439-8ccb-73ba662282f.md
- CNPJ: https://doc.apibrasil.io/apis/creditos/116132f2-77cb-47e9-b818-1ef5c3222ab.md
- Data Match: https://doc.apibrasil.io/apis/creditos/12c405a2-ddd0-11f1-98bb-bc24118aba26.md
- MCP: https://mcp.apibrasil.cloud/mcp

Estado de publicação e evidências finais: ver `estado-operacional.md`.
