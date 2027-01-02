# Mapa de permissões das redes (31/12/2026)

Pedido do titular: obter o máximo de permissões para publicar, atender (direct e comentários), captar leads, anunciar e analisar, somente nos apps da ConnectyHub. Portais lidos em 31/12, sem enviar nada. Chave do Gemini fica em outra conta por decisão do titular: não mexer.

## Situação

| Rede | Aprovado | Em análise ou parado |
|---|---|---|
| Meta | Publicar em Página e Instagram, comentários, direct, Messenger, anúncios, formulários de lead, métricas, WhatsApp oficial | Nada em análise |
| Threads | `threads_basic`, `threads_content_publish`, `threads_manage_insights` | Demais só para teste |
| TikTok (developers.tiktok.com) | `user.info.basic`, `video.list`, `video.publish`, `video.upload` | Direct Post em análise desde 22/12/2026 (e-mail do TikTok, referência 20261222181136, prazo de 2 a 4 semanas: 05 a 19/01/2027); publicação pelo painel fechada até lá |
| Google | Marca verificada; escopos não confidenciais em uso | Acesso a dados parado: vídeo não mostra o consentimento |
| LinkedIn | Nenhum produto | Community Management API em análise |

## A pedir

1. **TikTok API for Business** (portal separado, business-api.tiktok.com; login e app ainda não verificados):
   - app com Ad Account Management, CTX Events Management e Measurement, mais Ads, Audience, Reporting, Lead Management, Ad Comments, Pixel e TikTok Accounts;
   - TikTok Accounts (comentários orgânicos, menções, tendências) exige o Accounts API Access Application Form;
   - Business Messaging (direct): beta aberta na América Latina; exige app aprovado e revisão de segurança e privacidade. Contas do EEE, Suíça e Reino Unido fora.
2. **Meta**, pacote único:
   - Threads: `threads_read_replies`, `threads_manage_replies`, `threads_manage_mentions`, `threads_keyword_search`, Trending Topics, `threads_delete`;
   - Instagram sem Página: `instagram_business_basic`, `_content_publish`, `_manage_comments`, `_manage_insights`, `_manage_messages`;
   - Atendimento: Human Agent (7 dias), Business Asset User Profile Access, `instagram_manage_engagement`;
   - Análise: Instagram Public Content Access; Page Public Content Access;
   - Vendas: `catalog_management`, `whatsapp_business_manage_events` (código pronto), `instagram_shopping_tag_products`, `instagram_manage_events`;
   - Messenger: `paid_marketing_messages`, `marketing_messages_messenger`, `pages_utility_messaging`.
3. **Google:** `youtube.force-ssl` (ler e responder comentários). Incluir antes do novo vídeo, para gravar uma vez só. A política do YouTube exige consentimento prévio e específico para comentário automático.
4. **LinkedIn:** aguardar Community Management (Páginas, comentários, métricas). Depois: Lead Sync, Advertising e Conversions. Perfil pessoal pede Share on LinkedIn, que o portal não deixa somar ao app atual.

## Sem permissão nova

- Anúncio no Status do WhatsApp: usa permissões já aprovadas; o Status só pode ser escolhido junto com Instagram Stories. Não há `whatsapp_positions` no código.
- TikTok por rascunho (`video.upload`): aprovado; o cliente conclui no aplicativo; até 5 rascunhos pendentes em 24 h. Não implementado. O texto enviado ao TikTok em dezembro dizia que não pedíamos esse escopo.

## Não encontrado nas documentações lidas

Direct do Threads, mensagem privada do YouTube e caixa de entrada de Página do LinkedIn.

## Regra das revisões

Meta, Google e TikTok recusam permissão que o app não usa ou não demonstra. Construir a função, gravar e só então pedir. Nada enviado sem autorização do titular.

## Comentários do YouTube e do Threads (construído em 31/12, não publicado)

