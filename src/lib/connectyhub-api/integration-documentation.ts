import { integrationBase, integrationFields } from "./integration-contract";
import { requiredIntegrationScopes, integrationRoutes, type IntegrationRoute } from "./integration-policy";

const examples: Partial<Record<IntegrationRoute, object>> = {
  "merchant-sync": { account:"accounts/123", source:"accounts/123/dataSources/456", confirm:true },
  "tagmanager-publish": { versionPath:"accounts/123/containers/456/versions/7", fingerprint:"12345678", confirm:true },
  "youtube-draft": { mediaId:"10000000-0000-4000-8000-000000000001", title:"Demonstração", caption:"Primeiro vídeo", privacy:"private", madeForKids:false, synthetic:false },
  "youtube-approve": { postId:"20000000-0000-4000-8000-000000000002", revision:1, accountId:"CANAL_REVISADO", connectionId:"30000000-0000-4000-8000-000000000003", confirm:true },
};
const queries: Partial<Record<IntegrationRoute,string>> = {
  search:"?report=page&offset=0", bing:"?days=28", "youtube-insights":"?id=ABCDEFGHIJK",
  "youtube-review":"?postId=20000000-0000-4000-8000-000000000002",
  "youtube-status":"?postId=20000000-0000-4000-8000-000000000002",
};
export const integrationIntro = [
  "Na Central Google, o gestor conecta cada serviço à empresa ativa. O Perfil da Empresa no Google requer consentimento para business.manage e liberação do escopo. Selecione conta e local para consultar desempenho, ler avaliações, responder ou publicar novidades. Cada envio exige revisão no painel. Não há acesso programático de terceiros ao Perfil da Empresa via chave da ConnectyHub.",
  "Para Bing, escolha o site verificado em Conexões e confira os resultados em Busca orgânica. A autorização é independente do Google. O relatório não envia URLs nem modifica o site.",
  "O AdSense exige consentimento de leitura e aprovação do site pelo Google. A autorização de relatórios não ativa anúncios. No YouTube, autorização de upload e visibilidade do vídeo são verificações separadas.",
  "O administrador da ConnectyHub habilita o projeto em API oficial e emite uma chave específica em Chaves → Google, YouTube e Bing. As chaves antigas conservam seus escopos. A empresa conecta as contas e escolhe os ativos no painel.",
  "Envie Authorization: Bearer com a chave do projeto. A empresa é determinada pela chave. Cada serviço depende do plano, da conexão e das permissões da empresa. Nunca envie tokens das redes ou companyId.",
  "O sucesso retorna { ok: true, data }. Ausência de dados não significa zero. Erros retornam { ok: false, error: { code, message } }. Confira autorização (401, 403), entrada (400, 413, 415), seleção ou revisão (404, 409), provedor (422), cota (429) e indisponibilidade (5xx).",
  "Cada POST exige Idempotency-Key de 8 a 128 letras, números ou sinais _ . : - . Use uma chave nova por ação. Ao repetir uma ação, preserve a chave e o corpo. Se o resultado estiver incerto, confira o painel antes de tentar novamente. As operações compartilham o limite por minuto do projeto e as escritas usam a cota mensal.",
  "Merchant e Tag Manager exigem também leitura do serviço. Confira o GET antes do POST. Sincronizar pode excluir ofertas gerenciadas. Publicar uma versão altera o contêiner no Google. A instalação e o consentimento no site são configurados no painel.",
  "No YouTube, envie o MP4 ou use um mediaId da biblioteca. Crie o rascunho, consulte youtube-review e confira o conteúdo e o canal. Envie postId, revision, channel.accountId e channel.connectionId nos campos de aprovação. Informe scheduledFor em ISO 8601 com fuso para agendar. Acompanhe youtube-status até a confirmação da rede.",
];
const results: Record<IntegrationRoute,string> = {
  analytics:"Usuários, sessões, visualizações, páginas e origens da propriedade.",
  search:"site e report com colunas, linhas e totais. Datas start e end no formato AAAA-MM-DD. Avance offset de 100 em 100.",
  ads:"customerId e campaigns com moeda, campanha e métricas. costMicros em milionésimos da moeda da conta.",
  merchant:"account, source, produtos, pendências, fontes e políticas em contagens. Uma consulta parcial retorna null no indicador afetado.",
  "merchant-sync":"sent, removed, pending e errors. O Google ainda analisa os produtos enviados.",
  tagmanager:"path, publicId, ids, versionPath, fingerprint e published conforme registro local.",
  "tagmanager-publish":"version e published para a versão confirmada.",
  bing:"site e report do período de 7, 28 ou 90 dias. O padrão é 28.",
  youtube:"posts e after. Envie after na próxima página até receber null.",
  "youtube-insights":"values e relatórios disponíveis para o vídeo. O id do YouTube tem 11 caracteres.",
  "youtube-media":"mediaId do arquivo salvo na biblioteca. Envie os bytes do vídeo diretamente.",
  "youtube-draft":"postId e revision. Defina privacy como private, unlisted ou public. Informe corretamente público infantil, uso de conteúdo sintético e promoção paga.",
  "youtube-review":"postId, revision, channel, título, descrição, mídia e configurações do vídeo.",
  "youtube-approve":"postId e state. queued indica fila e scheduled indica agendamento.",
  "youtube-status":"status, provider_id, result_url e updated_at. Apenas published confirma a publicação.",
};
export const integrationDocs = (Object.keys(integrationRoutes) as IntegrationRoute[]).map(name => {
  const [method, , title] = integrationRoutes[name];
  const fields = integrationFields[name];
  const write = method === "POST", binary = name === "youtube-media";
  const example = examples[name];
  const args = Object.entries(fields?.properties ?? {}).map(([key,schema])=>({name:key, in:"query", schema, required:fields!.required.includes(key)}));
  const scopeList = requiredIntegrationScopes(name);
  const command = ['curl -X '+method+' "' + integrationBase + "/" + name + (queries[name] ?? "") + '"', '-H "Authorization: Bearer $CONNECTYHUB_KEY"',
    ...(write ? ['-H "Idempotency-Key: '+name+'-exemplo-001"', binary ? '-H "Content-Type: video/mp4" --data-binary @video.mp4' :
      '-H "Content-Type: application/json" --data '+String.fromCharCode(39)+JSON.stringify(example)+String.fromCharCode(39)] : [])].join(" ");
  const operation = {
    summary:title, operationId:"integrations_"+name.replaceAll("-","_"),
    description: "Escopos exigidos — "+scopeList.join(", ")+". "+results[name], "x-scopes":scopeList,
    parameters:write ? [{in:"header",name:"Idempotency-Key",required:true,schema:{type:"string",pattern:"^[A-Za-z0-9_.:-]{8,128}$"}}] : args,
    ...(write ? {requestBody:{required:true,content:binary?{"video/mp4":{schema:{type:"string",format:"binary"}}}:{
      "application/json":{schema:{type:"object",additionalProperties:false,...fields},example},
    }}} : {}),
    responses:{
      "200":{description:results[name],content:{"application/json":{schema:{type:"object",required:["ok","data"],properties:{ok:{const:true},data:{type:"object"}}}}}},
      default:{description:"Falha de autorização, entrada, cota ou provedor",content:{"application/json":{schema:{type:"object",properties:{ok:{const:false},error:{type:"object",properties:{code:{type:"string"},message:{type:"string"}}}}}}}},
    },
  };
  const details = args.map(p=>p.name+(p.required?" (obrigatório)":"")+(Array.isArray(p.schema.enum)?" — "+p.schema.enum.join(", "):"")).join(" · ");
  return {name, method, title, scopes:scopeList.join(", "), command, details, result:results[name], operation};
});
export const integrationOpenApi = {
  openapi:"3.1.0", info:{title:"ConnectyHub — Google, YouTube e Bing",version:"1.0.1",description:integrationIntro.join("\n\n")},
  servers:[{url:integrationBase}],security:[{bearerAuth:[]}],components:{securitySchemes:{bearerAuth:{type:"http",scheme:"bearer"}}},
  paths:Object.fromEntries(integrationDocs.map(r=>["/"+r.name,{[r.method.toLowerCase()]:r.operation}])),
};
export const integrationGuide = ["# Google, YouTube e Bing",integrationBase,...integrationIntro,
  ...integrationDocs.map(r=>["## "+r.method+" /"+r.name,r.title,"Escopos — "+r.scopes,r.details,r.result,"~~~bash\n"+r.command+"\n~~~"].filter(Boolean).join("\n\n")),
].join("\n\n");
