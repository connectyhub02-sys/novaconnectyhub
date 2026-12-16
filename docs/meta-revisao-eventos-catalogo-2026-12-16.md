# Revisão Meta: whatsapp_business_manage_events e catalog_management (16/12/2026)

As duas permissões serão pedidas juntas, numa só submissão. O código está pronto, mas ainda está só
local, no ramo `claude/docs-whatsapp-post-20261216`; nada foi publicado. Nesta preparação a submissão não
foi criada nem enviada.

Situação no app Meta, segundo `meta-api-permissoes-e-revisao-2026-12-07.md`:
- `catalog_management` está em Ready for testing;
- `whatsapp_business_manage_events` está em Ready for testing, ainda sem pedido de revisão.

Confirme no painel da Meta antes de enviar: o estado pode ter mudado.

## Antes de gravar o vídeo

1. **Publicar a versão com tudo** (regra do titular: só depois da última fase) e aplicar as migrations 0297
   e 0298.
2. **Configuração do Embedded Signup** (Meta App Dashboard › WhatsApp › Embedded Signup / configuração do
   Facebook Login for Business usada pelo Chat Meta): acrescentar `whatsapp_business_manage_events` e
   `catalog_management`. Sem isso, a tela da Meta não pede as permissões e o token do número não as recebe.
   - Clientes já conectados precisam reconectar o número para dar o consentimento novo. O painel mostra
     isso: o botão "Ligar medição" só aparece com a permissão; sem ela, a tela pede para reconectar.
3. **Liberar o teste interno.** A API pública responde 409 enquanto `appReview` não for `approved` em
   `src/lib/connectyhub-api/meta-capabilities.ts`. A tela "Medição e catálogo" do painel não depende disso:
   ela checa só a permissão no token do número, que um usuário de teste do app recebe.
   - O vídeo usa o painel; a API e o MCP abrem depois da aprovação.
4. **Montar a conta de teste:**
   - um número oficial conectado;
   - um catálogo do tipo Comércio criado no Gerenciador de Comércio e conectado à mesma conta do WhatsApp;
   - um anúncio de clique para WhatsApp (ou uma mensagem com referral, vinda de um anúncio de teste) para
     mostrar a atribuição "via anúncio".

## whatsapp_business_manage_events: descrição de uso

ConnectyHub is a customer messaging platform for small businesses that use the WhatsApp Business Platform.
After a business connects its own WhatsApp Business Account through Embedded Signup, the owner can open
"Chat Meta > Medição e catálogo" and turn on conversion measurement for that account; ConnectyHub then
creates (or reuses) the account's dataset with POST /{waba-id}/dataset.

When a customer who started the conversation from a Click-to-WhatsApp ad buys or becomes a qualified lead,
the business records the conversion either in that screen or from its own system through the ConnectyHub
API. ConnectyHub sends the event to the Conversions API for Business Messaging with
action_source=business_messaging, messaging_channel=whatsapp, the business's WABA ID and the ctwa_clid
received in the webhook referral. Without a click, it sends the SHA-256 hashed phone number with the
sending phone number ID.

Events are sent only for accounts whose owner turned measurement on and only for that business's own
contacts. Each event ID is accepted once, because the Conversions API does not deduplicate these events.
Click IDs and hashed phones are deleted after the event is sent, and stored ad clicks are deleted after 30
days. The business uses the results in Ads Manager to measure and optimize its own Click-to-WhatsApp ads.

## catalog_management: descrição de uso

ConnectyHub lets small businesses sell over WhatsApp. After connecting its WhatsApp Business Account
through Embedded Signup, the owner opens "Chat Meta > Medição e catálogo". ConnectyHub lists the catalogs
connected to that account (/{waba-id}/product_catalogs), and the owner explicitly links the one to manage.

From then on, the owner can:
- see the catalog's products;
- add or update a product (name, description, price, availability, link and image);
- remove products.

ConnectyHub applies these changes with the Catalog Batch API (POST /{catalog-id}/items_batch) and checks the
result with check_batch_request_status. The business can run the same operations from its own system
through the ConnectyHub API.

ConnectyHub only manages catalogs that are connected to the business's own WhatsApp Business Account and
that the owner linked; it never reads or changes catalogs of other businesses. Product data is used only to
keep the catalog the business shows to its customers on WhatsApp up to date.

## Roteiro do vídeo (um vídeo para as duas)

1. Chat Meta → conectar número → Embedded Signup mostrando o pedido de "eventos de conversão" e "catálogo"
   → concluir.
2. Chat Meta › Medição e catálogo:
   - o número aparece com "Medição desligada";
   - clicar em Ligar medição, e o selo muda para "Medição ligada" (o conjunto de dados foi criado).
3. Abrir uma conversa que chegou por anúncio de clique para WhatsApp e voltar à aba:
   - registrar "Compra" com valor para o telefone desse contato;
   - a lista mostra "Na fila" e, em até um minuto, "Enviado à Meta · via anúncio".
4. Gerenciador de Eventos (Events Manager) → conjunto de dados da conta do WhatsApp → mostrar o evento
   Purchase recebido.
5. Catálogo:
   - clicar em Vincular catálogo e escolher o catálogo da conta;
   - a lista de produtos aparece.
6. Adicionar um produto (código, nome, preço, links https) → Salvar no catálogo. Atualizar produtos depois
   de alguns minutos: o produto aparece.
7. Gerenciador de Comércio → mesmo catálogo mostrando o produto. Voltar e remover o produto pela lixeira.
8. Opcional: mostrar a documentação da API (`/docs/api/oficial`) com as rotas e o MCP.

## Depois da aprovação

- Em `meta-capabilities.ts`, mudar `appReview` de `whatsapp_conversion_events` e `catalog` para
  `approved`.
- Rodar os testes e publicar.
- Atualizar `estado-operacional.md` com a data da aprovação e o primeiro evento real confirmado no
  Gerenciador de Eventos.
- Chaves de integração completa criadas antes desta versão não têm `meta:events:write` nem
  `meta:catalog:write`: o cliente precisa gerar uma chave nova.
