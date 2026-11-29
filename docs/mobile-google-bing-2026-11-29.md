# Mobile, Google Analytics e Bing — 29/11/2026

## Pedido e diagnóstico

O titular apontou excesso de texto nas telas móveis de publicações/conexões e a propriedade ConnectyHub na Buffalo Mass. Também pediu verificar o cadastro e a conexão do Bing.

A leitura real das duas autorizações Google retornou listas distintas:

- ConnectyHub Interno: conexão registrada em 28/11, propriedade selecionada `478860449` (connectyhub.com.br), com outras propriedades Vision acessíveis pelo mesmo grant.
- Buffalo Mass/Luna: conexão registrada em 24/11 às 18:50 UTC, lista com apenas `457488378` (connectyhub), **sem propriedade selecionada**.

O caminho cliente resolve a empresa da sessão, exige acesso à empresa e consulta somente a credencial `scope=organization`, `organization_id` correspondente. Não utiliza fallback para o token da plataforma. A propriedade da captura veio da autorização gravada na Buffalo, não da consulta interna. Isso não identifica o e-mail da pessoa que autorizou nem comprova a intenção original de usar uma conta de teste. Nenhuma propriedade, credencial ou permissão foi trocada nesta auditoria. A conta correta deve ser escolhida pelo titular no fluxo Google.

## Interface

Navegação social móvel com quatro opções visíveis (Posts, Agenda, Mídias e Contas), cabeçalho compacto, limites e orientações em detalhes expansíveis, botão de upload destacado, destinos em duas colunas e envios anteriores recolhidos. A escolha de guardar/excluir continua visível, incluindo a regra de 24h e preservação das publicações. Controles compartilhados atendem admin e cliente. Tamanhos pequenos agora usam KB em vez de 0 MB.

Conexões com aviso de privacidade expansível e ações Google compactas. Analytics identifica a empresa e explica a origem da lista, com caminho para gerenciar/trocar Google. Bing aparece também em Conexões do cliente; o acesso externo está explicitamente separado de uma integração ainda indisponível.

## Bing: pendência real

Não foram encontrados fluxo OAuth, callback de Bing ou credenciais BING no armazenamento de integrações. A sessão Google existente permitiu entrar no Bing. O site `connectyhub.com.br` está cadastrado e mostra dados de desempenho. Em Settings > API access > OAuth Client, a lista está vazia e informa **3 remaining**, confirmando que não há aplicativo OAuth nessa conta consultada. Não foi criado app, gerada chave, aceito novo termo ou alterada configuração. O status no produto não indica conexão ativa.

A [documentação oficial](https://learn.microsoft.com/en-gb/bingwebmaster/oauth2) requer registrar um cliente OAuth em Bing Webmaster Tools > Settings > API Access > OAuth Client, gerar client ID/secret e cadastrar a URL de retorno. Para relatórios, escolher a permissão de leitura `webmaster.read`, sem habilitar gestão sem necessidade. O acesso à API pode exigir aceite de termos no portal.

Ainda é necessário implementar estado OAuth ligado à sessão e empresa, callback com validação, armazenamento criptografado/renovação por empresa, seleção de site autorizado, consultas/relatórios, desconexão e testes de isolamento. Sem esse caminho, não há botão interno que possa completar uma conexão real. IndexNow/sitemap não substituem essa autorização nem garantem indexação ou posição no buscador.

## Validação

70 testes direcionados aprovados; um teste grande opt-in não executado. TypeScript, ESLint direcionado e diff-check aprovados. Verificação visual local encontrou sobreposição da barra móvel, corrigida antes de ativar. Versão inicial `1083e33c` ativada às 10h37 BRT e final `9685a331` às 10h52 BRT; build/139 páginas e smoke público aprovados. Telas autenticadas do admin e Buffalo via acesso assistido conferidas: navegação móvel em quatro abas, largura 390 px sem overflow horizontal, botão de upload com 44 px, Google preservando a propriedade não selecionada e acesso externo do Bing correto em Conexões. A correção final do carregamento da escolha de retenção passou em nova conferência dos dois painéis; acesso assistido encerrado. Aparelho físico não foi testado. Capturas em `output/mobile-retencao-20261129`; recibos no [relatório de armazenamento](retencao-midias-sociais-2026-11-29.md).
