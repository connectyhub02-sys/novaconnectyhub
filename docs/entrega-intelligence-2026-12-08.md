# ConnectyHub — Consultas e Pesquisa: prévia publicada

Data: 08/12/2026. Branch `feat/intelligence-20261208`, base `0d6b958e`. Checkout: `C:/Users/conne/.codex/worktrees/intelligence-20261208/ConnectyHub`.

Implementação ampliada e corrigida após a entrega inicial, publicada em 08/12/2026 na release `9d59710a8eb7ea9c5af45b513cea871cc1c59763`. Migrations 0257 e 0258 aplicadas na VPS após autorização explícita, mantendo vendas e fornecedores desativados. Nenhuma compra, pagamento, mensagem a cliente ou consulta paga foi realizada. O checkout principal e os trabalhos paralelos foram preservados.

## Comportamento implementado

- Página `/consultas-e-pesquisa`, entrada `/contratar/consultas` e cadastro `/contratar/consultas/conta`. O pacote permanece selecionado no cadastro/login. A origem `intelligence_service` cria uma conta de serviços, sem iniciar um teste de agentes. Produtos existentes são preservados; permissões vêm dos produtos contratados.
- Painel `/dashboard/consultas`: catálogo, consulta avulsa, listas, histórico e resultado, créditos/extrato, criação e revogação de chaves, documentação. A chave completa aparece uma vez; guarda-se seu hash. Documentação pública em `/docs/api#consultas` e OpenAPI em `/docs/api/intelligence/openapi.json`.
- Carteira de **Créditos de Consulta** independente de IA/voz. Mesma carteira em painel, API, agentes e listas. Sem cobrança adicional por quantidade de usuários. Reserva e liquidação atômicas, resultado criptografado, chave idempotente vinculada ao conteúdo, organização e canal. Repetição de pagamento não concede créditos novamente.
- Checkout reutiliza a cobrança existente como produto, com resumo específico e retorno ao painel de consultas. Somente confirmação persistida de pagamento concede saldo. Plano em rascunho não pode ser comprado. Estorno do pagamento reverte a carteira de consultas uma vez; saldo já consumido vira pendência e suspende apenas consultas. Cancelamento da renovação preserva saldo pago; desconto depende de período pago vigente.
- Em Qualificação do agente: verificações opcionais, desligadas por padrão, escolha de serviços, finalidade, autorização exigida, limites por lead/dia e validade. Rascunho preservado, modal de saldo, compra e retorno. O runtime registra a referência do resultado no lead. Ausência de saldo/provedor pausa a verificação; o atendimento continua. Recarregar não dispara consultas antigas.
- Listas CSV/XLSX: até 5 MB/5.000 linhas, mapeamento, prévia, orçamento, início explícito, progresso, cancelamento e retomada. Exportação CSV paginada, com proteção contra fórmulas. XLSX de uma planilha, sem fórmulas, macros ou vínculos externos; descompressão limitada. BrasilAPI não é usada em lotes. Chaves de API de lotes são revalidadas por linha, incluindo revogação e limite diário.
- Arquivos e respostas criptografados. Entrada retida por 7 dias, resultado por 30 dias. Arquivo R2 opcional, em bucket privado exclusivo, sem fallback público. Job de retenção remove entradas/respostas vencidas preservando referências financeiras/idempotência. Operações incertas ficam retidas para conferência, sem repetição automática.
- Admin `/admin/consultas`: saldo/consumo agregados, custos estimados e confirmados, políticas de fornecedores, tetos, conferência de não execução ou registro de resultado confirmado. Confirmação manual não envia outra consulta. Não há captura de cartão nem compra automatizada em páginas de terceiros.

## API externa

Autenticação `Authorization: Bearer chi_...`. Escopos `consultations:read`, `consultations:execute`, `batches:write`. Chaves geradas no painel expiram em 90 dias. Limites: 60 requisições/minuto por chave e 240/minuto por organização, além do orçamento diário. A chave não autoriza outros produtos.

| Método e caminho | Uso |
| --- | --- |
| GET `/api/v1/intelligence/services` | Catálogo público |
| GET `/api/v1/intelligence/credits/balance` | Saldo de consultas |
| POST `/api/v1/intelligence/quotes` | Orçamento |
| POST `/api/v1/intelligence/execute` | Execução com `Idempotency-Key`, `maxCredits` e sandbox explícito |
| GET `/api/v1/intelligence/requests/{id}` | Estado/resultado da própria organização |
| POST `/api/v1/intelligence/batches` | Multipart preview/create; JSON start/cancel |
| GET `/api/v1/intelligence/batches?id=...` | CSV; `&format=status` retorna progresso JSON |

