# Mapa de permissões das redes (31/12/2026)

Pedido do titular: obter o máximo de permissões para publicar, atender (direct e comentários), captar leads, anunciar e analisar, somente nos apps da ConnectyHub. Portais lidos em 31/12, sem enviar nada. Chave do Gemini fica em outra conta por decisão do titular: não mexer.

## Situação

| Rede | Aprovado | Em análise ou parado |
|---|---|---|
| Meta | Publicar em Página e Instagram, comentários, direct, Messenger, anúncios, formulários de lead, métricas, WhatsApp oficial | Nada em análise |
| Threads | `threads_basic`, `threads_content_publish`, `threads_manage_insights` | Demais só para teste |
| TikTok (developers.tiktok.com) | `user.info.basic`, `video.list`, `video.publish`, `video.upload` | Direct Post em auditoria; publicação pelo painel fechada para clientes |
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
- **Formulário Accounts API, respostas prontas (não enviado):** razão social CONNECTYHUB TECNOLOGIA E SERVICOS LTDA (não coincide com "ConnectyHub" do cadastro de desenvolvedor: marcar *No* e informar esse nome); app ConnectyHub; e-mail da conta TikTok for Business (não o contato@); site https://www.connectyhub.com.br; verificação por documento, com o cartão CNPJ entregue pelo titular (aceito pelo TikTok para o Brasil); tipo Technology Company. Falta: gravação de tela ou protótipo, texto final de uso, estimativa de contas e o aceite do titular.
- **Symphony Seedance não foi pedida:** exige aceitar os TikTok Creative GenAI Terms; depende do titular.
- **Fora por não haver uso no produto:** App management, Reach & frequency, TikTok One, TikTok Creator, Brand Safety, Partner insights, Payment portfolio, Minis, Business verification e Incentive. O portal avisa que pedir permissão desnecessária leva à rejeição do pedido.
- **Retorno cadastrado:** `/api/dashboard/social/tiktok-business/callback`. Esse provedor ainda não existe no código.
- A partir de 01/01/2027 os endpoints antigos de criação de campanha deixam de aceitar vários objetivos; desenvolver direto nas Upgraded Smart+ APIs.
