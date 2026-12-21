// Contract shared by route handlers, MCP and the internal API reference.
const text = { type: "string", minLength: 1 };
const id = { ...text, pattern: "^[0-9]{5,30}$" };
const name = { ...text, maxLength: 150 };
const network = { type: "string", enum: ["facebook", "instagram"] };
const connection = { connection_id: id };
const destination = { type: "string", enum: ["WEBSITE", "WHATSAPP", "LEAD_FORM"] };
const scope = "meta:ads:write";
const family = "ads_manage";
const ads = { scope, family, method: "POST" } as const;
const model = {
  scope: "whatsapp:templates:write",
  family: "whatsapp_messaging",
  path: "/whatsapp/templates/{id}",
} as const;
const organic = { scope: "meta:read", family: "organic_insights", method: "GET" } as const;
export const extendedMeta = {
  template: {
    ...model,
    method: "GET",
    scope: "whatsapp:read",
    title: "Consultar modelo por ID e número autorizado",
    properties: connection,
    required: ["connection_id"],
  },
  edit_template: {
    ...model,
    method: "PATCH",
    title: "Substituir componentes do modelo e reenviar para análise",
    properties: {
      ...connection,
      components: { type: "array", minItems: 1, maxItems: 10, items: { type: "object" } },
    },
    required: ["connection_id", "components"],
  },
  delete_template: {
    ...model,
    method: "DELETE",
    title: "Excluir apenas a variante identificada pelo ID e nome",
    properties: { ...connection, name: text },
    required: ["connection_id", "name"],
  },
  insights: {
    ...organic,
    path: "/insights",
    title: "Alcance, visualizações, interações e seguidores por rede e período",
    properties: { network, days: { type: "integer", minimum: 1, maximum: 28 } },
    required: ["network"],
  },
  post_insights: {
    ...organic,
    path: "/insights/posts",
    title: "Comparar métricas acumuladas de até 6 publicações da empresa",
    properties: { network, ids: { ...text, description: "IDs separados por vírgula, sem espaços" } },
    required: ["network", "ids"],
  },
  create_campaign: {
    ...ads,
    path: "/ads/campaigns",
    title: "Criar campanha pausada para site, WhatsApp ou formulário de cadastro",
    properties: {
      name,
      destination,
      category: { type: "string", enum: ["NONE", "HOUSING", "CREDIT", "EMPLOYMENT"] },
      country: { ...text, pattern: "^[A-Z]{2}$" },
    },
    required: ["name", "destination", "category", "country"],
  },
  create_adset: {
    ...ads,
    path: "/ads/adsets",
    title: "Criar conjunto pausado com segmentação geográfica e orçamento em reais",
    properties: {
      name,
      campaign_id: id,
      destination,
      country: text,
      city_key: { ...text, pattern: "^[0-9]{1,30}$" },
      city_keys: { type: "array", maxItems: 25, items: { ...text, pattern: "^[0-9]{1,30}$" } },
      daily_budget_brl: { type: "number", minimum: 1 },
      end_time: { type: "string", format: "date-time" },
      connection_id: id,
    },
    required: ["name", "campaign_id", "destination", "country", "daily_budget_brl", "end_time"],
  },
  create_lead_form: {
    ...ads,
    path: "/ads/lead-forms",
    title: "Criar formulário de cadastro na Página e ligar os cadastros ao CRM",
    properties: {
      name,
      privacy_url: { type: "string", format: "uri" },
      thank_you_url: { type: "string", format: "uri" },
      questions: { type: "array", minItems: 1, maxItems: 4, items: { type: "string", enum: ["FULL_NAME", "PHONE", "EMAIL", "CITY"] } },
    },
    required: ["name", "privacy_url", "questions"],
  },
  upload_ad_media: {
    ...ads,
    path: "/ads/media",
    title: "Enviar JPG, PNG ou MP4 (em base64 ou da biblioteca da empresa) à conta de anúncios",
    properties: {
      mime_type: { type: "string", enum: ["image/jpeg", "image/png", "video/mp4"] },
      base64: text,
      media_id: { type: "string", format: "uuid" },
    },
    required: [],
  },
  create_creative: {
    ...ads,
    path: "/ads/creatives",
    title: "Criar criativo com imagem ou vídeo e capa",
    properties: {
      name,
      destination,
      link: { type: "string", format: "uri" },
      message: { ...text, maxLength: 2200 },
      headline: { ...text, maxLength: 255 },
      description: { ...text, maxLength: 255 },
      call_to_action: { type: "string", enum: ["LEARN_MORE", "SHOP_NOW", "ORDER_NOW", "BOOK_NOW", "SIGN_UP", "GET_OFFER", "CONTACT_US", "WHATSAPP_MESSAGE", "GET_QUOTE", "APPLY_NOW", "SUBSCRIBE"] },
      image_hash: text,
      image_receipt: text,
      video_id: id,
      video_receipt: text,
      connection_id: id,
      lead_gen_form_id: id,
      lead_form_receipt: text,
    },
    required: ["name", "destination", "message"],
  },
  create_ad: {
    ...ads,
    path: "/ads",
    title: "Vincular criativo ao conjunto e criar anúncio pausado",
    properties: { name, adset_id: id, creative_id: id },
    required: ["name", "adset_id", "creative_id"],
  },
} as const;
export type ExtendedOperation = keyof typeof extendedMeta;
export const extendedKeys = Object.keys(extendedMeta) as ExtendedOperation[];
export const adBodyLimit = 36 * 1024 * 1024;
export const extendedNotes = [
  "A administração emite a chave para uma única empresa. A autorização gerenciada exige administrador emissor ativo, projeto habilitado, contrato, escopos e ativos autorizados. Chaves antigas sem delegação continuam sujeitas ao vínculo do emissor.",
  "Em GET, use parâmetros de consulta. Nas escritas envie JSON e Idempotency-Key, inclusive no DELETE. Em caso de resultado incerto, confira na Meta antes de iniciar outra operação.",
  "Modelos usam o ID da variante e connection_id. PATCH envia a lista completa de components no formato Meta. DELETE exige também o nome exato. A alteração pode exigir nova aprovação.",
  "A Meta aprovou read_insights para a Página do Facebook e instagram_manage_insights para o perfil profissional do Instagram. Use uma chave com meta:read. Em GET /api/v1/meta/capabilities, consulte organic_insights e use somente as redes em networks quando available for true. Em network_access, authorization_missing pede reconexão e consentimento, asset_missing pede seleção da Página ou perfil. Uma rede pode estar disponível sozinha. Consulte de 1 a 28 dias completos em UTC (padrão 7). O intervalo inclui since e exclui until, em segundos Unix. Em daily_sum, o alcance pode contar a mesma pessoa em dias diferentes. Seguidores atuais são uma leitura do momento. Métricas ausentes ficam nulas. Para comparar, use até seis IDs de posts da mesma conta. Os valores por publicação são acumulados e independem de days.",
  "Crie campanha, conjunto, mídia, criativo e anúncio nessa ordem. Reutilize os IDs recebidos. A campanha, o conjunto e o anúncio nascem PAUSED. A ativação é separada e exige teto configurado na API.",
  "Escolha a categoria aplicável, incluindo HOUSING para habitação quando exigida. Informe country em ISO de duas letras, city_key da Meta opcional, fim de 1 hora a 90 dias em ISO 8601 e daily_budget_brl dentro do teto. A conta deve estar ativa em BRL.",
  "LEAD_FORM: crie antes o formulário em POST /ads/lead-forms com o link HTTPS da política de privacidade da empresa. Use o id e o receipt devolvidos em lead_gen_form_id e lead_form_receipt no criativo. A campanha usa OUTCOME_LEADS, e o conjunto otimiza para cadastros no próprio anúncio. Os cadastros chegam ao CRM. A Página precisa ter aceitado os Termos de Anúncios de Cadastro da Meta. LEAD_FORM não depende de Pixel. WEBSITE exige Pixel ativo, fora do modo de teste, da mesma conta de anúncios.",
  "WEBSITE exige link HTTPS no criativo. WHATSAPP exige o mesmo connection_id autorizado no conjunto e no criativo e um número vinculado à Página na Meta. Envie JPG ou PNG de até 8 MiB para image_hash. Vídeo exige outro envio MP4 de até 25 MiB, aguarde o processamento e use video_id com a capa. Envie o receipt de cada upload como image_receipt ou video_receipt.",
  "Em /ads/media, envie mime_type e base64 ou apenas media_id de uma mídia da biblioteca da empresa. No criativo, headline (título), description e call_to_action são opcionais; o botão precisa combinar com o destino (WHATSAPP usa WHATSAPP_MESSAGE). Vídeo pode ir sem image_hash: a capa usa um quadro do próprio vídeo depois do processamento. No conjunto, city_keys aceita até 25 cidades, cada uma com 25 km ao redor.",
];