Sandbox é explícito e não usa fornecedor nem saldo. Nunca substitui silenciosamente uma consulta real malsucedida. Se a execução externa ficou incerta, preserve a chave e confira o histórico; trocar a chave não é uma estratégia de retry.

## Ofertas propostas, ainda desativadas

Um crédito representa R$ 0,01. Valores não refletem custos contratados de fornecedores.

| Pacote | Valor | Créditos | Modalidade | Desconto elegível |
| --- | ---: | ---: | --- | ---: |
| Avulso | R$ 29 | 2.900 | Compra única | 0% |
| Essencial | R$ 99 | 9.900 | Mensal | 0% |
| Profissional | R$ 299 | 29.900 | Mensal | 5% |
| Escala | R$ 999 | 99.900 | Mensal | 10% |

O catálogo é a definição única das tarifas propostas. Não vender serviços externos antes de confirmar custo, disponibilidade, condições de uso e margem. O preço é conferido novamente no servidor antes da reserva.

## Fornecedores: código versus operação

| Fonte | Código implementado | Falta para operação real |
| --- | --- | --- |
| Local | CPF, CNPJ, telefone, e-mail, CEP, higienização | Publicado; configuração comercial e homologação com cliente pendentes |
| BrasilAPI | Cadastro empresarial CNPJ | Validar política de uso aplicável, habilitar política; lotes bloqueados |
| SerpApi | Google, uma página por chamada | Credencial, franquia/condições, custo e homologação |
| BigDataCorp | Pessoas, `basic_data` | Contrato, credenciais, campos/dataset e homologação |
| Contatos/indicadores financeiros | Catálogo e sandbox | **Adaptadores reais ainda não implementados**; dependem da definição dos datasets contratados |

Adaptadores usam destinos fixos, timeout, leitura limitada, nenhuma repetição automática e nenhum dado sintético como resposta real. Políticas começam desativadas. Cinco operações recentes sem conclusão ou teto de requisições/custos bloqueiam novas chamadas; sequência de resultados incertos abre bloqueio temporário.

A recompra automática por cartão **não está implementada**: nenhuma API oficial de recarga desses fornecedores foi contratada/homologada. O modelo suporta políticas de pós-pago, franquia e reposição manual; `auto_replenish` permanece falso. Comprar 100 créditos na ConnectyHub não equivale a comprar 100 unidades de um fornecedor. Essa etapa depende da modalidade e API oficial de cada contrato.

