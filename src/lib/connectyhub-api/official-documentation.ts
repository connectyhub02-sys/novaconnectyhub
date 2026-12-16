export const officialEndpoints = [
 ["GET","/connections","Números autorizados e limites","whatsapp:read"],
 ["GET","/templates","Modelos reais da Meta; informe connection_id","whatsapp:read"],
 ["POST","/templates","Enviar modelo para aprovação","whatsapp:templates:write"],
 ["POST","/media","Upload para mensagem ou modelo","whatsapp:media:write"],
 ["POST","/messages","Enviar texto, mídia, lista, botões ou modelo","whatsapp:messages:send"],
 ["POST","/authentication/messages","Entregar código usando modelo aprovado","whatsapp:authentication:send"],
 ["GET","/messages/{id}","Consultar estado atual da entrega","whatsapp:read"],
 ["GET","/usage","Últimas 100 operações, total e limites do projeto","whatsapp:read"],
] as const;
export const officialAuthenticationExample={connection_id:"123456789012345",to:"+5511999990000",template_name:"codigo_de_acesso",language:"pt_BR",code:"483921",code_expires_at:"CALCULE_AGORA_MAIS_10_MINUTOS_EM_ISO_8601",consent:true,consent_note:"Código solicitado pelo titular na tela de login"};
const string={type:"string"};
const messageProperties={connection_id:string,to:string,type:{type:"string",enum:["text","template","image","audio","video","document","interactive"]},text:string,template_name:string,language:string,parameters:{type:"array",items:string},media_id:string,consent:{type:"boolean"},consent_note:string,buttons:{type:"array",items:string},list:{type:"object",description:"Lista de opções da conversa; até dez itens. Consulte o guia."}};
export const officialOpenApi={openapi:"3.1.0",info:{title:"ConnectyHub — WhatsApp oficial",version:"1.0.0",description:"Integração com números da empresa autorizados por projeto. Não concede permissões Meta adicionais. OTP: entrega, sem geração ou validação do código."},servers:[{url:"https://www.connectyhub.com.br/api/v1/whatsapp"}],security:[{bearerAuth:[]}],components:{securitySchemes:{bearerAuth:{type:"http",scheme:"bearer"}},schemas:{
 Message:{type:"object",required:["connection_id","to","type"],properties:messageProperties},
 Authentication:{type:"object",additionalProperties:false,required:["connection_id","to","template_name","language","code","code_expires_at","consent","consent_note"],properties:{connection_id:string,to:string,template_name:string,language:string,code:{type:"string",pattern:"^[A-Za-z0-9]{4,15}$",writeOnly:true},code_expires_at:{type:"string",format:"date-time"},consent:{const:true},consent_note:{type:"string",minLength:5,maxLength:500}}},
 Template:{type:"object",required:["connection_id","name","category","language"],properties:{connection_id:string,name:string,category:{enum:["MARKETING","UTILITY","AUTHENTICATION"]},language:{enum:["pt_BR","en_US","es"]},format:{enum:["text","image","carousel","survey"]},text:string,examples:{type:"array",items:string},buttons:{type:"array",items:string,maxItems:3},signature:{type:"string",maxLength:60},actions:{type:"array",maxItems:3,items:{type:"object",required:["type","text"],properties:{type:{enum:["QUICK_REPLY","URL","PHONE_NUMBER"]},text:string,url:string,phone_number:string}}},cardActions:{type:"array",maxItems:2,items:{type:"object",properties:{type:string,text:string,url:string,phone_number:string}}},survey:{type:"object",required:["title","button","questions"],properties:{title:string,button:string,questions:{type:"array",minItems:1,maxItems:5,items:{type:"object",required:["title","type"],properties:{title:string,type:{enum:["choice","text"]},required:{type:"boolean"},options:{type:"array",items:string}}}}}},assetId:string,cards:{type:"array",minItems:2,maxItems:10,items:{type:"object",properties:{assetId:string,text:string},required:["assetId","text"]}},cardButtons:{type:"array",items:string,maxItems:2},codeExpirationMinutes:{type:"integer",minimum:1,maximum:90,default:10},securityRecommendation:{type:"boolean",default:true}}},
  }}, paths: {} as Record<string, Record<string, unknown>> };
