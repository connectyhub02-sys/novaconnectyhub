# Lojas Merchant e preparação AdSense — 28/11/2026

## Escopo e escolhas

Implementar o cadastro opcional de lojas na conta multicliente Merchant 5919658312 e preparar o AdSense sem anúncios na operação própria. O titular escolheu **100% da receita AdSense do editor para o cliente e 0% para a ConnectyHub**, após a participação padrão do Google.

## Merchant

- API real confirmou que a conta avançada 5919658312 reivindica `https://www.connectyhub.com.br/`. A própria 5919581629 também retorna o site reivindicado e serviço `accountAggregation` estabelecido com a avançada. A consulta por agregação retorna somente essa subconta nesta data.
- Novo endpoint de cadastro: `/api/dashboard/integrations/google/merchant-store`, compartilhado por admin/cliente e protegido pelo mesmo acesso de gestor à organização e ao recurso contratado.
- Cliente confirma criação/gestão da subconta e convite para seu próprio e-mail confirmado. Nome e URL vêm da organização autorizada; conta, e-mail e URL arbitrários do corpo da requisição não são usados. A operação própria não cria outra subconta por esse fluxo.
- `accounts.createAndConfigure` cria `accountAggregation`, administrador e alias determinístico por organização. Intenção fica persistida antes do POST. Timeout, conflito ou falha incerta exigem reconciliar o alias antes de repetir; ausência de confirmação não cria outra conta automaticamente.
- Subconta, URL exata da loja e fonte API dedicada são preparados em etapas retomáveis. Não sobrescreve endereço existente ou reivindicação de outra conta. Os termos e dados comerciais próprios, convite, entrega e devoluções continuam exigências do lojista/Google.
- A credencial da plataforma só é usada no caminho gerenciado com consentimento persistido, vínculo exato por alias remoto e agregação confirmada. O cliente recebe apenas sua subconta; não recebe a lista da MCA. Contas conectadas diretamente continuam usando o grant da própria organização. Não há fallback global de credenciais.
- Migration 0231 impede que duas organizações compartilhem o mesmo `account_path` gerenciado. As tabelas continuam sem leitura/escrita pública.
- Sincronização imediata e agendada usam o vínculo validado; continuam desligadas ao preparar. Desativação local interrompe integrações/automação, preservando conta/produtos já existentes no Google. Migração de conta independente preexistente não é automática; o Google não transforma essa conta em agregada por `createAndConfigure`.
- Publicação do código não libera cadastro enquanto `GOOGLE_MERCHANT_OAUTH_VERIFIED` e `GOOGLE_MERCHANT_STORES_ENABLED` não forem `true`. A primeira exige aprovação real; a segunda exige homologação autorizada. Sem cliente piloto autorizado não criar subconta fictícia para demonstrar funcionamento.

## AdSense

- Novo painel de preparação e endpoint `/api/dashboard/integrations/google/adsense-platform`: explicação do serviço, receita integral do cliente, cadastro fornecido pelo Google e consentimento separado para verificação.
- Modelo proposto: AFP Transparent, contas AdSense próprias dos clientes, estrutura em subpastas `/loja/<slug>`, configurações de anúncios controladas pelo editor.
- Quando o Google habilitar AFP e fornecer seus parâmetros, o gestor poderá preparar **somente metatags de verificação** na raiz da própria loja. O identificador é validado na conta/AFC acessível ao grant do próprio cliente; não aceita um publisher ID arbitrário.
- Metadados exigem escolha explícita, conta correspondente, mesma URL, organização ativa e serviço habilitado. Nunca aparecem na operação interna ou raiz institucional. Desativar remove a preparação e reabrir não a reinstala. Não existe script de veiculação neste fluxo.
- Runtime permanece fechado até `GOOGLE_ADSENSE_AFP_APPROVED=true`, `GOOGLE_ADSENSE_AFP_HOST=ca-host-pub-<16 dígitos>` e `GOOGLE_ADSENSE_AFP_SIGNUP_URL` oficial HTTPS em `adsense.google.com/adsense/signup`. A flag só pode ser habilitada após confirmação Google do modelo, domínio/subpastas e divisão 0/100. Os valores de exemplo não são credenciais existentes.
- A leitura de contas/relatórios AdSense segue independente da monetização das lojas.

## Solicitação externa enviada

Após autorização explícita, enviado o formulário oficial **AdSense for Platforms: register your interest** em 28/11. O Google confirmou recebimento e informou que entrará em contato se o site for elegível. Foi solicitado modelo Transparent, páginas dos clientes em subpastas, adesão voluntária, participação 0% ConnectyHub / 100% cliente e site institucional sem anúncios. Nenhum contrato AFP foi aceito nem anúncio ativado. Envio de interesse não é habilitação/contrato/aprovação de sites.

A Central Google Auth ainda mostra acesso aos dados em análise. Merchant/GTM não foram marcados como aprovados nem houve alteração da solicitação OAuth.

## Validação e limites

60 testes relevantes aprovados, incluindo isolamento, recusas sem consentimento, gate de revisão, URL/e-mail derivados do contexto, vínculo remoto divergente, recuperação após timeout, ausência de criação duplicada, constraint de banco e ausência de metadados/anúncios por padrão ou na operação interna. Tipos e lint aprovados.

Consulta real confirmou o formato do filtro por `providerId`, alias e `ACCOUNT_AGGREGATION` no Google. A consulta de alias de diagnóstico retornou vazio, sem criar dados. Uma leitura geral de relacionamentos da MCA demorou além do limite, mas homepage, subconta e serviço de agregação responderam; não inferir ausência de vínculo pelo timeout.

Não homologados externamente: criação de primeira subconta cliente consentida, convite/aceite, preparação da URL herdada, catálogo físico real e envio/atualização/remoção; AFP, metadados de cliente aprovados e monetização. Nenhum cliente foi inscrito em lote. Release, migration e inspeção pública serão registradas em `estado-operacional.md` após publicação.

## Referências oficiais

- [Criar contas Merchant](https://developers.google.com/merchant/api/guides/accounts/create-accounts)
- [Alias e createAndConfigure](https://developers.google.com/merchant/api/reference/rest/accounts_v1/accounts/createAndConfigure)
- [Filtros Merchant](https://developers.google.com/merchant/api/guides/accounts/filter-syntax)
- [Homepage e reivindicação](https://developers.google.com/merchant/api/guides/accounts/manage-homepage-settings)
- [AFP: habilitação e contrato](https://developers.google.com/adsense/platforms/transparent/initial-tasks)
- [AFP: cadastro dos clientes](https://developers.google.com/adsense/platforms/transparent/sign-up-flow)
- [AFP: metatags sem código de anúncio](https://developers.google.com/adsense/platforms/transparent/meta-tags)
- [AFP: programa por convite](https://developers.google.com/adsense/platforms/register-interest)

