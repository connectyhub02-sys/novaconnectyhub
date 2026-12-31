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
