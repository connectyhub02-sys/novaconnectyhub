# ConnectyHub · Integração da API oficial Meta com a Vision

**Entrega de desenvolvimento de 17/12/2026.** Esta versão foi verificada localmente. A publicação e a homologação com uma conta real ainda estão pendentes. Os exemplos usam IDs fictícios. Nenhuma credencial acompanha este material.

## Orientação para o chat da Vision

Compare os fluxos existentes da Vision com o contrato anexo. Implemente a integração no servidor e preserve as conexões atuais durante a transição. Comece em modo de leitura. Apresente a empresa, os canais encontrados, os escopos, as pendências e o plano de teste. Não envie mensagens, não exclua modelos, não altere orçamento e não ative anúncios para testar a conexão.

O OpenAPI 3.1 cobre 54 caminhos e 65 operações documentadas, incluindo operações restritas. Respeite `servers` de cada caminho antes do servidor global. A base comum abaixo já inclui a versão. Não duplique `/meta` nem use o prefixo do WhatsApp por QR.

## 1. Conectar e verificar a empresa

1. No administrativo da ConnectyHub, selecione a empresa correta em **API oficial Meta**. Habilite o projeto e autorize os números. Conecte os ativos de Facebook, Instagram e anúncios na empresa. Selecione a Página e a conta de anúncios. Uma chave de QR existente não habilita a API oficial.
2. Gere uma chave oficial de leitura para o diagnóstico. Para as operações de escrita, use uma chave oficial com os escopos necessários. Guarde o segredo no servidor em `CONNECTYHUB_API_KEY`. Não cole chaves em chats, URLs, logs ou código do navegador.
3. Após publicar a versão, valide o projeto com estas consultas. Use o domínio de homologação se houver um ambiente separado.

```sh
BASE=https://www.connectyhub.com.br/api/v1
curl -sS -H "Authorization: Bearer $CONNECTYHUB_API_KEY" "$BASE/meta/capabilities"
curl -sS -H "Authorization: Bearer $CONNECTYHUB_API_KEY" "$BASE/meta/connections"
curl -sS -H "Authorization: Bearer $CONNECTYHUB_API_KEY" "$BASE/whatsapp/connections"
```

Confira `organization_id` contra a empresa vinculada à Vision e `key_scopes` contra a operação pretendida. Se faltarem esses campos, confirme qual versão está publicada. Não prossiga em caso de divergência de empresa. A chave de leitura com `whatsapp:read` inclui a leitura `meta:read` por compatibilidade, mesmo se esse segundo escopo não vier na lista. Em `data[]`, interprete `supported`, `available`, `reason`, `missing_permissions` e `next_action`. As capacidades indicam o estado da integração. Cada chamada também valida seu escopo e os recursos autorizados. Em `organic_insights`, use apenas as `networks` liberadas.

| Recurso | Escopo da chave | Condição adicional |
| --- | --- | --- |
| Diagnóstico e métricas | `meta:read` | Rede autorizada e perfil selecionado para métricas |
| Números e modelos | `whatsapp:read` | Número autorizado no projeto |
| Alteração e exclusão de modelo | `whatsapp:templates:write` | Variante da conta do número |
| Criação de anúncios | `meta:ads:write` | Página, conta ativa em BRL, permissão de gestão e teto para orçamento |

Catálogo de produtos e eventos de conversão do WhatsApp seguem em teste. Não prometa essas funções em produção. Eventos de Pixel e leitura de cliques para WhatsApp têm operações próprias.

## 2. Regras para chamadas

Os caminhos seguintes são relativos a `$BASE`. Inclua `Authorization: Bearer <chave do servidor>` em todas as operações. Nas escritas abaixo, envie `Content-Type: application/json` e `Idempotency-Key` única por etapa, de 8 a 128 caracteres. Persista a chave e o corpo por operação. Em repetição do mesmo pedido, preserve ambos. Em timeout, resultado incerto ou conflito, consulte o estado antes de repetir. Não gere nova chave automaticamente.

Mantenha IDs como strings. Registre empresa, projeto, etapa, ID retornado e estado. Não registre arquivos em base64 nem recibos de mídia em logs. Em 401, verifique a chave. Em 403, confira escopo, empresa e autorização do ativo. Em 409, confira a operação e os requisitos do projeto. Em 422, revise os dados e o retorno da operação. Em 429, respeite os limites antes de retomar.

## 3. Modelos do WhatsApp

Liste com `GET /whatsapp/templates?connection_id=123456789` e crie com `POST /whatsapp/templates`. Para agir sobre uma variante, use os três caminhos abaixo com o ID da variante. Confira o idioma, nome e conteúdo antes de alterar.

