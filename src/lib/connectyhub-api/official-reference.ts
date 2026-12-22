import { extendedKeys, extendedMeta } from "@/lib/meta/expanded-contract";
import { metaCapabilityFamilies } from "./meta-capabilities";

export const metaBase = "https://www.connectyhub.com.br/api/v1/meta";
export const whatsappBase = "https://www.connectyhub.com.br/api/v1/whatsapp";
export const capabilitiesExample = `curl -H "Authorization: Bearer $CONNECTYHUB_API_KEY" ${metaBase}/capabilities`;
export const mcpExample = JSON.stringify({
  jsonrpc: "2.0", id: 1, method: "tools/call",
  params: { name: "meta_capabilities", arguments: {} },
}, null, 2);
export const metaEvents = [
  "meta.message.received", "meta.comment.received", "meta.lead.received",
  "meta.publish.published", "meta.publish.failed",
];

const restrictions = {
  in_review: "Em análise",
  testing_only: "Somente em testes",
  not_requested: "Permissão ainda não solicitada",
};
export const pendingAreas = metaCapabilityFamilies.flatMap(family => {
  if (family.appReview === "approved" && family.endpoint) return [];
  const status = family.appReview === "approved" ? "Em desenvolvimento" : restrictions[family.appReview];
  return [{ id: family.id, label: family.label, status }];
});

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

export const metaApiRoutes:Array<[method:"GET"|"POST"|"DELETE"|"PATCH",path:string,scope:string,summary:string]>=[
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
 ["GET","/whatsapp/numbers/{connectionId}/health","meta:read","Qualidade (GREEN, YELLOW, RED ou UNKNOWN, sem nota ainda), limites e estatísticas do número (section, days 7 ou 30) e capacidade de campanhas"],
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
 ["GET","/pixel/events","meta:read","Pixel escolhido, últimos eventos e quality: nota de 0 a 10 da Meta por evento"],
 ["POST","/pixel/events","meta:events:write","Evento do site pela API de Conversões: consent: true, event_name, event_id, visitor_id, event_source_url, user_data, custom_data"],
 ["GET","/ads/report","meta:read","Resultados da conta de anúncios (days ou since/until)"],
 ["GET","/ads/campaigns","meta:read","Campanhas da conta de anúncios com situação e orçamento"],
 ["POST","/ads/objects/{id}/status","meta:ads:write","Pausa (PAUSED) ou ativa (ACTIVE, exige teto definido pela ConnectyHub) campanha, conjunto ou anúncio"],
 ["POST","/ads/objects/{id}/budget","meta:ads:write","Muda o orçamento diário em reais (daily_budget_brl) até o teto do projeto"],
];

// These operations have custom request and response schemas in the OpenAPI document.
export const specialMetaRoutes = [
  ["GET", "/capabilities", "meta:read", "Consultar recursos disponíveis, restrições e próximos passos"],
  ["POST", "/whatsapp/conversion-events", "meta:events:write", "Registrar uma conversão do WhatsApp com event_id único"],
  ["GET", "/catalogs", "meta:read", "Listar os catálogos vinculados"],
  ["GET", "/catalogs/{catalogId}/products", "meta:read", "Consultar produtos por página com o cursor after"],
  ["POST", "/catalogs/{catalogId}/items", "meta:catalog:write", "Criar ou atualizar até mil produtos por lote"],
  ["POST", "/catalogs/{catalogId}/items/delete", "meta:catalog:write", "Remover produtos pelos códigos do lojista"],
  ["GET", "/catalogs/{catalogId}/batches/{batchId}", "meta:read", "Consultar processamento e erros do lote"],
] as const;

for(const key of extendedKeys) {
  const {method,path,scope,title}=extendedMeta[key];
  metaApiRoutes.push([method,path,scope,title]);
}
const routes = [...specialMetaRoutes, ...metaApiRoutes];
const sections = [
  ["conexoes", "Conexões e permissões", /^\/(capabilities|connections|onboarding-sessions)/],
  ["modelos", "Gestão de modelos", /^\/whatsapp\/templates/],
  ["insights", "Métricas orgânicas", /^\/insights/],
  ["campanhas", "Campanhas e contatos", /^\/whatsapp\/(?!conversion-events|templates)/],
  ["mensagens", "Direct e Messenger", /^\/conversations/],
  ["comentarios", "Posts e comentários", /^\/(posts|comments)/],
  ["publicacoes", "Publicação e calendário", /^\/publishing/],
  ["leads", "Leads e Pixel", /^\/(lead-forms|leads|pixel)/],
  ["anuncios", "Anúncios", /^\/ads/],
  ["catalogo", "Catálogo e conversões do WhatsApp", /^\/(catalogs|whatsapp\/conversion-events)/],
 ] as const;
export const metaSections = sections.map(([id, title, pattern]) => ({
  id, title, routes: routes.filter(([, path]) => pattern.test(path)),
}));
