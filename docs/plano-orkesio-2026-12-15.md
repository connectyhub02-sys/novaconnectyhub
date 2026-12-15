# Plano: migrar da uazapi para o Orkesio e aproveitar os recursos novos (15/12/2026)

Base: [orkesio-atualizacao-2026-12-15.md](orkesio-atualizacao-2026-12-15.md) (o que mudou) e duas leituras da documentação do Orkesio (índice `llms.txt`, referência de mensagens, Business, proxy, MCP, SDK, acessos, Orkesio Web, campanhas, webhooks e erros).

## Onde estamos

- **Servidor atual:** `***.uazapi.com`, versão 3.1.5 (14/12/2026), 6 números conectados. Já responde às rotas novas do Orkesio.
- **Credenciais:** ficam na Sala de Manutenção (cofre, integração `uazapi`): `UAZAPI_BASE_URL`, `UAZAPI_ADMIN_TOKEN` e `UAZAPI_WEBHOOK_SECRET`.
- **Token de cada número:** fica criptografado em `whatsapp_instances`.
- **Painel, usa hoje:**
  - perfil comercial (leitura);
  - catálogo e coleções (sincronização da loja);
  - etiquetas (etapas do funil);
  - contatos, Status e canais;
  - privacidade;
  - verificação de número no cadastro;
  - histórico (aprender com o histórico);
  - presença (digitando/gravando);
  - transcrição de áudio;
  - limites de conversa;
  - reações automáticas;
  - registro de ligação recebida.
- **Painel, não usa:**
  - editar perfil comercial;
  - respostas rápidas;
  - bloqueios;
  - proxy;
  - fazer ligação;
  - mensagem de evento (convite de agenda);
  - botão Pix nativo;
  - recibos de leitura;
  - webhook assinado;
  - tratamento de número banido.
- **API pública:**
  - rotas próprias: `/instances`, `/messages`, `/chats`, `/contacts`, `/webhooks`, `/catalog`, `/usage`;
  - repasse das rotas antigas em `/provider/*`, gerado da especificação antiga da uazapi;
  - eventos de webhook com os nomes antigos.

## Fase 0 — Verificar antes de trocar (sem mudar nada)

1. **Painel do Orkesio** (pelo Chrome que você deixou conectado; só leitura):
   - qual é a URL nova do servidor (`{subdomínio}.orkesio.dev`);
   - qual é o plano, e se inclui proxy e webhook assinado;
   - se há data para desligar as rotas antigas.
2. **Confirmar que a URL nova é o mesmo servidor.**
   - Comparar `GET /status` nas duas URLs (versão, build e os mesmos 6 números).
   - Testar o token de um número na URL nova com `GET /inbox/status` e o cabeçalho `inboxid`.
   - **Se for o mesmo servidor:** os números continuam conectados e só trocamos a URL.
   - **Se for um servidor novo:** cada cliente teria que ler o QR code de novo. Nesse caso paramos e decidimos juntos, cliente por cliente.
3. **Ler o que faltou na documentação:**
   - guias "Enviar mensagens" e "Como funciona" (contra bloqueio);
   - páginas de conexão do MCP;
   - preço do proxy;
   - rotas de status, canais e grupos.

> Gerar credencial nova ou mudar qualquer configuração no painel do Orkesio é ação na conta: eu peço sua confirmação em cada uma, na hora.

### Resultado da Fase 0 (15/12/2026, só leitura)

**Painel do Orkesio** (assinatura `connectyhub`):
- **Plano:** Servidor Lite, até 100 números, R$ 138/mês, ambiente dc10, cliente desde 13/03/2026, pago até 13/01/2027.
- **Aviso oficial no painel:**
  - o endereço novo é `https://connectyhub.orkesio.dev`;
  - o antigo (`connectyhub.uazapi.com`) "continua funcionando";
  - o **Admin Token continua o mesmo**;
  - não é preciso alterar integrações nem webhooks.
- **Datas:** nenhuma data de desligamento foi anunciada, nem no painel nem na documentação.
- **Regenerar Admin Token:** existe, mas **derruba o token atual na hora**. Não usar sem antes trocar o token no cofre.