for (const [method,path,summary,scope] of officialEndpoints) {
 const parameters: Record<string,unknown>[]=[];
 if(method==="POST") parameters.push({in:"header",name:"Idempotency-Key",required:true,schema:{type:"string",minLength:8,maxLength:128}});
 if(path==="/templates"&&method==="GET") parameters.push({in:"query",name:"connection_id",required:true,schema:string});
 if(path.includes("{id}")) parameters.push({in:"path",name:"id",required:true,schema:{type:"string",format:"uuid"}});
 const operation: Record<string,unknown>={summary,description:`Scope: ${scope}.`,parameters,responses:{"200":{description:"Operação registrada; accepted não significa delivered."},"400":{description:"Entrada inválida"},"401":{description:"Chave inválida"},"403":{description:"Acesso negado"},"409":{description:"Conflito ou conexão incompleta"},"422":{description:"Resultado recusado ou incerto"},"429":{description:"Limite excedido"},"503":{description:"Configuração indisponível"}}};
 if(method==="POST") operation.requestBody={required:true,content:path==="/media" ? {"multipart/form-data":{schema:{type:"object",required:["connection_id","file"],properties:{connection_id:string,purpose:{enum:["template","message"]},file:{type:"string",format:"binary"}}}}} : {"application/json":{schema:{$ref:`#/components/schemas/${path==="/templates"?"Template":path==="/authentication/messages"?"Authentication":"Message"}`}}}};
 officialOpenApi.paths[path]??={};officialOpenApi.paths[path][method.toLowerCase()]=operation;
}
// Lives under /api/v1/meta: the path-level server keeps the WhatsApp base for every other operation.
officialOpenApi.paths["/capabilities"]={
 servers:[{url:"https://www.connectyhub.com.br/api/v1/meta"}],
 get:{summary:"O que este projeto pode usar da Meta agora",description:"Scope: meta:read (chaves com whatsapp:read também podem consultar). Para cada área retorna supported (existe na API ConnectyHub), available, status, reason e next_action. Status: available, coming_soon, meta_review_pending, meta_not_requested, authorization_missing, asset_missing, project_disabled.",
  responses:{"200":{description:"Mapa de capacidades",content:{"application/json":{schema:{type:"object",properties:{checked_at:{type:"string",format:"date-time"},data:{type:"array",items:{type:"object",required:["id","label","supported","available","status"],properties:{id:string,label:string,supported:{type:"boolean"},available:{type:"boolean"},status:{enum:["available","coming_soon","meta_review_pending","meta_not_requested","authorization_missing","asset_missing","project_disabled"]},reason:{type:["string","null"]},next_action:{type:["string","null"]},endpoint:{type:["string","null"]},missing_permissions:{type:"array",items:string}}}}}}}}},"401":{description:"Chave inválida"},"403":{description:"Acesso negado"},"503":{description:"Consulta indisponível; tente de novo"}}},
};
// Meta families beyond the WhatsApp official API, ready before Meta grants their permissions.
{
 const metaServer=[{url:"https://www.connectyhub.com.br/api/v1/meta"}];
 const str={type:"string"};
 const idem={in:"header",name:"Idempotency-Key",required:true,schema:{type:"string",minLength:8,maxLength:128}};
 const catalogParam={in:"path",name:"catalogId",required:true,schema:{type:"string",pattern:"^\\d{5,30}$"}};
 const closed={"409":{description:"Recurso ainda não liberado pela Meta, autorização ou número ausente (veja /capabilities)"},"429":{description:"Limite do projeto"}};
 const batch={type:"object",properties:{batch_id:{type:"string",format:"uuid"},status:{enum:["processing","finished"]},item_count:{type:"integer"}}};
 const item={type:"object",required:["id","title","description","price","link","image_link"],properties:{id:{type:"string",description:"Código do produto no seu sistema (retailer id)."},title:str,description:str,price:{type:"number"},currency:{type:"string",default:"BRL"},sale_price:{type:"number"},availability:{enum:["in stock","out of stock","preorder","available for order","discontinued"]},condition:{enum:["new","refurbished","used"]},link:{type:"string",format:"uri"},image_link:{type:"string",format:"uri"},brand:str}};
 officialOpenApi.paths["/whatsapp/conversion-events"]={servers:metaServer,post:{summary:"Registrar conversão de um contato do WhatsApp",description:"Scope: meta:events:write. Envia à Meta (Conversions API for Business Messaging) que um contato comprou ou virou lead. Se ele chegou por anúncio de clique para WhatsApp nos últimos 7 dias, a Meta atribui ao anúncio. A Meta não remove duplicados: a ConnectyHub aceita cada event_id uma vez. A empresa precisa ligar a medição em Chat Meta › Medição e catálogo.",parameters:[idem],
  requestBody:{required:true,content:{"application/json":{schema:{type:"object",required:["connection_id","phone","event_name","event_id"],properties:{connection_id:str,phone:{type:"string",description:"Telefone com DDI."},event_name:{enum:["Purchase","LeadSubmitted","InitiateCheckout","AddToCart","ViewContent","OrderCreated","OrderShipped","OrderDelivered","OrderCanceled","OrderReturned","CartAbandoned","QualifiedLead","RatingProvided","ReviewProvided"]},event_id:str,event_time:{type:"integer",description:"Unix em segundos, até 7 dias atrás."},custom_data:{type:"object",properties:{value:{type:"number"},currency:str,order_id:str}}}}}}},
  responses:{"202":{description:"Conversão na fila de envio",content:{"application/json":{schema:{type:"object",properties:{id:{type:"string",format:"uuid"},status:str,attribution:{enum:["ad_click","phone"]},replay:{type:"boolean"}}}}}},"200":{description:"event_id já registrado (replay: true)"},"400":{description:"Entrada inválida"},...closed}}};
 officialOpenApi.paths["/catalogs"]={servers:metaServer,get:{summary:"Catálogos vinculados",description:"Scope: meta:read. A empresa vincula catálogos do WhatsApp em Chat Meta › Medição e catálogo.",responses:{"200":{description:"Catálogos"},...closed}}};
 officialOpenApi.paths["/catalogs/{catalogId}/products"]={servers:metaServer,get:{summary:"Produtos do catálogo",description:"Scope: meta:read. Até 100 por página; use next_cursor em after.",parameters:[catalogParam,{in:"query",name:"after",required:false,schema:str}],responses:{"200":{description:"Produtos"},"404":{description:"Catálogo não vinculado"},...closed}}};
 officialOpenApi.paths["/catalogs/{catalogId}/items"]={servers:metaServer,post:{summary:"Criar ou atualizar produtos",description:"Scope: meta:catalog:write. Até 1.000 produtos por envio, pelo id. A Meta aplica em alguns minutos.",parameters:[catalogParam,idem],requestBody:{required:true,content:{"application/json":{schema:{type:"object",required:["items"],properties:{items:{type:"array",minItems:1,maxItems:1000,items:item}}}}}},responses:{"202":{description:"Envio aceito",content:{"application/json":{schema:batch}}},"400":{description:"Entrada inválida"},...closed}}};
 officialOpenApi.paths["/catalogs/{catalogId}/items/delete"]={servers:metaServer,post:{summary:"Remover produtos",description:"Scope: meta:catalog:write.",parameters:[catalogParam,idem],requestBody:{required:true,content:{"application/json":{schema:{type:"object",required:["ids"],properties:{ids:{type:"array",minItems:1,maxItems:1000,items:str}}}}}},responses:{"202":{description:"Remoção aceita",content:{"application/json":{schema:batch}}},...closed}}};
 officialOpenApi.paths["/catalogs/{catalogId}/batches/{batchId}"]={servers:metaServer,get:{summary:"Situação de um envio",description:"Scope: meta:read. Mostra se a Meta já aplicou e os erros por item.",parameters:[catalogParam,{in:"path",name:"batchId",required:true,schema:{type:"string",format:"uuid"}}],responses:{"200":{description:"Situação"},"404":{description:"Envio não encontrado"},...closed}}};
}
// Every other Meta route, documented from one table so the reference and the guide never diverge.
export const metaApiRoutes:Array<[method:"GET"|"POST"|"DELETE",path:string,scope:string,summary:string]>=[
 ["GET","/connections","meta:read","Contas Meta conectadas: página, Instagram, conta de anúncios e números de WhatsApp"],
 ["POST","/onboarding-sessions","meta:connect","Cria link de conexão (kind: meta_assets ou whatsapp; return_url opcional). O link aparece uma vez e vale 7 dias"],
 ["GET","/onboarding-sessions/{id}","meta:read","Situação do link: pending, opened, completed, expired ou cancelled"],
 ["GET","/whatsapp/campaigns","meta:read","Campanhas do WhatsApp com situação e resultados"],
 ["POST","/whatsapp/campaigns","meta:whatsapp:write","Cria rascunho: connection_id, name, template_name, language, parameters, consent: true, consent_note, contacts [{phone,name}] ou list_id + list_revision, scheduled_at"],
 ["GET","/whatsapp/campaigns/{id}","meta:read","Detalhes, custo estimado (billing) e version para iniciar"],
 ["POST","/whatsapp/campaigns/{id}/start","meta:whatsapp:write","Inicia depois de revisar: cost_accepted: true, version e queue_accepted opcional"],
 ["POST","/whatsapp/campaigns/{id}/pause","meta:whatsapp:write","Pausa a campanha"],
 ["POST","/whatsapp/campaigns/{id}/cancel","meta:whatsapp:write","Cancela a campanha"],
 ["GET","/whatsapp/contact-lists","meta:read","Listas de contatos (offset)"],
 ["POST","/whatsapp/contact-lists","meta:whatsapp:write","Cria lista ou nova versão (id + revision): name, contacts [{phone,name}]"],
 ["GET","/whatsapp/contact-lists/{id}","meta:read","Lista com os contatos"],
 ["DELETE","/whatsapp/contact-lists/{id}","meta:whatsapp:write","Arquiva a lista; campanhas antigas mantêm a cópia"],
 ["GET","/whatsapp/opt-outs","meta:read","Contatos descadastrados das campanhas"],
 ["POST","/whatsapp/opt-outs","meta:whatsapp:write","Registra descadastros: phones e reason"],
 ["GET","/whatsapp/numbers/{connectionId}/health","meta:read","Qualidade, limites e estatísticas do número (section, days 7 ou 30) e capacidade de campanhas"],
 ["GET","/whatsapp/ad-clicks","meta:read","Anúncios de clique para WhatsApp que o contato clicou nos últimos 30 dias (phone)"],
 ["GET","/conversations","meta:read","Conversas do Messenger e Instagram Direct (channel, before)"],
 ["GET","/conversations/{id}/messages","meta:read","Últimas 100 mensagens da conversa"],
 ["POST","/conversations/{id}/messages","meta:inbox:send","Responde na conversa (text), dentro da janela de 24 horas"],
 ["GET","/posts","meta:read","Publicações da Página ou do Instagram (network, after)"],
 ["GET","/posts/{postId}/comments","meta:read","Comentários com comment_token (network, after, parent_token)"],
 ["POST","/comments/reply","meta:inbox:send","Resposta pública: comment_token e text"],
 ["POST","/comments/moderate","meta:comments:moderate","Oculta, mostra ou exclui: comment_token e action (hide, unhide, delete). Excluir não pode ser desfeito"],
 ["GET","/publishing/posts","meta:read","Calendário de publicações (from, until)"],
 ["POST","/publishing/posts","meta:publish","Rascunho: caption, media ou media_url, format, surfaces, scheduled_for, link_url"],
 ["POST","/publishing/posts/{id}/approve","meta:publish","Aprova; com scheduled_for, fica programada"],
 ["POST","/publishing/posts/{id}/publish","meta:publish","Publica agora"],
 ["POST","/publishing/posts/{id}/archive","meta:publish","Arquiva"],
 ["POST","/publishing/media","meta:publish","Envia imagem ou MP4 (multipart, campo file, até 100 MB)"],
 ["GET","/lead-forms","meta:read","Formulários instantâneos da Página e se os leads são importados"],
 ["POST","/lead-forms/{formId}/enable","meta:leads:write","Liga ou desliga a importação: enabled"],
 ["POST","/lead-forms/{formId}/import","meta:leads:write","Importa os 25 leads mais recentes"],
 ["GET","/leads","meta:read","Leads recebidos com respostas e anúncio de origem (form_id, before)"],
 ["GET","/pixel/events","meta:read","Pixel escolhido e últimos eventos"],
 ["POST","/pixel/events","meta:events:write","Evento do site pela API de Conversões: consent: true, event_name, event_id, visitor_id, event_source_url, user_data, custom_data"],
 ["GET","/ads/report","meta:read","Resultados da conta de anúncios (days ou since/until)"],
 ["GET","/ads/campaigns","meta:read","Campanhas da conta de anúncios com situação e orçamento"],
 ["POST","/ads/objects/{id}/status","meta:ads:write","Pausa (PAUSED) ou ativa (ACTIVE, exige teto definido pela ConnectyHub) campanha, conjunto ou anúncio"],
 ["POST","/ads/objects/{id}/budget","meta:ads:write","Muda o orçamento diário em reais (daily_budget_brl) até o teto do projeto"],
];
{
 // Keys carry /meta: the WhatsApp API already documents paths such as /connections.
 const metaServer=[{url:"https://www.connectyhub.com.br/api/v1"}];
 const responses={"200":{description:"Resultado"},"201":{description:"Criado"},"400":{description:"Entrada inválida"},"401":{description:"Chave inválida"},"403":{description:"Escopo, conta ou responsável da chave sem acesso"},"404":{description:"Não encontrado nesta empresa"},"409":{description:"Recurso não liberado (veja /capabilities) ou conta não escolhida"},"422":{description:"Recusado pelas regras do painel ou pela Meta"},"429":{description:"Limite do projeto"}};
 for(const [method,path,scope,summary] of metaApiRoutes){
  const parameters:Record<string,unknown>[]=[...path.matchAll(/\{(\w+)\}/g)].map(match=>({in:"path",name:match[1],required:true,schema:{type:"string"}}));
  if(method!=="GET") parameters.push({in:"header",name:"Idempotency-Key",required:true,schema:{type:"string",minLength:8,maxLength:128}});
  const operation:Record<string,unknown>={summary,description:`Scope: ${scope}. A operação usa o acesso atual de quem criou a chave (proprietário ou administrador da empresa).`,parameters,responses};
  if(method==="POST") operation.requestBody={required:path!=="/publishing/media",content:path==="/publishing/media"?{"multipart/form-data":{schema:{type:"object",required:["file"],properties:{file:{type:"string",format:"binary"}}}}}:{"application/json":{schema:{type:"object"}}}};
  officialOpenApi.paths[`/meta${path}`]??={servers:metaServer};
  officialOpenApi.paths[`/meta${path}`][method.toLowerCase()]=operation;
 }
}
export const officialApiGuide=`# API oficial WhatsApp — ConnectyHub

Base: https://www.connectyhub.com.br/api/v1/whatsapp

## Comece pelo painel
1. Em Chat Meta, conecte o número da sua empresa e conclua a configuração de pagamento na Meta.
2. Em API oficial Meta, configure o projeto e autorize os números que ele poderá usar.
3. Gere uma chave exclusiva (somente leitura ou integração completa). Guarde no backend.
4. Consulte GET /connections e copie o id para connection_id. Use Authorization: Bearer SUA_CHAVE.
5. Cadastre uma URL HTTPS de webhook no mesmo painel. Guarde o segredo exibido uma vez.

## O que está liberado da Meta
GET https://www.connectyhub.com.br/api/v1/meta/capabilities mostra, para cada área da Meta (WhatsApp, caixa de entrada, comentários, publicação, métricas, leads, anúncios, eventos de conversão e catálogo), se o seu projeto já pode usá-la pela API. Quando não pode, reason diz o motivo e next_action, o próximo passo. coming_soon indica um recurso aprovado pela Meta cujo acesso pela API ConnectyHub ainda está em desenvolvimento; meta_review_pending indica permissão em análise pela Meta.

## API Meta completa
Base: https://www.connectyhub.com.br/api/v1/meta. Consulte GET /capabilities antes de usar cada área. As operações usam o acesso de quem criou a chave e seguem as mesmas regras do painel (plano, cobrança, janela de 24 horas, revisão de custo das campanhas). Escritas exigem Idempotency-Key; a mesma chave só repete a mesma operação no mesmo alvo.
${metaApiRoutes.map(([method,path,scope,summary])=>`- ${method} ${path} (${scope}): ${summary}.`).join("\n")}

Eventos da Meta no seu webhook (cadastre em API oficial Meta › Recursos Meta): meta.message.received, meta.comment.received, meta.lead.received, meta.publish.published e meta.publish.failed, com a mesma assinatura dos eventos do WhatsApp.

Anúncios: pausar sempre funciona; ativar e mudar orçamento dependem do teto diário que a ConnectyHub define para o seu projeto. Campanhas do WhatsApp nunca começam sozinhas: crie o rascunho, confira o custo em GET /whatsapp/campaigns/{id} e inicie com cost_accepted.

## Conversões do WhatsApp e catálogo (aguardando liberação da Meta)
Já estão prontos na API e ficam com status meta_not_requested ou meta_review_pending em /capabilities até a Meta liberar as permissões. Base: https://www.connectyhub.com.br/api/v1/meta.
- POST /whatsapp/conversion-events (meta:events:write): conte à Meta que um contato do WhatsApp comprou ou virou lead. Envie event_id único por conversão real (o número do pedido, por exemplo); a ConnectyHub aceita cada um uma vez, porque a Meta não remove duplicados.
- GET /catalogs, GET /catalogs/{catalogId}/products (meta:read), POST /catalogs/{catalogId}/items e POST /catalogs/{catalogId}/items/delete (meta:catalog:write), GET /catalogs/{catalogId}/batches/{batchId}.
Escritas exigem Idempotency-Key. As mesmas operações estão no MCP (https://www.connectyhub.com.br/api/mcp) para chaves com esses escopos.

As chaves antigas da API por QR não recebem permissões oficiais. Revogar uma chave, pausar o projeto ou remover um número interrompe novas operações. Administradores controlam limites mensais e por minuto. A Meta mantém seus próprios limites, elegibilidade e aprovação de modelos. Technology Partner não é um requisito imposto por este produto.

## Endpoints
${officialEndpoints.map(([method,path,description,scope])=>`- ${method} ${path}: ${description}. Scope ${scope}.`).join("\n")}

## Autenticação (entrega de OTP)
Crie POST /templates com connection_id, name, category: AUTHENTICATION, language: pt_BR, format: text, codeExpirationMinutes: 10 e securityRecommendation: true. O texto e o botão Copiar código seguem o formato da Meta. Não envie text, mídia, assinatura ou botões personalizados. Consulte GET /templates até a Meta aprovar.

Envie POST /authentication/messages com Idempotency-Key único para esta solicitação. Exemplo (telefone fictício; calcule uma data futura real):

\`\`\`json
${JSON.stringify(officialAuthenticationExample,null,2)}
\`\`\`

Seu sistema gera e valida o código, inclusive tentativas e expiração. A API entrega; não autentica a identidade do destinatário. Código alfanumérico de 4 a 15 caracteres; validade futura de até 90 minutos. Ajuste a validade ao aviso do modelo aprovado. Não reutilize códigos nem exponha a chave no navegador. Código não é persistido em histórico, fila ou recibo. Até cinco solicitações novas por destinatário/projeto em dez minutos; repetições idempotentes não consomem esse limite. Não há endpoint Verify nesta versão.

## Mensagens e modelos
POST /messages aceita connection_id, to e type. Para texto: text. Para template: template_name, language, parameters (array de valores), consent: true e consent_note (5 a 500 caracteres, descrevendo o consentimento real). Para mídia: media_id e text opcional como legenda (áudio não aceita legenda). Modelos Authentication só são enviados pelo endpoint de autenticação.

Texto, mídia, botões de resposta e listas avulsas exigem mensagem recebida nas últimas 24 horas para aquele número e contato. Fora da janela use um modelo aprovado. Opt-out e preferências do CRM são respeitados. Nenhum envio migra automaticamente para a API por QR.

POST /media usa multipart/form-data com connection_id, purpose e file. Content-Length obrigatório. purpose=message envia à Meta e retorna media.id para media_id; purpose=template armazena JPG/PNG privado (até 5 MB) e retorna media.id para assetId. Mensagens aceitam JPG/PNG até 5 MB, PDF/MP4/MP3/OGG até 16 MB, conforme o MIME suportado. Não envie URL remota arbitrária.

Lista: type=interactive, text e list={button:"Ver opções",title:"Atendimento",rows:[{title:"Vendas",description:"Conhecer ofertas"},{title:"Suporte"}]}. Para botões avulsos, use type=interactive, text e buttons=["Quero conhecer","Sair da lista"].

POST /templates aceita modelos de texto, imagem e carrossel do editor: name, category, language, text, examples, buttons; assinatura opcional em signature. Imagem: format=image e assetId. Carrossel: format=carousel, category=MARKETING, cards com assetId/text e cardButtons (até dois). Imagens permanecem vinculadas ao modelo para os envios. Upload de imagem não é aprovação de modelo.

Para links e telefone, use actions (até três) no lugar de buttons; no carrossel, cardActions (até dois) no lugar de cardButtons. Cada ação tem type (QUICK_REPLY, URL ou PHONE_NUMBER), text e, conforme o tipo, url HTTPS ou phone_number com DDI. Links ficam vinculados ao modelo e rastreados no envio. Pesquisa: format=survey e survey com title, button e questions (1 a 5). Pergunta: title, type choice ou text, required e options (2 a 10 alternativas quando choice). A disponibilidade real depende do WhatsApp Flows da conta.

## Idempotência e estados
Todo POST exige Idempotency-Key de 8 a 128 caracteres (letras, números, ponto, traço, sublinhado ou dois-pontos). Mesma chave e corpo no mesmo projeto/operação devolvem o resultado anterior; corpo diferente retorna conflito. Não troque a chave automaticamente quando houver timeout. O ID público é o da operação, não o wamid da Meta.

Estados: processing, accepted, sent, delivered, read, failed e uncertain. Consulte GET /messages/ID para o estado atual. accepted significa aceito pela Meta, não entregue. uncertain exige conferência, sem reenvio automático. A API faz o transporte na requisição, não guarda o código em uma fila. Limites contam solicitações novas de envio, inclusive as recusadas após o registro; repetir a mesma chave não consome outra solicitação. O período mensal usa UTC. Uso não equivale a cobrança: mensagens seguem o modo de faturamento do número.

## Webhooks assinados
Eventos de entrega: whatsapp.message.accepted, sent, delivered, read, failed e uncertain (sempre com prefixo whatsapp.message.). O envelope contém event_id, event, project_id, occurred_at e data com id, connection_id e status. O painel registra as tentativas. São feitas até seis tentativas com intervalo crescente; não há garantia de ordem. Deduplicate por event_id e não regrida estados confirmados.

Valide X-ConnectyHub-Signature: v1=HMAC-SHA256(segredo, event_id + '.' + timestamp + '.' + corpo_bruto), com X-ConnectyHub-Event-Id e X-ConnectyHub-Timestamp. Compare em tempo constante, aceite no máximo cinco minutos de diferença e registre event_id. Cada tentativa tem assinatura temporal própria. Responda 2xx rapidamente. HTTPS público obrigatório, sem redirecionamentos ou IP privado. O segredo é distinto da chave da API.

Webhooks oficiais reutilizam cadastro/histórico da API, mas usam a assinatura v1 acima (a API QR tem contrato próprio). Recibos de envio não incluem OTP, token Meta nem conteúdo enviado. Mensagens recebidas geram whatsapp.message.received nos projetos autorizados para o número: data contém id, connection_id, from, type e text. Mídia recebida aparece com sua indicação textual; download de mídia recebida permanece no atendimento. Mudanças de estado dos modelos são consultadas em GET /templates.

## Limites desta versão
Onboarding ocorre pelo painel Chat Meta. Campanhas, relatório de pesquisas e gerenciamento de contatos permanecem no painel; não estão publicados como endpoints desta versão. Não há MCP próprio ou serviço de geração/validação OTP neste lote. Homologação real do número, aprovação do template e entrega precisam ser conferidas no ambiente de teste do titular.
`;
