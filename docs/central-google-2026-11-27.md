# Central Google — 27/11/2026

## Pedido e situação verificada

Magno pediu localizar e selecionar a conta anunciante própria, corrigir o alerta crítico/nota durante configuração e preparar uma experiência com os serviços do Site Kit e do Google for WooCommerce para administradores e clientes.

Consulta real do grant da operação própria: ConnectyHub **575-343-2299** é administradora (MCC), sem contas filhas retornadas. **201-148-0762** aparece no seletor Google Ads como **Em configuração**; a tela de cadastro mostra o Perfil da Empresa ConnectyHub. A API ainda nega consulta dessa conta. As anunciantes ativas acessíveis pertencem à Vision; nenhuma foi selecionada para a ConnectyHub.

Magno autorizou expressamente o aceite dos termos do Perfil da Empresa e a continuação do cadastro sem campanha/gastos. O aceite foi realizado; a opção **Configure apenas a conta** permitiu pular a campanha. Brasil, BRL e horário de São Paulo foram confirmados. O Google passou à confirmação do perfil de pagamentos, com aviso de autorização temporária de **R$ 50** no cartão existente e aceite dos Termos do Google Ads. Essa etapa não foi enviada; exige participação do titular. Nenhuma campanha, orçamento, pagamento ou conta duplicada foi criada. Nova consulta da API após esse avanço ainda retornou a anunciante indisponível.

O Analytics retornou propriedade **478860449**, fluxo **10288620382**, ID **G-MN9Q0V72D7**, URL `https://www.connectyhub.com.br`. Merchant Center, AdSense e Tag Manager não constam nos escopos concedidos à conexão atual.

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

Antes do deploy: 90 testes em 13 arquivos passaram; testes adicionais de autorização da Central e verificação final registrados no estado operacional ao publicar. Consulta real com o novo código retornou a MCC, as contas Vision e o cadastro indisponível, o fluxo GA4 acima e `assessment=configuration`, `score=null`, duas recomendações de preparação de prioridade média. Nenhuma alteração externa feita por essa consulta.

Publicação e validação autenticada serão registradas no estado operacional após o smoke da candidata. Conta de cliente comum não deve ser considerada validada por uma sessão administrativa.

Referências: [Site Kit](https://sitekit.withgoogle.com/documentation/), [Google for WooCommerce](https://woocommerce.com/document/google-for-woocommerce/), [hierarquia Ads](https://developers.google.com/google-ads/api/docs/account-management/get-account-hierarchy), [fluxos GA4](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/properties.dataStreams/list), [Merchant API](https://developers.google.com/merchant/api/reference/rest), [PageSpeed](https://developers.google.com/speed/docs/insights/v5/reference/pagespeedapi/runpagespeed).