Referências consultadas para os adaptadores: [BrasilAPI](https://github.com/BrasilAPI/BrasilAPI), [BigDataCorp basic_data](https://docs.bigdatacorp.com.br/plataforma/reference/pessoas-dados-cadastrais-basicos), [SerpApi](https://serpapi.com/search-api). Consulta à documentação não equivale a homologação com conta real.

## Configuração e ativação futura

Variáveis novas documentadas em `.env.example`:

- `INTELLIGENCE_COMMERCIAL_ENABLED=false`: checkout bloqueado, além dos planos `draft` no banco.
- `INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED=false`: admin não pode ligar fornecedor.
- `INTELLIGENCE_EXTERNAL_CALLS_ENABLED=false`: chamadas externas bloqueadas no executor.
- `INTELLIGENCE_PRIVATE_R2_BUCKET`: opcional; exclusivamente privado. Configurar lifecycle para o prefixo `intelligence/` como defesa adicional de retenção.
- `BIGDATACORP_ACCESS_TOKEN`, `BIGDATACORP_TOKEN_ID`, `SERPAPI_API_KEY`: somente no servidor, conforme contratos.
- `CREDENTIAL_ENCRYPTION_KEY`: configuração existente obrigatória para consultas reais e arquivos. Não trocar sem plano de migração dos dados criptografados.

Publicação, migrations e registro Inngest concluídos. Antes da ativação comercial: verificar cadastro/checkout/retorno com conta de teste; homologar listas/R2 e cada fornecedor; somente então ativar tarifas e flags aprovadas. Para interromper fornecedores, desligar a flag externa e políticas, mantendo histórico e reservas para conciliação. Não remover tabelas como rollback.

A migração mantém as permissões de execução financeira apenas no servidor e RLS nos dados privados. Testes locais usam PGlite e doubles de serviço. Após a migração, RLS das tabelas privadas e permissões de execução financeira foram também conferidos no banco da VPS: authenticated sem execução de débito, service_role autorizado.

## Validação e limites

- **47 testes passaram em 8 arquivos**, incluindo regressões selecionadas.
- Testes de banco: conta independente, ausência de créditos IA, planos rascunho, pagamento repetido, reserva/liquidação, orçamento, isolamento, fornecedor desativado/teto, estorno e conciliação de execução incerta.
- Gateway: replay sem novo fornecedor/débito, conflito de entrada, timeout incerto, carteira estrangeira e orçamento máximo.
- CSV/XLSX reais gerados localmente, leitura, exportação, rejeição de fórmula e de múltiplas planilhas; OpenAPI.
- Regressões selecionadas: acesso restrito, destinos de autenticação, apresentação do checkout e carteira existente.
- Navegador local com APIs simuladas: consulta sandbox, chave, configuração do agente, modal, desktop e 390 px. Sem erro JavaScript e sem transbordamento nos painéis verificados. A página temporária de revisão foi removida do código.
- Smoke HTTP local: página, funil, cadastro, docs/OpenAPI e catálogo retornaram 200; APIs privadas rejeitaram acesso sem sessão/chave (401/403). Navegação preservou o pacote Profissional até o cadastro, em celular.
- ESLint dos arquivos modificados: passou. `npm run lint` geral: 68 erros e 20 avisos em arquivos preexistentes; erros concentrados em scripts de preview e testes de outros módulos. Nenhum desses arquivos foi alterado para ocultar o resultado. Relatório local `tmp/intelligence-review/lint.json`.
- Build/TypeScript: build isolado com catálogo vazio simulado, 158 páginas. Sem ambiente, a base exige Supabase para gerar o sitemap do catálogo; a simulação substitui somente leituras desse catálogo. **Não publicar o artefato `.next` deste ensaio**, pois foi compilado com URL local sintética. Recriar com configuração real na publicação.
- Falta homologação ponta a ponta do cliente com sessão/OTP real, webhook de pagamento, processamento de listas, R2 privado e contas dos fornecedores. Inngest está registrado; isso não comprova processamento real. Nenhuma compra ou consulta externa realizada.

## Publicação verificada em 08/12/2026

- Release ativa `9d59710a8eb7ea9c5af45b513cea871cc1c59763`, slot a/3130; fallback b/3131 `af1a35622e1a2334add72add9074928a45adb814`. Caddy validado, HTTPS/health com SHA correto e IndexNow aceito.
- Backup privado de schema, planos/histórico de migrations e configuração em `/opt/connectyhub/app/backups/intelligence-20261208T153846Z`. Migrations ensaiadas com transação/rollback antes da aplicação atômica, versões 0257 e 0258 registradas e PostgREST notificado.
- Build Docker/webpack e TypeScript com configuração real: passaram, 158 páginas. O artefato do ensaio local não foi usado na publicação.
- Smokes candidata e domínio: página/funil/cadastro, catálogo, docs e OpenAPI 200; painel/admin sem sessão 307; APIs privadas 401/403; vinte assets 200.
- Flags `INTELLIGENCE_COMMERCIAL_ENABLED`, `INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED` e `INTELLIGENCE_EXTERNAL_CALLS_ENABLED` falsas em build.env, production.env e container ativo. Quatro planos em rascunho; três fornecedores desabilitados e `auto_replenish=false`.
- Inngest: registro assinado retornou sucesso/modified=true; banco confirmou 71 funções ativas na aplicação existente, incluindo evento `connectyhub/intelligence.batch` e retenção `17 3 * * *`. Nenhum evento de lote disparado manualmente.
- Conferência CUA autenticada em `/admin/consultas`: painel renderizado, saldos/custos/execuções zerados; BrasilAPI, BigDataCorp e SerpApi desmarcados com controle Habilitado desabilitado. Nenhuma política alterada. Aba administrativa deixada aberta para o titular.
- A sessão disponível é de administrador da plataforma; a interface cliente autenticada não foi homologada em produção nesta rodada. Não houve criação de cliente, compra, emissão de chave, consulta externa ou mensagem para testar a publicação.

Acesso: [administração](https://www.connectyhub.com.br/admin/consultas), [painel cliente](https://www.connectyhub.com.br/dashboard/consultas), [produto](https://www.connectyhub.com.br/consultas-e-pesquisa), [documentação](https://www.connectyhub.com.br/docs/api#consultas). O roteamento existente direciona administradores da plataforma para o painel administrativo.

## Complemento autorizado: manutenção e fontes gratuitas

Credenciais BigDataCorp e SerpApi integradas à Sala de Manutenção e ao executor, com isolamento platform/organization_id null. Chave cadastrada não ativa consumo. Sem chave inventada, compra ou chamada paga. Consultas administrativas reais ViaCEP/CEP e BrasilAPI/CNPJ usam `/api/admin/intelligence/preview`, somente para administradores, mesma origem e limite compartilhado em banco. Resultado real é identificado com `sandbox:false`, fonte e horário. Não utiliza carteira de clientes. Consulta normal do cliente/API/agentes mantém habilitação, carteira e tarifa; vendas permanecem bloqueadas.

Flag `INTELLIGENCE_FREE_PROVIDERS_ENABLED` separada das três flags de comércio/ativação paga/chamadas pagas. Migration 0259 habilita exclusivamente ViaCEP e BrasilAPI, custo externo zero e `auto_replenish=false`. Sem lotes para ambas as fontes. A documentação é uma seção selecionável na mesma referência de WhatsApp/IA/Voz, sem misturar o console de WhatsApp com Consultas.

Referências de implementação: [ViaCEP](https://viacep.com.br/) e [BrasilAPI](https://github.com/BrasilAPI/BrasilAPI). APIs gratuitas não são serviço de comprovação financeira nem autorização de uso massivo. Credenciais pagas poderão ser preenchidas pelo titular; a validação real desses fornecedores continua pendente de ativação/contrato.

### Resultado da publicação do complemento

Release `7fb4c0497cfd3a23ae4289e6118549bec9c09c61` ativa b/3131; fallback a/3130 `9d59710a8eb7ea9c5af45b513cea871cc1c59763`. Migration 0259 ensaiada com rollback e aplicada/registrada atomicamente, PostgREST notificado. Backup privado `/opt/connectyhub/app/backups/intelligence-free-20261208T162603Z`.

54 testes em dez arquivos, ESLint dos alterados, TypeScript local e build Docker/159 páginas passaram. Testes de UI local em 1440/390 px passaram após corrigir quebra de URL longa. Página temporária removida antes do commit/build. Smokes candidata/público passaram, incluindo 20 assets, autorização, OpenAPI, novo preview sem sessão 403 e rota temporária 404. Inngest assinado/71 funções preservadas, Caddy validado e IndexNow aceito.

CUA em produção confirmou campos de credenciais (ainda vazios), categoria da manutenção e documentação na seção Consultas. ViaCEP retornou endereço real de teste público (Praça da Sé, CEP 01001-000), `sandbox:false`, zero crédito cobrado; evento `intelligence.free_preview` confirmado no banco. Nenhuma consulta de cliente, chave, pagamento ou mensagem criada. Nenhuma credencial paga inserida pelo agente.

**Pendência externa:** BrasilAPI/CNPJ retornou HTTP 403 a partir da VPS; também conferido com Node/fetch no container. A política BrasilAPI foi desligada após essa evidência. Estado final: somente ViaCEP habilitado; BrasilAPI, BigDataCorp e SerpApi desativados. Quatro planos `draft`; as três flags de comércio/ativação paga/chamadas pagas falsas, flag de fontes gratuitas verdadeira. Reativação de BrasilAPI exige resolução e nova homologação. Documentação do conector não é prova de resposta do fornecedor.

### Resolução posterior do 403 da BrasilAPI

Em 08/12/2026, teste A/B no mesmo container/CNPJ confirmou 403 com User-Agent padrão `node` e 200 com identidade transparente `ConnectyHub-Consultas/1.0 (+https://www.connectyhub.com.br/consultas-e-pesquisa)`. A orientação consta em [BrasilAPI #835](https://github.com/BrasilAPI/BrasilAPI/issues/835), relacionada a [#826](https://github.com/BrasilAPI/BrasilAPI/issues/826). A alteração acrescenta somente User-Agent e Accept JSON ao conector. Não usa proxy, imitação de navegador, credenciais ou serviço pago. [Minha Receita](https://docs.minhareceita.org/) foi pesquisada como alternativa gratuita, sem necessidade de substituição.

Publicada a release `3fd2698404683c257b785b866260a91d4ff7ba47` em a/3130, fallback `7fb4c0497cfd3a23ae4289e6118549bec9c09c61` saudável em b/3131. Sem migration; reativada somente a política gratuita BrasilAPI após smokes, mantendo ViaCEP. Quinze testes/3 arquivos, ESLint, build Docker/TypeScript e 159 páginas passaram. Smokes candidata/público, 20 assets, bloqueios de autenticação, docs e Inngest/71 funções conferidos; Caddy validado e IndexNow aceito.

Consulta real executada com o código do adaptador da release no container ativo às 16:58:43 UTC: CNPJ esperado e razão social retornados, uma chamada. O harness bloqueou carregamento de credenciais pagas e verificou flags falsas. Não é teste do handler HTTP autenticado: o navegador estava com sessão de cliente e recusou corretamente o painel admin; preservada a conta, sem conceder permissões ou créditos. A tela administrativa não foi novamente testada ponta a ponta nesta rodada.

Estado final: BrasilAPI/ViaCEP habilitadas, BigDataCorp/SerpApi desligadas, quatro planos draft, comércio e chamadas pagas bloqueados, auto_replenish=false. Nenhuma consulta paga, compra, crédito ou mensagem disparados. A pendência anterior de 403 foi resolvida nos testes; continuam válidos limites de uso pontual e ausência de lotes.
