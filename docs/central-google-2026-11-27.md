# Central Google — 27/11/2026

## Conta anunciante habilitada e selecionada — verificado, 27/11/2026

- Após o titular concluir o cadastro, o Google Ads mostrou **Tudo pronto** e **Conta: Ativa** para **201-148-0762**. A API inicialmente retornou `CUSTOMER_NOT_ENABLED`, mas a consulta seguinte passou com HTTP 200, `manager=false`, `status=ENABLED` e nome `connectyhub`.
- Anunciante **201-148-0762** selecionada pela Central Google; mensagem de sucesso no painel e persistência no banco confirmadas. A MCC **575-343-2299** deixou de ser a fonte selecionada da operação própria. GA4/Search Console/PageSpeed preservados.
- Painel Ads autenticado retornou **online**, **zero campanhas**, **nenhuma ação de conversão ativa/pausada**, estado **Aguardando dados** e sem nota artificial. Google retornou o identificador de tag **AW-18585646946**, mas tag/eventos/rótulos de conversão ainda não foram instalados/configurados.
- Faturamento observado no console: **R$ 0,00 de fundos disponíveis**, **nenhum pagamento registrado**, recarga automática desativada. Isso descreve o console no momento; não confirma ausência de autorização temporária no emissor do cartão. Nenhuma campanha, orçamento ou pagamento efetuado pelo agente.
- Pendências: preparar tag e ações de conversão, verificar disparos e atribuição; só depois configurar campanhas/verba conforme instrução do titular. Termos específicos de formulário de lead e de chamadas não foram aceitos nesta verificação. Recursos adicionais de Merchant/AdSense/GTM continuam com os limites registrados abaixo.
- Sem nova release: produção permanece `121b732a04d4d66af1f92708cfaff4faf8908362` no slot b. Clique final de sincronização não teve retorno verificável por perda da sessão do navegador; leitura real da conta e do painel e seleção persistida foram confirmadas independentemente.

## Pedido e situação verificada

Magno pediu localizar e selecionar a conta anunciante própria, corrigir o alerta crítico/nota durante configuração e preparar uma experiência com os serviços do Site Kit e do Google for WooCommerce para administradores e clientes.

Consulta real do grant da operação própria: ConnectyHub **575-343-2299** é administradora (MCC), sem contas filhas retornadas. **201-148-0762** aparece no seletor Google Ads como **Em configuração**; a tela de cadastro mostra o Perfil da Empresa ConnectyHub. A API ainda nega consulta dessa conta. As anunciantes ativas acessíveis pertencem à Vision; nenhuma foi selecionada para a ConnectyHub.

Magno autorizou expressamente o aceite dos termos do Perfil da Empresa e a continuação do cadastro sem campanha/gastos. O aceite foi realizado; a opção **Configure apenas a conta** permitiu pular a campanha. Brasil, BRL e horário de São Paulo foram confirmados. O Google passou à confirmação do perfil de pagamentos, com aviso de autorização temporária de **R$ 50** no cartão existente e aceite dos Termos do Google Ads. Essa etapa não foi enviada; exige participação do titular. Nenhuma campanha, orçamento, pagamento ou conta duplicada foi criada. Nova consulta da API após esse avanço ainda retornou a anunciante indisponível.

O Analytics retornou propriedade **478860449**, fluxo **10288620382**, ID **G-MN9Q0V72D7**, URL `https://www.connectyhub.com.br`. Essa propriedade/fluxo e o Search Console `https://www.connectyhub.com.br/` foram salvos pela Central Google publicada e confirmados no banco da operação própria. Merchant Center, AdSense e Tag Manager não constam nos escopos concedidos à conexão atual.

Com autorizações expressas de Magno para a credencial e os Termos das APIs Google, a PageSpeed Insights API foi ativada no projeto `gen-lang-client-0089240657`. Foi criada a chave **ConnectyHub PageSpeed**, restrita exclusivamente à PageSpeed Insights API, e salva no cofre da plataforma (`GOOGLE_PAGESPEED_API_KEY`, integração `google-ads`). Persistência criptografada confirmada; nenhum segredo foi incluído neste relatório ou no Git. O campo opcional fica em **App ConnectyHub Google → Avançado**. Consulta real pela Central às 16h04 BRT retornou Performance 53, Accessibility 96, Best Practices 77, SEO 100; experiência real sem dados suficientes. São notas de laboratório da página, não dos anúncios. O catálogo próprio retornou zero produtos públicos ativos; nenhum produto foi enviado ao Google.

## Implementação desta etapa