- Tela em Redes sociais › Comentários; tabelas na migração `0387_social_comments.sql`; rotina `connectyhub-social-comments`; Max usa `/api/dashboard/social/comments`.
- Modos: desligado (padrão), com aprovação e automático. O automático exige autorização expressa, guardada com data e pessoa. Trocar de canal ou desconectar apaga a autorização e os comentários.
- O agente responde só comentários novos feitos direto na publicação. Texto com link espera conferência. Envio sem confirmação da rede nunca é repetido.
- Limites: YouTube 30 respostas por empresa e 100 na plataforma por dia (cada uma custa 50 das 10.000 unidades diárias, somadas entre todos os clientes); Threads 100 por empresa. Pedir aumento de cota ao Google antes de abrir para muitos clientes.
- Chaves: `YOUTUBE_COMMENTS_ENABLED`, `THREADS_COMMENTS_ENABLED` (todos) e `..._COMMENTS_ORGANIZATIONS` (só a empresa que grava a demonstração). Desligadas, a aba não aparece.
- Falta: publicar; incluir `youtube.force-ssl` no projeto do Google; ligar para a ConnectyHub, reconectar, testar com comentários reais e gravar os vídeos; citar comentários na privacidade pública (com ok do titular). Nada foi testado com as redes nem com a IA reais.

## TikTok for Business

Em 31/12, com autorização do titular, foram enviados o cadastro de desenvolvedor (Technology Company, e-mail contato@connectyhub.com.br, prazo informado de até 3 dias) e o aplicativo **ConnectyHub**, que aparece como `Pending`. Nada aprovado ainda.

- **Pedidas (20 de 32):** Ad account, Ads, Audience, Reporting, Measurement, Creative, Pixel, DPA catalog, Lead, Ad comments, Business Plugin, Automated rules, TikTok Shop, Offline events, Ad diagnosis, Mentions, CRM event, Business recommendation, CTM event e Custom conversion.
- **TikTok accounts (publicar, comentários e métricas da conta) não foi pedida:** exige antes o Accounts API Access Application Form, com razão social, documento da empresa ou Business Center verificado, casos de uso, gravação de tela ou protótipo e aceite. Mensagens diretas têm análise própria.
- **App recusado (visto em 01/01/2027):** a descrição não explica o uso de cada permissão pedida. Não é recusa da empresa nem do site. Reenviado em 01/01/2027 com ok do titular; aprovado no mesmo dia (App ID 7725939400911142930). Mesmas 20 permissões e este texto: "SaaS for Brazilian SMBs. Each client authorizes its own ad account (Ad account) to: run campaigns (Ads, Creative, Automated rules); target (Audience); track sales (Pixel, Business Plugin, Measurement, Custom conversion, Offline, CRM and CTM events); see results (Reporting, Ad diagnosis, Business recommendation); send leads to its CRM (Lead); sync products (DPA catalog, TikTok Shop); answer comments and mentions (Ad comments, Mentions). Clients see only their own data. New integration."
- **Formulário Accounts API enviado em 31/12**, com ok do titular; a página confirmou "Enviado". Foi com razão social, cartão CNPJ, e-mail da conta TikTok for Business, estimativa de 10 a 200 contas, Technology Company, aceite de uso e o vídeo do protótipo (1min05, cliques do titular, cópia local em `output/tk-video/`). O texto declara que as telas usam dados de exemplo e que as chamadas ao TikTok serão ligadas após a aprovação. Não reenviar: vale só o último envio. **Falta:** pedir o escopo TikTok accounts no app, quando ele sair de `Pending`.
- **Symphony Seedance não foi pedida:** exige aceitar os TikTok Creative GenAI Terms; depende do titular.
- **Fora por não haver uso no produto:** App management, Reach & frequency, TikTok One, TikTok Creator, Brand Safety, Partner insights, Payment portfolio, Minis, Business verification e Incentive. O portal avisa que pedir permissão desnecessária leva à rejeição do pedido.
- **Retorno cadastrado:** `/api/dashboard/social/tiktok-business/callback`. Esse provedor ainda não existe no código.
- A partir de 01/01/2027 os endpoints antigos de criação de campanha deixam de aceitar vários objetivos; desenvolver direto nas Upgraded Smart+ APIs.