**Mesmo servidor:** confirmado. Os dois endereços:
- apontam para o mesmo IP (116.202.152.37);
- têm a mesma versão e build (3.1.5, revisão 28a265ac3);
- mostram os mesmos 6 números, todos conectados e com a mesma lista;
- aceitam o Admin Token atual nos dois.

**Token dos números:** funciona nas rotas novas com o cabeçalho `inboxid` (`/access/me`, `/inbox/status`, `/inbox/limits`, `/inbox/proxy`, `/webhooks`).

**Estado dos 6 números:**
- todos são WhatsApp Business, com perfil comercial lido em `GET /business-profiles/me`;
- todos podem iniciar conversas, sem restrição;
- todos **já usam o proxy interno do Orkesio no Brasil** (`internal`/`managed_pool`), sem erro, sem cobrança extra (o plano não cobra à parte);
- todos usam o webhook no formato antigo (`v1`), ligado.

**Documentação lida:**
- **Rotas corretas:**
  - perfil: `GET`/`PATCH /business-profiles/me`;
  - categorias: `GET /business-categories`;
  - regiões do proxy: `GET /proxy-regions/countries` e `/proxy-regions/cities`.
- **Webhook novo:**
  - criação e formato: `POST /webhooks`, até 5 por número, formato `orkesio`, o segredo vem só na criação;
  - assinatura: padrão Standard Webhooks (HMAC-SHA256 de `id.timestamp.corpo`, chave do `whsec_` em base64, 5 min de tolerância);
  - novas tentativas: 0 a 3 (10 s, 1 min, 5 min), só para falha de conexão, 429, 502 ou 503;
  - falhas: `message.received` e `message.sent` ficam guardadas 24 h para reenvio;
  - desligamento: o webhook se desliga sozinho após 24 h e 10 falhas.
- **Limites:**
  - de envio: fila com 1 a 3 s entre mensagens; mensagem parada por 1 h expira;
  - `reachout_timelock` e `new_chat_limit` voltam com o código 463;
  - `account_restricted` volta com 403.
- **Não documentados:** limites de requisição por número e aquecimento (warmup).
- **MCP:** `https://connectyhub.orkesio.dev/mcp` com `token` + `inboxid` (+ `mcp-scope: write`), ou OAuth em `mcp.orkesio.com`. São 13 ferramentas.

**Consequência para a Fase 1:**
- **Não é preciso criar credencial nova:** a troca é só da URL, e o Admin Token e os tokens dos números continuam valendo.
- **Fase 4.3 (proxy):** vira só "mostrar no painel" e permitir escolher estado e cidade. O proxy já está ligado em todos.

## Fase 1 — Sala de Manutenção: URL e chaves do Orkesio

1. **Renomear a integração** para "Orkesio (WhatsApp)", com os campos:
   - URL do servidor (`ORKESIO_BASE_URL`);
   - Admin Token (`ORKESIO_ADMIN_TOKEN`);
   - segredo do webhook (`ORKESIO_WEBHOOK_SECRET`).

   Os nomes antigos `UAZAPI_*` continuam aceitos como reserva. Assim nada para se um lado demorar.
2. **Botão "Testar conexão":**
   - chama `GET /status`, para versão e números;
   - chama `GET /access/me` com o token de um número.
3. **Trocar com volta garantida:** a URL antiga fica guardada. Se o teste falhar depois da troca, volta com um clique.
4. **Saúde no painel:** versão do servidor, números conectados e data da última verificação.

Cliente final: nada muda. A URL é só nossa, e os números seguem conectados se a Fase 0 confirmar que é o mesmo servidor.

## Fase 2 — Base técnica (uma vez, serve para todo o resto)

1. **Novo cliente Orkesio no código:**
   - cabeçalhos `token` + `inboxid`;
   - leitura do erro novo (`{error, message}`);
   - regra de repetir ou não repetir por código: repetir `rate_limited` e `unavailable`; nunca repetir `account_restricted` e `new_chat_limit`.
