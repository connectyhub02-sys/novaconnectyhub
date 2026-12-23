import { extendedKeys, extendedMeta, extendedNotes } from "@/lib/meta/expanded-contract";
import { officialEndpoints, officialAuthenticationExample, metaApiRoutes, metaBase, whatsappBase, capabilitiesExample, mcpExample, metaEvents, pendingAreas, metaSections } from "./official-reference";
export { officialEndpoints, officialAuthenticationExample, metaApiRoutes } from "./official-reference";

const string={type:"string"};
const insightNetwork={type:"string",enum:["facebook","instagram"]};
const networkAccess={type:"string",enum:["available","asset_missing","authorization_missing"]};
const metricValue={type:["number","null"]};
const profileMetrics=Object.fromEntries(["views","reach","interactions","followers","follows","unfollows","net_followers"].map(name=>[name,metricValue]));
const messageProperties={connection_id:string,to:string,type:{type:"string",enum:["text","template","image","audio","video","document","interactive"]},text:string,template_name:string,language:string,parameters:{type:"array",items:string},media_id:string,consent:{type:"boolean"},consent_note:string,buttons:{type:"array",items:string},list:{type:"object",description:"Lista de opções da conversa; até dez itens. Consulte o guia."}};
export const officialOpenApi={openapi:"3.1.0",info:{title:"ConnectyHub — API oficial Meta",version:"1.3.0",description:"WhatsApp Business, Instagram, Messenger, Facebook e anúncios. Cada rota usa o servidor indicado no caminho ou a base padrão do WhatsApp. Consulte GET /api/v1/meta/capabilities antes de integrar. Seu sistema gera e valida os códigos de acesso."},servers:[{url:whatsappBase}],security:[{bearerAuth:[]}],components:{securitySchemes:{bearerAuth:{type:"http",scheme:"bearer"}},schemas:{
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
 servers:[{url:metaBase}],
 get:{summary:"O que este projeto pode usar da Meta agora",description:"Scope: meta:read (chaves com whatsapp:read também podem consultar). Para cada área retorna supported (existe na API ConnectyHub), available, status, reason e next_action. Status: available, coming_soon, meta_review_pending, meta_not_requested, authorization_missing, asset_missing, project_disabled, admin_disabled.",
  responses:{"200":{description:"Mapa de capacidades",content:{"application/json":{schema:{type:"object",properties:{organization_id:{type:"string",format:"uuid"},key_scopes:{type:"array",items:string},checked_at:{type:"string",format:"date-time"},data:{type:"array",items:{type:"object",required:["id","label","supported","available","status"],properties:{id:string,label:string,supported:{type:"boolean"},available:{type:"boolean"},status:{enum:["available","coming_soon","meta_review_pending","meta_not_requested","authorization_missing","asset_missing","project_disabled","admin_disabled"]},reason:{type:["string","null"]},next_action:{type:["string","null"]},endpoint:{type:["string","null"]},networks:{type:"array",items:insightNetwork},network_access:{type:"object",description:"Consentimento e seleção de cada rede em organic_insights. Confira também available no projeto.",properties:{facebook:networkAccess,instagram:networkAccess}},missing_permissions:{type:"array",items:string}}}}}}}}},"401":{description:"Chave inválida"},"403":{description:"Acesso negado"},"503":{description:"Consulta indisponível; tente de novo"}}},
};
// Meta families beyond the WhatsApp official API, ready before Meta grants their permissions.
{
 const metaServer=[{url:metaBase}];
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
{
 // Keys carry /meta: the WhatsApp API already documents paths such as /connections.
 const metaServer=[{url:"https://www.connectyhub.com.br/api/v1"}];
 const responses={"200":{description:"Resultado"},"201":{description:"Criado"},"400":{description:"Entrada inválida"},"401":{description:"Chave inválida"},"403":{description:"Escopo, conta ou responsável da chave sem acesso"},"404":{description:"Não encontrado nesta empresa"},"409":{description:"Recurso não liberado (veja /capabilities) ou conta não escolhida"},"422":{description:"Recusado pelas regras do painel ou pela Meta"},"429":{description:"Limite do projeto"}};
 const templateResult={type:"object",properties:{success:{const:true},id:string,name:string,language:string,action:string,warning:{type:["string","null"]}}};
 const pausedResult={type:"object",properties:{id:string,account_id:string,status:{const:"PAUSED"}}};
 for(const [method,path,scope,summary] of metaApiRoutes){
  const parameters:Record<string,unknown>[]=[...path.matchAll(/\{(\w+)\}/g)].map(match=>({in:"path",name:match[1],required:true,schema:{type:"string"}}));
  if(method!=="GET") parameters.push({in:"header",name:"Idempotency-Key",required:true,schema:{type:"string",minLength:8,maxLength:128}});
  const operation:Record<string,unknown>={summary,description:`Scope: ${scope}. ${extendedNotes[0]}`,parameters,responses};
  if(method!=="GET") operation.requestBody={required:true,content:path==="/publishing/media"?{"multipart/form-data":{schema:{type:"object",required:["file"],properties:{file:{type:"string",format:"binary"}}}}}:{"application/json":{schema:{type:"object"}}}};
  const extra = extendedKeys.find(k=>extendedMeta[k].method===method && extendedMeta[k].path===path);
  if(extra){
    const {properties,required}=extendedMeta[extra];
    operation.operationId="meta_"+extra;
    const media = {type:"object",required:["receipt"],properties:{receipt:string,image_hash:string,video_id:string}};
    const schemas: Record<typeof extra,Record<string,unknown>>={
      upload_ad_media:media,
      insights:{type:"object",properties:{network:insightNetwork,account_id:string,since:{type:"integer"},until:{type:"integer"},days:{type:"integer"},reach_method:{enum:["period","daily_sum"]},values:{type:"object",properties:profileMetrics,additionalProperties:metricValue},unavailable:{type:"array",items:string},posts:{type:"array",items:{type:"object",properties:{id:string,caption:string,timestamp:string}}}}},
      post_insights:{type:"object",properties:{network:insightNetwork,account_id:string,period:{const:"lifetime"},data:{type:"array",items:{type:"object",properties:{id:string,caption:string,permalink:{type:["string","null"]},values:{type:["object","null"],additionalProperties:metricValue}}}}}},
      template:{type:"object",properties:{id:string,name:string,language:string,status:string,category:string,components:{type:"array",items:{type:"object"}}}},
      edit_template:templateResult,delete_template:templateResult,
      create_campaign:pausedResult,create_adset:pausedResult,create_ad:pausedResult,
      create_lead_form:{type:"object",properties:{id:string,receipt:string,crm_connected:{type:"boolean"}}},
      create_creative:{type:"object",properties:{id:string,account_id:string}},
      ads_results:{type:"object",properties:{currency:string,days:{type:"integer"},rows:{type:"array",items:{type:"object"}},recommendations:{type:"array",items:string},alerts:{type:"array",items:{type:"object"}}}},
      audiences:{type:"object",properties:{audiences:{type:"array",items:{type:"object",properties:{id:string,name:string,subtype:string,size:{type:["integer","null"]},status:string}}}}},
      create_audience:{type:"object",properties:{id:string,name:string,kind:string,sent:{type:"integer"},received:{type:"integer"},note:string}},
      publish_campaign:{type:"object",properties:{id:string,status:string,scheduled:{type:"boolean"},start_time:{type:["string","null"]},message:string}},
    };
    operation.responses={...responses,"200":{description:summary,content:{"application/json":{schema:schemas[extra]}}}};
    if(method==="GET") {
      for(const [name,schema] of Object.entries(properties)) parameters.push({in:"query",name,schema,required:(required as readonly string[]).includes(name)});
    } else {
      operation.requestBody={required:true,content:{"application/json":{schema:{type:"object",properties,required}}}};
    }
    operation.description += " " + (path.startsWith("/ads")?extendedNotes.slice(4).join(" "):extendedNotes[path.startsWith("/insights")?3:2]);

  }
  officialOpenApi.paths[`/meta${path}`]??={servers:metaServer};
  officialOpenApi.paths[`/meta${path}`][method.toLowerCase()]=operation;
 }
}
// Keep the path-level servers compatible with existing clients.
for (const { title, routes } of metaSections) {
  for (const [method, path, scope, summary] of routes) {
    const key = officialOpenApi.paths[`/meta${path}`] ? `/meta${path}` : path;
    const operation = officialOpenApi.paths[key][method.toLowerCase()] as Record<string, unknown>;
    const restriction = pendingAreas.find(area =>
      (area.id === "catalog" && path.startsWith("/catalogs")) ||
      (area.id === "whatsapp_conversion_events" && path === "/whatsapp/conversion-events"));
    Object.assign(operation, { summary, tags: [title], "x-scope": scope });
    if (restriction) {
      operation.description = `${operation.description} Indisponível em produção. ${restriction.status}.`;
      operation["x-availability"] = restriction.status;
    }
  }
}

export const officialApiGuide=`# API oficial Meta — ConnectyHub

## Primeiros passos

1. No administrativo, escolha a empresa em API oficial Meta e confira Recursos Meta.
2. Para Instagram e Facebook, conecte as contas e selecione os ativos. Para WhatsApp Business, conecte o número no Chat Meta, confira o pagamento e autorize o número no projeto.
3. Gere uma chave com os escopos necessários. Guarde no servidor como CONNECTYHUB_API_KEY. As chaves de conexão por QR não recebem acesso oficial automaticamente.
4. Use Authorization: Bearer SUA_CHAVE. Consulte GET /capabilities na base Meta antes de iniciar a integração.

    ${capabilitiesExample}

key_scopes lista os escopos gravados na chave. Por compatibilidade, whatsapp:read também concede meta:read. Em organic_insights, networks indica quais redes têm consentimento e ativo selecionado. Cada item de data informa a área (id), se a operação existe (supported) e se pode ser usada (available). Se available for false, consulte status, reason, missing_permissions e next_action. Os escopos da chave e as autorizações da empresa continuam obrigatórios.

## Disponibilidade

${pendingAreas.map(area => `- ${area.label} — ${area.status}. Indisponível pela API pública.`).join("\n") || "Confira o acesso do projeto em GET /capabilities."}

## Métricas de Facebook e Instagram

GET /api/v1/meta/capabilities
GET /api/v1/meta/insights?network=facebook&days=7
GET /api/v1/meta/insights?network=instagram&days=7
GET /api/v1/meta/insights/posts?network=facebook&ids=12345_67890,12345_67891
GET /api/v1/meta/insights/posts?network=instagram&ids=234567890,345678901

Identifique organic_insights na lista data. Se available for true, consulte as redes de networks e use network_access para orientar a configuração de cada rede. O retorno 409 pode indicar falta de consentimento ou de seleção. No resumo, values traz views, reach, interactions, followers, follows, unfollows e net_followers. A lista unavailable identifica os dados ausentes. Use posts[].id da própria resposta no comparativo, com IDs separados por vírgula. A lista data da comparação contém os valores acumulados em values para cada publicação.

## Instagram, Facebook e gestão do WhatsApp

Base Meta — ${metaBase}

### Gestão de modelos, publicidade e análise

${extendedNotes.join("\n\n")}

${extendedKeys.map(k=>{const spec=extendedMeta[k];return "- MCP meta_"+k+" · "+spec.method+" "+spec.path+" · campos obrigatórios "+spec.required.join(", ")+". "+(spec.path.includes("{id}")?"Informe também id. ":"")+(spec.method!=="GET"?"No MCP envie idempotency_key.":"")}).join("\n")}

GET /connections lista os ativos conectados. Para solicitar uma conexão por link, envie POST /onboarding-sessions com {"kind":"meta_assets"} ou {"kind":"whatsapp"}. Guarde o link na criação e acompanhe o estado pelo ID da sessão.

Envie Idempotency-Key em cada POST, PATCH ou DELETE. Repita a mesma chave apenas para o mesmo pedido e alvo. Use JSON nas alterações, inclusive {} quando não houver outros campos. Em /ads/media envie JSON com base64. Em /publishing/media e na mídia de WhatsApp use multipart/form-data.

${metaSections.map(section => `### ${section.title}\n\n${section.routes.map(([method,path,scope,summary])=>`- ${method} ${path} (${scope}) — ${summary}.`).join("\n")}`).join("\n\n")}

Para consultar o Direct, use GET /conversations?channel=instagram_direct. Para Messenger, use channel=facebook_messenger. Para responder, use o ID da conversa e envie {"text":"Olá! Como posso ajudar?"} para POST /conversations/{id}/messages dentro da janela de atendimento.

Revise o custo da campanha do WhatsApp antes de iniciar. Para ativar anúncios ou aumentar o orçamento, confirme o teto diário do projeto. Pausar um anúncio também exige autorização.

Os anúncios são criados na conta de anúncios escolhida na conexão Meta. Essa conta precisa estar ativa e cobrar em reais. A ConnectyHub confere isso de hora em hora e a cada abertura do painel. Se a conta estiver bloqueada ou em outra moeda, o painel avisa e mostra as contas em reais já autorizadas para a pessoa confirmar a troca. Ao reconectar, se a conta anterior não funciona e a pessoa marcou uma única conta nova em reais, essa conta passa a criar campanhas automaticamente. A troca fica registrada. Nada é criado, pausado ou apagado na Meta.

Posicionamentos seguem o Gerenciador de Anúncios da Meta. Em "audience.placements", envie {automatic:true} para Advantage+, em que a Meta escolhe onde mostrar. Para escolher manualmente, envie as redes e os lugares em "positions" (Feed, Stories, Reels, Marketplace, Explorar, pesquisa, vídeos in-stream e Audience Network). "devices" limita a celular ou computador, e "os" limita a Android ou iPhone; "os" só vale com "devices": "mobile". No painel, a prévia de cada posicionamento é gerada pela própria Meta e não cria nada na conta de anúncios.

Para escolher onde o anúncio aparece, envie em "audience" uma ou mais listas: "places" (pontos com latitude, longitude e radiusKm de 1 a 80), "cities" (key da Meta e radiusKm de 17 a 80; null vale só a cidade), "regions", "neighborhoods" e "subcities" (chaves da Meta) e "zips" (CEPs; a Meta usa os 5 primeiros números, até 200 áreas). "excluded" recebe as mesmas listas com os lugares que ficam de fora. Ao enviar qualquer uma delas, o país inteiro deixa de valer. Em imóveis, emprego e crédito, a Meta exige 25 km ou mais e não aceita CEP, bairro nem exclusões.

Além de site, WhatsApp e formulário, o anúncio pode abrir uma conversa no Messenger (destination MESSENGER), no Direct do Instagram (INSTAGRAM_DIRECT, com o Instagram da empresa conectado) ou uma ligação (PHONE_CALL, com phone no criativo). No criativo, extra_messages e extra_headlines adicionam até 4 opções de texto e de título; a Meta mostra a melhor combinação para cada pessoa. Para metas de compra ou cadastro no site, attribution define a janela de atribuição: 7c1v (padrão da Meta), 7c, 1c1v ou 1c. Para carrossel, envie carousel com 2 a 10 imagens já enviadas (image_hash e image_receipt de cada uma, com headline e description opcionais por cartão); o carrossel não usa extra_messages. enhancements liga as melhorias automáticas Advantage+ escolhidas (image_touchups, image_brightness_and_contrast, adapt_to_placement, text_optimizations, enhance_cta, image_animation, add_text_overlay, video_auto_crop) e desliga as demais; sem o campo, a Meta usa o padrão dela. Se a Meta recusar uma parte opcional, o criativo é criado sem ela e a resposta traz text_options_note. Visualizações de vídeo: campanha OUTCOME_AWARENESS, conjunto com optimization_goal THRUPLAY e criativo em vídeo. No conjunto, dayparts (dias 0 = domingo a 6, startHour e endHour em horas cheias) escolhe dias e horários de veiculação e só vale com verba total do período; advantage_plus=true, numa campanha OUTCOME_SALES com verba na campanha, liga público e posicionamentos Advantage+ e forma a campanha Advantage+ de vendas. O destino INSTANT_EXPERIENCE abre uma experiência instantânea já publicada na Página: envie canvas_id no criativo. Em anúncios de site, url_tags_extra (nome=valor&...) soma parâmetros próprios aos utm fixos que identificam campanha e anúncio. Para anunciar uma publicação que já existe, envie existing_post {network: facebook|instagram, id} no criativo, sem message nem mídia: o post vai com curtidas e comentários (não vale para formulário nem ligação). story_image_hash e story_image_receipt (imagem vertical 9:16 enviada em /ads/media) colocam uma imagem própria nos stories e reels, mantendo a principal nos feeds, em anúncios de foto para o site. Em /ads/audiences, kind=file recebe rows com pares [sha256 do telefone com DDI, sha256 do e-mail em minúsculas] (até 50.000, nunca dados em texto) e consent=true; kind=site aceita url_contains para limitar a páginas da loja. No criativo, flexible (2 a 10 fotos ou vídeos enviados em /ads/media, só destino WEBSITE) cria o formato flexível: a Meta monta cada entrega como foto, vídeo ou carrossel; se a conta recusar, vira carrossel das fotos com text_options_note. No conjunto, frequency_cap {interval_days, max_frequency} (1 a 90) limita quantas vezes a mesma pessoa vê o anúncio, só em meta REACH ou THRUPLAY. Para buscar quem gasta mais, use optimization_goal VALUE com pixel_event PURCHASE numa campanha OUTCOME_SALES de site; o Pixel precisa registrar compras com valor. Nessa meta, bid_strategy aceita o lance automático ou LOWEST_COST_WITH_MIN_ROAS, com min_roas no conjunto (2 = R$ 2 em vendas para cada R$ 1), também quando a verba está na campanha. Com verba na campanha, min_spend_brl e max_spend_brl definem o gasto mínimo e máximo de cada conjunto, por dia ou no total conforme a verba; a Meta tenta cumprir o mínimo, sem garantir. Em /ads/audiences, kind=video recebe video_ids e video_event (quanto a pessoa assistiu), e kind=form recebe form_ids, form_event (lead_generation_dropoff para quem abriu e não enviou) e days até 90.

## MCP para assistentes

Envie JSON-RPC 2.0 por POST para https://www.connectyhub.com.br/api/mcp com Authorization: Bearer SUA_CHAVE e Content-Type: application/json. Use initialize, notifications/initialized e tools/list. A lista depende dos escopos da chave e o projeto precisa ter MCP habilitado. Exemplo de tools/call após a inicialização:

${mcpExample.split("\n").map(line => "    " + line).join("\n")}

O MCP permite preparar uma campanha do WhatsApp, mas o início exige aprovação fora do MCP. Para anúncios, as ferramentas permitem preparar mídia, campanha, conjunto, criativo e anúncio pausado, além de pausar itens existentes. Ativação e alteração de orçamento ficam na API REST ou no painel.

## Eventos da Meta

Em API oficial Meta, abra Recursos Meta e configure o webhook HTTPS. Eventos disponíveis, conforme a autorização do projeto:

${metaEvents.map(event => "- " + event).join("\n")}

Use a assinatura descrita em Webhooks assinados, mais abaixo.

## WhatsApp Business — mensagens, modelos e códigos

Base WhatsApp — ${whatsappBase}

Use GET /connections nesta base para obter o identificador do número autorizado (connection_id). Revogar a chave, pausar o projeto ou remover o número interrompe novas operações. Os limites do projeto e as autorizações da Meta se aplicam.

${officialEndpoints.map(([method,path,description,scope])=>`- ${method} ${path} (${scope}) — ${description}.`).join("\n")}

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
Todo POST do WhatsApp oficial exige Idempotency-Key de 8 a 128 caracteres (letras, números, ponto, traço, sublinhado ou dois-pontos). Mesma chave e corpo no mesmo projeto/operação devolvem o resultado anterior; corpo diferente retorna conflito. Não troque a chave automaticamente quando houver timeout. O ID público é o da operação, não o wamid da Meta.

Estados: processing, accepted, sent, delivered, read, failed e uncertain. Consulte GET /messages/ID para o estado atual. accepted significa aceito pela Meta, não entregue. uncertain exige conferência, sem reenvio automático. A API faz o transporte na requisição, não guarda o código em uma fila. Limites contam solicitações novas de envio, inclusive as recusadas após o registro; repetir a mesma chave não consome outra solicitação. O período mensal usa UTC. Uso não equivale a cobrança: mensagens seguem o modo de faturamento do número.

## Webhooks assinados
Eventos de entrega: whatsapp.message.accepted, sent, delivered, read, failed e uncertain (sempre com prefixo whatsapp.message.). O envelope contém event_id, event, project_id, occurred_at e data com id, connection_id e status. O painel registra as tentativas. São feitas até seis tentativas com intervalo crescente; não há garantia de ordem. Elimine duplicatas por event_id e não regrida estados confirmados.

Valide X-ConnectyHub-Signature: v1=HMAC-SHA256(segredo, event_id + '.' + timestamp + '.' + corpo_bruto), com X-ConnectyHub-Event-Id e X-ConnectyHub-Timestamp. Compare em tempo constante, aceite no máximo cinco minutos de diferença e registre event_id. Cada tentativa tem assinatura temporal própria. Responda 2xx rapidamente. HTTPS público obrigatório, sem redirecionamentos ou IP privado. O segredo é distinto da chave da API.

Webhooks oficiais reutilizam cadastro/histórico da API, mas usam a assinatura v1 acima (a API QR tem contrato próprio). Recibos de envio não incluem OTP, token Meta nem conteúdo enviado. Mensagens recebidas geram whatsapp.message.received nos projetos autorizados para o número: data contém id, connection_id, from, type e text. Mídia recebida aparece com sua indicação textual; download de mídia recebida permanece no atendimento. Mudanças de estado dos modelos são consultadas em GET /templates.

## Responsabilidade pelo código de acesso
Seu sistema gera e valida o código. A ConnectyHub entrega a mensagem usando um modelo aprovado.
`;