- Central Google compartilhada em `/admin/google` e `/dashboard/google`, com configuração dos serviços da operação autorizada. Gestores podem listar ativos; membros continuam com os relatórios selecionados, sem enumerar outras empresas acessíveis ao login do proprietário.
- Descoberta de contas Ads diretas e descendentes. Nomes/tipos/indisponibilidade aparecem no seletor. Conta administradora ou indisponível não pode ser salva como anunciante. Nova seleção é revalidada na API; conta indireta usa sua administradora de acesso, nunca a MCC global como fallback.
- Reconexão preserva escolhas de propriedades, conta e metadados; o início do OAuth não apaga a conexão existente. Callback identifica anunciantes antes da seleção e valida solicitante/prazo do estado.
- Configuração inicial ou ausência de atividade tem `assessment`, nota nula e instruções de preparação, sem alertas críticos de desempenho. Falhas reais de leitura continuam distintas. IA não é chamada/cobrada nessa etapa e não grava uma análise sem dados.
- Descoberta de propriedades/fluxos Web, seleção do Search Console verificado e importação do ID GA4 para o formulário de tag da loja. A ativação continua explícita e preserva o consentimento do visitante. A tag do site raiz da plataforma tem instalação própria; salvar a seleção de relatório não altera essa instalação.
- PageSpeed móvel dentro da Central, com métricas e recomendações reais quando a API atende. URL derivada da operação, sem proxy arbitrário. Cota/indisponibilidade aparece como erro da consulta, sem nota inventada.
- Pré-verificação do catálogo próprio (primeiros 200 registros ativos): produto físico, compra, descrição, imagem, preço, variantes, identificação e condição. Não envia produtos e não afirma aprovação.
- Descoberta de contas Merchant API v1, AdSense e Tag Manager preparada para grants com os respectivos escopos. Sem escopo, nenhuma chamada é feita e o serviço aparece pendente.

## Limites e trabalho restante

Esta entrega **não equivale à paridade integral** com Site Kit ou Google for WooCommerce. A conta anunciante própria ainda precisa concluir o cadastro. AW e ações de conversão próprias não foram encontrados/configurados. Antes de habilitar serviços adicionais para clientes, é preciso configurar as APIs/escopos no projeto Google, verificar o consentimento aplicável e obter os grants de cada empresa.

Ainda não implementados: provisionamento automático de propriedades/fluxos/eventos, verificação automática de domínio, importação/criação completa de conversões Ads, instalação da tag Ads no site raiz, publicação de contêineres GTM, veiculação/receita AdSense, Reader Revenue Manager, tag gateway, relatórios por e-mail/PDF, sincronização contínua com Merchant Center (incluindo exclusões, diagnósticos, frete e devoluções), criação de campanhas Performance Max e integração YouTube Shopping. A preparação de catálogo não substitui esses fluxos.

GTM de clientes não deve injetar JavaScript arbitrário no domínio compartilhado da plataforma; exige separação de origem ou política de tags controlada. Merchant Center requer regras próprias de propriedade do site/contas e elegibilidade dos produtos; não usar automaticamente o domínio inteiro da plataforma para cada cliente.

## Evidência

Testes: 90 testes iniciais em 13 arquivos passaram. A rodada ampliada teve 95 de 96 aprovados e um timeout de 5s no teste PGlite de tag da loja enquanto tipos/lint executavam; a repetição desse arquivo e seleção de conta passou (8 testes). A última alteração de PageSpeed/autorização teve 21 testes aprovados em 4 arquivos. No conjunto, 100 testes distintos em 15 arquivos foram exercitados; não é uma única rodada final de 100 testes. Tipos, lint e build de 136 páginas passaram. Consulta real com o novo código retornou a MCC, as contas Vision e o cadastro indisponível, o fluxo GA4 acima e `assessment=configuration`, `score=null`, duas recomendações de preparação de prioridade média.

Release **121b732a04d4d66af1f92708cfaff4faf8908362** publicada no **slot b** às 16h02 BRT, anterior **17577e59498b4c9f38174ebc2934625090224bee** preservada no a. Sem migration. Smoke candidata e domínio público: SHA, 26 rotas, 25 assets e Inngest GET autenticado/62 funções aprovados, sem execução de jobs. Admin autenticado confirmou a Central, salvamento GA4/Search, PageSpeed real, pré-verificação de catálogo e painel Ads sem a nota 54 ou alertas críticos artificiais. IA desabilitada enquanto a conta estiver em configuração. Conta de cliente comum não foi validada visualmente; a sessão administrativa não substitui esse teste.

Próximo passo dependente do titular: concluir a confirmação financeira do cadastro Ads 201-148-0762. Depois, consultar novamente a API, selecionar a anunciante própria na Central, preparar conversões e verificar a medição. A seleção persistida continua sendo a MCC enquanto a anunciante não está disponível; nenhuma conta Vision foi usada como substituta.

Referências: [Site Kit](https://sitekit.withgoogle.com/documentation/), [Google for WooCommerce](https://woocommerce.com/document/google-for-woocommerce/), [hierarquia Ads](https://developers.google.com/google-ads/api/docs/account-management/get-account-hierarchy), [fluxos GA4](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/properties.dataStreams/list), [Merchant API](https://developers.google.com/merchant/api/reference/rest), [PageSpeed](https://developers.google.com/speed/docs/insights/v5/reference/pagespeedapi/runpagespeed).