2. **Migração gradual:** as chamadas atuais seguem funcionando, e cada recurso novo já nasce no formato novo. As antigas vão sendo trocadas aos poucos.
3. **Catálogo de operações da Manutenção** atualizado a partir da OpenAPI do Orkesio (`/docs/openapi.yaml`).

## Fase 3 — Webhook novo (prioridade máxima)

1. **Criar em cada número um webhook no formato Orkesio:**
   - segredo próprio;
   - 3 novas tentativas (10 s, 1 min e 5 min);
   - só os eventos que usamos.
2. **Nova rota nossa `/api/webhooks/orkesio`:**
   - verifica a assinatura HMAC (`Webhook-Id`, `Webhook-Timestamp`, `Webhook-Signature`);
   - descarta repetidos pelo `id` do evento;
   - traduz para o mesmo processamento de hoje.
3. **Período em paralelo:** os dois webhooks rodam juntos. Comparamos se nada se perde e depois desligamos o antigo.
4. **Tela na Manutenção:** saúde do webhook e falhas, com botão de reenviar.

Ganho: mensagem não se perde em deploy ou reinício, e a segurança é melhor que o segredo fixo de hoje.

## Fase 4 — Agentes e painel (clientes que usam o painel da ConnectyHub)

| # | Recurso | O que o cliente vê |
|---|---|---|
| 4.1 | Número banido, desconectado ou restringido (`inbox.status` com motivo; `account_restricted`, `new_chat_limit`) | O agente para de enviar e aparece um aviso no painel e no celular: "seu número foi restringido até X; não envie mensagens novas" |
| 4.2 | Checar limite antes de follow-up e reativação (`GET /inbox/limits`) | O agente não insiste quando a cota de conversas novas acabou, o que evita bloqueio |
| 4.3 | Proxy regional por número (`PATCH /inbox/proxy`, país `br`, estado e cidade da loja; confirmar com `effective_mode`) | Menos bloqueio. Na conexão do número aparece "Conexão protegida (Brasil / SC / Brusque)" |
| 4.4 | Ligação perdida (`call.log`) | O agente responde: "vi que você ligou, posso ajudar por aqui?" |
| 4.5 | Reação do cliente (`message.reaction`) | Um 👍 depois do resumo do pedido vale como confirmação |
| 4.6 | Origem do anúncio (`referral`, `track_source`) | O arquivo do lead mostra qual anúncio trouxe a conversa |
| 4.7 | Verificar número antes de enviar (`POST /numbers/check`) | Follow-up e aviso não vão para número sem WhatsApp |
| 4.8 | Recibos (`GET /messages/{id}/receipts`) | No pedido aparece "cliente leu o aviso às 14:32" |
| 4.9 | **WhatsApp Business:** editar perfil comercial pelo painel (descrição, endereço, e-mail, horário; um campo por vez), listar categorias | O cliente ajusta o perfil do WhatsApp sem abrir o celular |
| 4.10 | **WhatsApp Business:** catálogo e coleções. Já funciona hoje pela sincronização da loja; revisar com as regras novas (preço em milésimos com moeda, até 10 fotos, status da revisão do WhatsApp) | O cliente vê se cada produto foi aprovado ou recusado pelo WhatsApp |
| 4.11 | **WhatsApp Business:** respostas rápidas (`/replies`, espelhadas no Business com `on_whatsapp`) | As respostas rápidas do painel aparecem também no celular do cliente |
| 4.12 | **WhatsApp Business:** etiquetas. Já usamos; acrescentar `POST /labels/sync` | Etiquetas do celular e do painel sempre iguais |
| 4.13 | Agenda de contatos (`PUT /contacts`): quando o lead vira cliente, salvar o nome na agenda do celular | No celular, o cliente aparece com nome, não só com o número |
| 4.14 | Bloqueios (`PUT /blocks`) pelo painel | Bloquear golpista ou spam com um clique no Atendimento |
| 4.15 | Convite de agenda (`type: event` com lembrete) | Agendamentos chegam como evento do WhatsApp, com lembrete automático |
| 4.16 | Botão Pix nativo (`type: payment` com `pix_key`) | Opção de cobrança direto na conversa, além do checkout |
| 4.17 | Histórico de até 365 dias na conexão (`history_days`) | Mais material para "Aprender com meu histórico" |

