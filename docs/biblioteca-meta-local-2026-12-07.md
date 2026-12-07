# Biblioteca oficial de modelos Meta — 07/12/2026

Implementação local solicitada por Magno, preservando o azul ConnectyHub. Sem deploy na VPS. O titular confirmou o teste na conta do Ivan (número final 4838) e pediu disponibilidade nos painéis administrativo e cliente; o código compartilhado foi preparado em ambos, mantendo a restrição de publicação anterior.

## Implementado

- `previews/whatsapp`, em `http://localhost:3087`, mantém Prontos da Meta, Sugestões ConnectyHub e Meus modelos. Catálogo real substitui exemplos ilustrativos da Meta. Rascunhos locais são preservados e identificados.
- Consulta Graph API com busca, idioma e paginação por cursor. Não encaminha URLs do provedor nem credenciais ao navegador.
- Criação pela biblioteca mantém `library_template_name`, categoria e idioma canônicos, validados novamente no servidor. Nome, link HTTPS estático/dinâmico e telefone validados; texto fixo não é reescrito.
- Usuário revisa empresa e número e confirma criação real. Não há mensagem, campanha ou cobrança de IA disparada por esse fluxo. Exemplos das variáveis servem apenas à visualização.
- Conferência de nome antes da criação, sem repetição automática de POST incerto; status retornado pela Meta, auditoria do operador/empresa antes da operação e recibo depois. Falha no recibo complementar não transforma sucesso Meta em falha de criação.
- Modelos reais da conta podem ser consultados e baixados em JSON. Autenticação, Flows, mídia e componentes adicionais não são silenciosamente convertidos em texto: sua criação fica indisponível neste fluxo.
- Backend reutilizado pelos painéis em `src/lib/meta/template-library-*` e `/api/dashboard/integrations/meta/whatsapp/library`, com `officialAccess` existente, incluindo escopo interno administrativo e acesso assistido existente do painel cliente. `OfficialModels`, usado pelos dois painéis, oferece as três bibliotecas.
- Localhost usa login ConnectyHub, cookie próprio HttpOnly/SameSite Strict, validação de Host/Origin e sessão verificada pelo Auth. Cliente comum exige papel owner/admin, contrato e acesso faturável. Administrador autenticado pode selecionar empresas com números conectados, sempre mantendo seu próprio ID como operador; não emite sessão de cliente. Nenhuma empresa cliente é escolhida silenciosamente.

## Verificação e limites

- Consulta real de leitura à conexão identificada na captura fornecida: HTTP 200 na Graph v25.0, primeira página com 100 modelos `pt_BR`, categorias/estrutura e cursor conferidos. Evidência sem tokens em `previews/whatsapp/qa/meta-live-read.json`.
- TypeScript do projeto e da prévia; ESLint dos arquivos envolvidos.
- 19 testes unitários de política, fornecedor, acesso e serviço; verificam isolamento, papel, atribuição administrativa, URLs, campos canônicos, duplicidade, falhas e segredo de paginação.
- Testes de navegador do protótipo: 15 verificações. Biblioteca: login/401, origem/403, paginação, status PENDING, download, timeout e mobile; zero erros JavaScript. Criação nesses testes usa respostas simuladas, nunca POST real na Meta.
- Pendente: titular entrar na prévia com sua conta administrativa, selecionar Ivan e concluir a primeira criação real. Sem comprovação de criação/aprovação externa. Campanhas, conversas, relatórios e editor livre da prévia continuam demonstrativos.
- Nenhuma migration, deploy, reinício de produção, envio de mensagens ou criação de modelos feita pelo agente.

Referência: [Template Library da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-library).

## Publicação autorizada e verificada na VPS — 07/12/2026

O titular solicitou explicitamente a publicação após a entrega local. Release de código `e1034ed38715eef29ff494d279bd6f88c3f94971`, baseada na então ativa `359acaf474f3afbece3ddefc480bb92a03a355cb`, publicada em a/3130. A anterior permanece saudável em b/3131 para retorno com `release.sh activate b`.

Foram publicados o backend compartilhado, endpoint da biblioteca e três entradas de modelos nos painéis cliente/admin. O aplicativo demonstrativo de localhost não foi enviado à VPS. Sem migration/configuração. TypeScript, ESLint sem avisos e 16 testes da release passaram. Build Docker concluído com 145 páginas. Candidato e HTTPS público confirmaram SHA, home/login 200, páginas protegidas 307, APIs privadas 401 sem sessão, 20 assets 200 e Inngest GET assinado 200/67 funções. Health externo também confirmou o SHA. Registro de código e documentação na branch `codex/meta-library-20261207`.

A publicação não criou modelos nem enviou mensagens. Teste autenticado e primeira criação real na conta do Ivan permanecem a cargo do titular. A evidência de consulta real à biblioteca, anterior à publicação, continua registrada acima; ela não substitui a homologação de criação.