```http
GET /meta/whatsapp/templates/987654321?connection_id=123456789
```

`PATCH /meta/whatsapp/templates/987654321` recebe todos os componentes, inclusive os que devem ser preservados. Exemplo para um modelo simples de texto, sem variáveis. A alteração pode exigir nova aprovação.

```json
{"connection_id":"123456789","components":[{"type":"BODY","text":"Confirmamos o horário da sua visita."}]}
```

`DELETE /meta/whatsapp/templates/987654321` exige corpo JSON e o nome exato. Use apenas para exclusão deliberada da variante identificada.

```json
{"connection_id":"123456789","name":"visita_confirmada"}
```

## 4. Instagram e Facebook

```http
GET /meta/insights?network=instagram&days=7
GET /meta/insights/posts?network=instagram&ids=234567890,345678901
```

Escolha `instagram` ou `facebook` por chamada. O perfil usa de 1 a 28 dias completos em UTC, excluindo hoje. Consulte `values` e `unavailable`. Um valor nulo significa indisponível. `followers` é o total atual e `net_followers` é a variação quando há dados. Se `reach_method` for `daily_sum`, o alcance pode contar a mesma pessoa em mais de um dia. Para posts, use de 1 a 6 IDs da mesma rede obtidos em `posts`. Preserve o ID composto do Facebook. O período dos posts é o acumulado de cada publicação.

## 5. Preparar anúncio sem ativação automática

Use um identificador de operação por etapa. Salve os IDs após cada sucesso. A Meta pode aceitar parte dos objetos antes de recusar outra etapa. Reconcilie a conta antes de retomar. Os valores abaixo ilustram o formato e não autorizam gasto.

**Campanha** · `POST /meta/ads/campaigns`. Declare a categoria aplicável. Para uma campanha imobiliária sujeita à categoria de habitação, use `HOUSING`.

```json
{"name":"Visitas a imóveis","country":"BR","category":"HOUSING","destination":"WHATSAPP"}
```

**Conjunto** · `POST /meta/ads/adsets`. Use o ID da campanha pausada e o identificador do número autorizado vinculado à Página. Substitua a data por um instante ISO 8601 de 1 hora a 90 dias no futuro. O teto é configurado na ConnectyHub. Sem `city_key` da Meta, a segmentação abrange o país.

```json
{"name":"Agendamento","campaign_id":"456789012","country":"BR","destination":"WHATSAPP","connection_id":"123456789","daily_budget_brl":20,"end_time":"<data ISO 8601 futura>"}
```

**Mídia** · `POST /meta/ads/media`. Envie base64 puro. Para JPG ou PNG até 8 MiB, guarde `image_hash` e `receipt`. Para vídeo, envie também outro arquivo MP4 até 25 MiB, guarde `video_id` e seu próprio `receipt` e aguarde o processamento na Meta. A imagem servirá como capa.

```json
{"mime_type":"image/jpeg","base64":"<conteúdo do arquivo>"}
```

**Criativo** · `POST /meta/ads/creatives`. Use o mesmo destino do conjunto. Para vídeo, acrescente `video_id` e `video_receipt`. Para site, use `WEBSITE` em toda a sequência, omita `connection_id` e informe `link` HTTPS no criativo.

```json
{"name":"Convite para visita","destination":"WHATSAPP","connection_id":"123456789","message":"Agende uma visita.","image_hash":"<hash da imagem>","image_receipt":"<receipt da imagem>"}
```

**Anúncio** · `POST /meta/ads`. Use os IDs do conjunto e do criativo.

```json
{"name":"Agendar visita","adset_id":"567890123","creative_id":"678901234"}
```

Confira o retorno `status: PAUSED` da campanha, do conjunto e do anúncio. A ativação é uma decisão separada. Não faça uma chamada de ativação ao final do fluxo.

## 6. Critérios de homologação

- Confirmar empresa e escopos com uma chave de leitura. Verificar que uma escrita simulada sem escopo é negada em ambiente controlado.
- Conferir os números e comparar o mesmo perfil e os mesmos posts com o painel, respeitando as diferenças de período.
- Em conta de teste autorizada, verificar uma variante descartável, sua edição e sua remoção. Preservar os demais idiomas.
- Com autorização específica, testar imagem e vídeo em campanhas pausadas e confirmar que a retomada não duplica objetos. Validar o teto de orçamento.
- Para o agente via MCP, usar `tools/list` e verificar os nomes e argumentos do guia completo. A integração direta por HTTP não exige MCP.