Disparo em massa no painel continua só pelo oficial da Meta (regra registrada). As campanhas do Orkesio entram só na API pública.

### Resultado da fase 4 (15/12/2026, local, ainda não publicado)

- **4.1 e 4.2:** a restrição do número fica guardada em `metadata.orkesio_restriction`. Ela vem da resposta de envio (`account_restricted`, `new_chat_limit`, `reachout_timelock`), da conferência de `GET /inbox/limits` a cada 30 min e do evento `inbox.status`. Enquanto o número estiver restrito, mensagem para quem nunca escreveu não sai e volta 409 `new_chat_restricted`; conversa já iniciada continua normal. O banimento aparece em WhatsApp Business.
- **4.3:** a aba "Proteção" em WhatsApp Business escolhe estado e cidade do proxy do Brasil.
- **4.4:** já existia (resposta automática à ligação perdida, a cada 6 h).
- **4.5:** a instrução do agente agora diz que uma reação positiva à última pergunta de confirmação vale como "sim".
- **4.6:** a ficha técnica do lead mostra "Veio do anúncio", com o título e o link.
- **4.7:** antes da primeira mensagem para quem nunca escreveu, o sistema pergunta ao WhatsApp se o número existe (`/chat/check`, com cache). Se não existir, volta 422 `not_on_whatsapp`. Se a consulta falhar, a mensagem sai.
- **4.8:** não entra. Recibos só existem para grupos; o recibo de leitura de conversa individual já chega pelo webhook v1.
- **4.9, 4.11 e 4.14:** tela nova WhatsApp Business (perfil, respostas rápidas, bloqueados, proteção) e botão "Bloquear" no Atendimento.
- **4.10:** o status da revisão é lido a cada 6 h e aparece no cartão do produto ("Recusado pelo WhatsApp", "Em análise no WhatsApp").
- **4.12:** `POST /labels/sync` roda antes de criar etiqueta de etapa, para não duplicar.
- **4.13:** quando o pagamento é aprovado, o cliente é salvo na agenda do celular. Um contato que o dono já salvou nunca é renomeado.
- **4.15:** agendamento marcado ou remarcado também chega ao cliente como convite de evento do WhatsApp, com lembrete 1 h antes.
- **4.16:** não entra. O botão "Copiar Pix" que já usamos leva o código da cobrança e confirma o pagamento sozinho; o Pix nativo só manda a chave, sem ligação com o pedido.
- **4.17:** conexão nova de número de cliente pede 365 dias de histórico.

## Fase 5 — API pública e documentação (clientes que usam a nossa API)

1. **Formato novo ao lado do atual (`/api/v1`), sem quebrar ninguém:**
   - rota única de envio com `type`;
   - `GET /messages` com cursor e filtros, incluindo anúncio;
   - recibos;
   - `/campaigns` com pausa automática quando a conta é restringida;
   - limites;
   - verificação de números;
   - perfil comercial;
   - respostas rápidas;
   - bloqueios;
   - agenda;
   - proxy, com o nosso nome.

   Sempre com a nossa chave, as nossas regras e a nossa cobrança.
2. **Webhooks da ConnectyHub no padrão Standard Webhooks:**
   - assinatura HMAC;
   - novas tentativas;
   - eventos com os nomes novos (`message.received`, `message.status`...);
   - os nomes antigos continuam como opção.
3. **Níveis de chave** iguais aos do Orkesio (leitura, envio, gestão, admin), para o cliente dar a um parceiro uma chave que só faz o necessário.
4. **Especificação regenerada** a partir da OpenAPI do Orkesio (`scripts/generate-connectyhub-openapi.mjs`), mantendo bloqueadas as rotas de administração e as globais.
5. **Documentação nova:**
   - códigos de erro (o que repetir e o que não repetir);
   - guia contra bloqueio;
   - campanhas;
   - verificação de assinatura;
   - migração do formato antigo;
   - `llms.txt` para agentes de IA.