### Pedido único de 01/01/2027 (enviado com ok do titular)

- Ao abrir o app aprovado, sete das 20 permissões pedidas antes, mais Custom conversion, estavam desmarcadas. O pedido novo marcou: **TikTok accounts**, Offline events, Ad diagnosis, Mentions, CRM event, Business recommendation, CTM event, Custom conversion, Brand Safety e Business verification, com justificativa por permissão. O portal mostra `Approved` e `Scope of Permissions Change Pending`: o que já estava aprovado continua valendo.
- Fora do pedido: App management, Reach & frequency, TikTok One, TikTok Creator, Partner insights, Payment portfolio, Minis, Incentive (sem uso no produto) e Symphony Seedance (exige aceitar termos de IA).
- **Direct (Business Messaging API):** Brasil aceito (fora EEE, Suíça, Reino Unido; EUA exige outra revisão). [Guia oficial](https://business-api.tiktok.com/portal/docs?id=1832184145137922). Começa pelo Data Security and Privacy Review Intake Form, **enviado em 01/01/2027** com ok do titular (a página confirmou "Enviado"; não reenviar): primeiro pedido, região LATAM, app 7725939400911142930, responsável Magno com magno@connectyhub.com.br. O TikTok responde em até 10 dias úteis com um questionário de segurança; a análise leva de 2 a 4 semanas. Pede política de segurança, controle de acesso, duas etapas para administradores, criptografia dos dados guardados, verificação de falhas e plano de incidentes. Só funciona em conta com Advanced Access ou empresa verificada.
- **TikTok Social MCP (`tt-ads-mcp-organic-social`):** segundo a documentação, não pede análise do app: registro automático e autorização do dono da conta. Dá métricas do perfil e dos vídeos, comentários (ler, responder, curtir, ocultar), menções e pesquisas em alta. Publicar ainda não funciona por ele, e não tem direct. Nada programado nem testado; conferir no uso real se aceita contas de clientes.

## TikTok Shop e Partner Center (pesquisado em 31/12/2026)

- **Situação em 01/01/2027:** parceiro aprovado. As quatro categorias constam como "Aprovado" em Minha conta, notificadas em 31/12/2026 às 18:10, mercado Brasil: Colaborações do criador, Conteúdo com produtos à venda, Gerenciamento multicanal e Suporte ao cliente.
- **Aplicativo criado em 01/01/2027, em rascunho:** "ConnectyHub", público, Gerenciamento multicanal, ID 7725349903707637512, Brasil / Vendedores locais. Retorno: `https://www.connectyhub.com.br/api/dashboard/integrations/tiktok-shop/callback` (rota ainda não existe no código). Suporte: o e-mail público da política de privacidade. O segredo não foi aberto nem copiado.
- **31 permissões disponíveis, 23 ligadas em 01/01/2027** (fora: saúde da conta de criador, produtos globais, loja global e resgate; o acesso a dados confidenciais de pedidos ainda precisa ser solicitado): saúde da conta (ler, gerenciar, criador), financeiro, envio (básico, pacotes, status de entrega), logística, notas fiscais, informações de resgate, pedidos (dados pessoais), produtos (ler, alterar, excluir, otimizar), produtos globais (categoria, ler, alterar, excluir, tradução de imagem), loja global, vitrine (ler, alterar), promoções (ler, alterar), devoluções, crescimento (ler, gerenciar), mensagens da Central do Vendedor, lojas autorizadas e carrossel com produtos.
- **Falta:** questionário de segurança e privacidade (em inglês; pede políticas publicadas de segurança, acesso, classificação de dados e incidentes, gestão de vulnerabilidades, países dos dados, encarregado de dados e exclusão ao fim do contrato, com anexos), programar a integração (não há código do TikTok Shop), anúncio em português e avaliação do aplicativo. Nada disso foi enviado. Políticas e respostas em rascunho: `docs/seguranca/`. Cada aplicativo aceita uma única categoria, que não muda depois.

- **O que é:** portal separado do TikTok for Business, em `partner.tiktokshop.com`. É por ele que um sistema ganha acesso às lojas do TikTok Shop de quem autorizar.
- **Tipo certo para a ConnectyHub:** App developer (ISV), aplicativo público, região Brasil e mercado Brasil. Usar um e-mail que **não** esteja ligado a uma loja do TikTok Shop, senão o portal só permite cadastro de vendedor. Exige documento da empresa.
- **Categoria do aplicativo não pode ser trocada depois.** Candidata: eCommerce Management > Multi-Channel Management (produtos, estoque, pedidos, envio, financeiro). Atendimento (Customer Support) e afiliados (Creator collaborations) são categorias próprias, possivelmente outros aplicativos. As categorias abertas para o Brasil só aparecem dentro do cadastro.
- **Parceiro de afiliados (TAP):** categoria listada para o Brasil, liga lojas a criadores. É serviço de agência, com operação humana; não é o primeiro passo.
- **Dropshipping, regra oficial do Brasil** ([Política de Envio](https://seller-br.tiktok.com/university/essay?knowledge_id=1442971111884545&lang=pt-BR)): proibido usar fornecedor ou logística internacional; proibido listar produto comprado, organizado ou enviado por outro varejista ou marketplace; estoque nos depósitos brasileiros cadastrados pelo vendedor. Existe categoria de aplicativo "Dropshipping" no portal global, mas ela não muda essa regra.
- **Em aberto:** se o depósito de um fornecedor brasileiro parceiro pode ser cadastrado como depósito do vendedor. Perguntar ao TikTok por escrito antes de construir.
- **Caminho sem estoque:** afiliado do TikTok Shop, com comissão por venda; loja vende, envia e emite nota.
- **Cadastro em 31/12:** a conta no Partner Center já existia com o e-mail da ConnectyHub. Nome e contato enviados com ok do titular; nome "em análise" e área de desenvolvedor liberada. As quatro categorias foram **enviadas em 31/12 e estão "Em análise"**, com ok do titular, comprovante do CNPJ e documento da representante anexado pelo próprio titular. O portal avisou, só no último envio, que o e-mail de contato tinha chegado mascarado; foi redigitado antes de enviar. Se as outras três forem devolvidas, conferir primeiro esse campo. Escolhas: Brasil/Brasil, Desenvolvedor de aplicativos, categorias Gerenciamento multicanal, Suporte ao cliente, Colaborações do criador e Conteúdo com produtos à venda. O portal informa revisão de 3 a 5 dias úteis e aceita novas categorias depois, em outro pedido.
- **Dropshipping existe como categoria para o Brasil** no cadastro. O assistente do Partner Center disse não ter encontrado autorização expressa para cadastrar o depósito de um fornecedor como depósito do vendedor. Ficou fora até o TikTok responder.

## TikTok Social MCP e TikTok Shop para quem vende em live (pesquisa de 02/01/2027)

- **Social MCP** (`tt-ads-mcp-organic-social`): porta oficial que não depende da aprovação do nosso app; o dono autoriza no TikTok. Dá comentários (ler, responder, curtir, ocultar), números diários de até 60 dias, alcance e tempo assistido. Não publica e não tem direct. Menções podem exigir conta com acesso avançado. Nada disso foi testado ainda com conta real.
- **TikTok Shop, na documentação:** produtos, estoque, preço, promoções, cupons, pedidos, devoluções; conversa com compradores da loja; afiliados e vídeo com produto; números da live em tempo real para a conta do criador e minuto a minuto depois que a live termina.
- Não encontramos API para ler o chat da live nem para fixar produto durante ela.
- **Disponibilidade no Brasil não conferida** página por página.
- Cada app do Shop tem uma só categoria. O nosso é Gerenciamento multicanal; atendimento de compradores e recursos de criador pedem outros apps (Suporte ao cliente, Colaborações do criador, Conteúdo com produtos à venda).