6. **MCP da ConnectyHub:**
   - **ferramentas:** conversas, mensagens, leads, catálogo, pedidos e envio;
   - **segurança:** só leitura por padrão e escrita só com permissão;
   - **conexão:** para os clientes ligarem Claude, ChatGPT, n8n ou Cursor na nossa API.
7. **Não usar o Orkesio Web embutido para clientes.** Ele mostra `app.orkesio.com` e o provedor; o nosso Atendimento já cumpre esse papel.

### Resultado da fase 5 (15/12/2026, local, ainda não publicado)

- **Rotas novas:**
  - o proxy `/api/v1/provider/*` manda o `inboxid` e aceita as rotas do formato Orkesio (limites, proteção, perfil, respostas, bloqueios, agenda, números, etiquetas);
  - ficam bloqueados `/inboxes`, `/inbox/delete`, `/inbox/token`, `/access/tokens` e `/webhooks` (o nosso webhook assinado mora lá);
  - `POST /messages` e `/campaigns` no formato novo também ficam bloqueados (403 `send_route_not_allowed`), porque pulariam o nosso registro de envio.
- **Pausa de campanha:** quando o número é restringido, as campanhas em andamento ou agendadas são pausadas, nunca apagadas.
- **Webhooks:**
  - cabeçalhos Standard Webhooks (`webhook-id`, igual nas novas tentativas; `webhook-timestamp`; `webhook-signature`);
  - campo `type` com os nomes novos. O `event` e o `x-connectyhub-signature` continuam.
- **Níveis de chave:** leitura, envio, gestão e completa.
- **Especificação:** 206 rotas, contra 177. As rotas novas vêm de `docs/orkesio-v2-supplement.yaml`, escrito a partir do que conferimos no servidor. A OpenAPI nova do Orkesio não foi baixada: falta a permissão do titular para o download.
- **Guia:** `/docs/api/whatsapp/guide.md` cobre erros, como evitar bloqueio, campanhas, assinatura, migração e MCP. O guia e o MCP entraram no `llms.txt`.
- **MCP:**
  - endereço `POST /api/mcp`: HTTP sem estado, chave da ConnectyHub;
  - ferramentas: números, conversas, mensagens, contatos, catálogo, limites e envio de texto;
  - a chave só vê as ferramentas do nível dela.
- **Orkesio Web embutido:** não usamos, como decidido.

## Fase 6 — Emojis

O que encontramos:
- Os agentes mandam emojis comuns (👍 😊 😂 🫶). No celular, eles aparecem com o desenho do próprio WhatsApp.
- O desenho de "figurinha" aparece no **nosso painel**. O Windows desenha os emojis no estilo dele, diferente do celular.
- Alguns emojis saem sem o marcador de cor (ex.: ☺), e em alguns aparelhos ficam preto e branco.
- Emojis muito novos (🫨 🫶 🥹) aparecem como quadradinho em celulares antigos.

Plano:
1. Confirmar com um print onde está o emoji esquisito (painel ou celular).
2. **Painel:** desenhar os emojis das conversas com a fonte Noto Color Emoji (licença livre, a mesma família dos celulares Android). O desenho exato do WhatsApp é proprietário e não pode ser copiado.
3. **Agentes:**
   - lista curta de emojis permitidos, comuns e compatíveis com celulares antigos;
   - acrescentar o marcador de cor (`FE0F`) automaticamente;
   - instrução no prompt para usar no máximo um emoji por mensagem.

### Resultado da fase 6 (15/12/2026, local, ainda não publicado)

- **Painel:** as bolhas de conversa (Atendimento e WhatsApp oficial) desenham os emojis com a Noto Color Emoji, por `next/font`, carregando só os pedaços usados. O texto continua na Geist.
- **Agentes:**
  - emojis de 2021 para cá viram equivalentes antigos (🫶 → ❤️, 🥹 → 😊...);
  - o marcador de cor `FE0F` entra onde faltava (☺ ❤ ✔). © ® ™ ficam como texto;
  - a instrução manda usar no máximo um emoji comum por mensagem, e nenhum em reclamação ou cobrança.
- **Pendente:** o print para confirmar onde o emoji aparecia estranho, se no painel ou no celular. As duas frentes foram tratadas.

## Fase 7 — Compliance de produtos em toda a plataforma

O Compliance existe (`/admin/compliance-produtos`, tabela `platform_product_compliance_rules`), mas:
- **Menu:** fica em Comercial → "Revisão de produtos" (decisão do titular: manter o nome).
- **Regras:** quem liga, desliga e cria regras é só o titular, pela tela. O Claude não mexe nas regras.
- **Alcance limitado:** a regra só vale hoje para o **agente do WhatsApp** (não oferece, não monta pedido). Ela **não** impede o produto de aparecer:
  - na loja;
  - no catálogo do WhatsApp;
  - nas publicações da Meta;
  - no cadastro do produto.

Plano:
1. Aplicar as regras ativas também:
   - **feito (local, 15/12):** no cadastro e na edição do produto. Regra de bloqueio total impede salvar e mostra o modal "Produto não aceito pela plataforma". Vale também para a importação em massa e para a API pública do catálogo;
   - na loja pública (produto bloqueado não aparece);
   - no checkout (`block_checkout`);
   - na sincronização com o catálogo do WhatsApp (não envia);
   - na criação de publicações e anúncios da Meta.
2. Mostrar no painel do cliente por que o produto foi bloqueado, com a mensagem da regra.
3. Na tela de Compliance, mostrar quantos produtos cada regra pegou e quais.

### Resultado da fase 7 (15/12/2026, local, ainda não publicado)

Nenhuma regra foi ligada nem criada. O código só aplica as regras que o titular ligar:
- **Bloqueio total:**
  - some da loja e da página do produto;
  - não é cobrado;
  - não vai para o catálogo do WhatsApp;
  - não sai em publicação nem em anúncio da Meta (o texto é conferido ao criar e ao publicar).
- **Bloqueio de checkout:** o produto aparece, mas sem compra.
- **Painel do cliente:** o cartão do produto mostra "Não aceito pela plataforma" e a mensagem da regra.
- **Revisão de produtos:** cada regra mostra quantos produtos cadastrados pega e quais. A regra desligada aparece como "seria bloqueado".

## Ordem sugerida

1. Fase 0 (verificação) → Fase 1 (Manutenção) → Fase 2 (base) → Fase 3 (webhook). Isso garante que nada pare se a uazapi mudar de um dia para o outro.
2. Fase 6 (emojis), em paralelo, porque é pequena.
3. Fase 4, itens 4.1 a 4.3 primeiro (protegem os números), depois 4.4 a 4.8 (atendimento) e 4.9 a 4.17 (Business e extras).
4. Fase 5 (API e documentação), por último, porque depende da base pronta.

**Publicação:** nada sobe para a VPS antes de todas as fases estarem prontas (pedido do titular em 15/12/2026). Tudo é feito e testado localmente e sobe de uma vez no final, com backup, ensaio das migrations e registro no estado operacional.

## Checklist da publicação final (fazer na VPS só depois da última fase)

1. **Fase 1:** no cofre (integração `uazapi`), trocar `UAZAPI_BASE_URL` para `https://connectyhub.orkesio.dev`.
   - O Admin Token continua o mesmo.
   - A reserva `connectyhub.uazapi.com` é automática.
   - Rodar "Testar conexão" na Manutenção depois da troca.
2. **Fase 3:**
   - **Banco:** aplicar a migration `0292_orkesio_signed_webhooks.sql` (backup, ensaio e registro).
   - **Inngest:** depois do deploy, rodar `PUT /api/inngest`.
   - **Criação dos webhooks:** a função `connectyhub-orkesio-webhooks` (a cada 30 min, ou pelo botão "Verificar agora" na Manutenção) cria em cada número o webhook assinado `…/api/webhooks/orkesio/<id do número>`. Conferir na Manutenção que os 6 números ficaram cobertos e que chegam eventos.
   - **O webhook antigo (v1) continua ligado.**
   - **Para desligar:** `ORKESIO_SIGNED_WEBHOOKS=off`.
