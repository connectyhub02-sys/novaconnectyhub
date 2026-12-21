// Contract shared by route handlers, MCP and the internal API reference.
const text = { type: "string", minLength: 1 };
const id = { ...text, pattern: "^[0-9]{5,30}$" };
const name = { ...text, maxLength: 150 };
const network = { type: "string", enum: ["facebook", "instagram"] };
const connection = { connection_id: id };
const destination = { type: "string", enum: ["WEBSITE", "WHATSAPP", "LEAD_FORM", "MESSENGER", "INSTAGRAM_DIRECT", "PHONE_CALL", "INSTANT_EXPERIENCE"] };
const scope = "meta:ads:write";
const bid_strategy = { type: "string", enum: ["LOWEST_COST_WITHOUT_CAP", "COST_CAP", "LOWEST_COST_WITH_BID_CAP"] };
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
      objective: { type: "string", enum: ["OUTCOME_AWARENESS", "OUTCOME_TRAFFIC", "OUTCOME_ENGAGEMENT", "OUTCOME_LEADS", "OUTCOME_SALES"] },
      budget_mode: { type: "string", enum: ["ADSET", "CAMPAIGN"], description: "CAMPAIGN = verba da campanha distribuída pela Meta (CBO)" },
      daily_budget_brl: { type: "number", minimum: 1 },
      lifetime_budget_brl: { type: "number", minimum: 1 },
      bid_strategy,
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
      lifetime_budget_brl: { type: "number", minimum: 1 },
      start_time: { type: "string", format: "date-time", description: "Início futuro agenda a entrega" },
      end_time: { type: "string", format: "date-time" },
      optimization_goal: { type: "string", enum: ["LANDING_PAGE_VIEWS", "LINK_CLICKS", "OFFSITE_CONVERSIONS", "REACH", "IMPRESSIONS", "CONVERSATIONS", "LEAD_GENERATION", "QUALITY_LEAD", "QUALITY_CALL", "THRUPLAY"] },
      pixel_event: { type: "string", enum: ["PURCHASE", "INITIATE_CHECKOUT", "ADD_TO_CART", "LEAD", "COMPLETE_REGISTRATION"] },
      attribution: { type: "string", enum: ["7c1v", "7c", "1c1v", "1c"] },
      bid_strategy,
      bid_amount_brl: { type: "number", minimum: 0.01 },
      audience: {
        type: "object",
        description: "ageMin/ageMax (18-65), genders [1 homens, 2 mulheres], interests [{id,name}], customAudiences e excludedAudiences (ids), places [{latitude,longitude,radiusKm}], zips (CEPs), advantageAudience, placements {automatic:true} (Advantage+, a Meta escolhe) ou {automatic:false, positions:{facebook:[feed,profile_feed,marketplace,video_feeds,right_hand_column,story,facebook_reels,instream_video,search], instagram:[stream,profile_feed,explore,explore_home,story,reels,profile_reels,ig_search], messenger:[story], audience_network:[classic,rewarded_video]}, devices:all|mobile|desktop, os:all|android|ios (só com devices mobile)}",
      },
      connection_id: id,
      advantage_plus: { type: "boolean", description: "Campanha Advantage+ de vendas (objetivo OUTCOME_SALES com verba na campanha): força público e posicionamentos Advantage+" },
      dayparts: { type: "array", maxItems: 14, description: "Dias e horários de veiculação; só com verba total do período", items: { type: "object", properties: { days: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 }, description: "0 = domingo" }, startHour: { type: "integer", minimum: 0, maximum: 23 }, endHour: { type: "integer", minimum: 1, maximum: 24 } }, required: ["days", "startHour", "endHour"] } },
    },
    required: ["name", "campaign_id", "destination", "country"],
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
      custom_questions: { type: "array", maxItems: 6, items: { type: "object", properties: { label: { type: "string", maxLength: 80 }, options: { type: "array", maxItems: 10, items: { type: "string", maxLength: 60 } } }, required: ["label"] } },
      higher_intent: { type: "boolean", description: "Mais qualidade: a pessoa revisa e confirma antes de enviar" },
      thank_you_title: { type: "string", maxLength: 60, description: "Título da tela de agradecimento" },
      thank_you_body: { type: "string", maxLength: 300, description: "Texto da tela de agradecimento" },
      thank_you_button: { type: "string", maxLength: 30, description: "Texto do botão (ex.: Falar no WhatsApp)" },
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
    title: "Criar criativo com imagem, vídeo e capa ou carrossel, com melhorias Advantage+ opcionais",
    properties: {
      name,
      destination,
      link: { type: "string", format: "uri" },
      message: { ...text, maxLength: 2200 },
      headline: { ...text, maxLength: 255 },
      description: { ...text, maxLength: 255 },
      call_to_action: { type: "string", enum: ["LEARN_MORE", "SHOP_NOW", "ORDER_NOW", "BOOK_NOW", "SIGN_UP", "GET_OFFER", "CONTACT_US", "WHATSAPP_MESSAGE", "GET_QUOTE", "APPLY_NOW", "SUBSCRIBE", "MESSAGE_PAGE", "INSTAGRAM_MESSAGE", "CALL_NOW"] },
      extra_messages: { type: "array", maxItems: 4, items: { ...text, maxLength: 1024 } },
      extra_headlines: { type: "array", maxItems: 4, items: { ...text, maxLength: 255 } },
      phone: { type: "string", pattern: "^\\+?[0-9 ()-]{10,20}$" },
      image_hash: text,
      image_receipt: text,
      video_id: id,
      video_receipt: text,
      connection_id: id,
      lead_gen_form_id: id,
      lead_form_receipt: text,
      existing_post: { type: "object", description: "Usar publicação existente: network facebook (id {page}_{post}) ou instagram (id da mídia); dispensa message e mídia", properties: { network: { type: "string", enum: ["facebook", "instagram"] }, id: { type: "string", pattern: "^[0-9_]{5,61}$" } }, required: ["network", "id"] },
      story_image_hash: { ...text, description: "Imagem vertical (9:16) para stories e reels; a imagem principal fica nos feeds. Só foto que leva ao site" },
      story_image_receipt: text,
      canvas_id: { ...id, description: "Experiência instantânea publicada da Página (destino INSTANT_EXPERIENCE)" },
      url_tags_extra: { type: "string", maxLength: 500, description: "Parâmetros de URL extras (nome=valor&...), somados aos utm fixos; só destino WEBSITE" },
      carousel: { type: "array", minItems: 2, maxItems: 10, items: { type: "object", properties: { image_hash: text, image_receipt: text, headline: { ...text, maxLength: 255 }, description: { ...text, maxLength: 255 } }, required: ["image_hash", "image_receipt"] } },
      enhancements: { type: "array", maxItems: 8, items: { type: "string", enum: ["image_touchups", "image_brightness_and_contrast", "adapt_to_placement", "text_optimizations", "enhance_cta", "image_animation", "add_text_overlay", "video_auto_crop"] } },
    },
    required: ["name", "destination"],
  },
  ads_results: {
    scope: "meta:read",
    family,
    method: "GET",
    path: "/ads/results",
    title: "Retorno em vendas por campanha: gasto, leads, qualificados, vendas, custo por venda, recomendações e alertas",
    properties: { days: { type: "integer", minimum: 7, maximum: 90 } },
    required: [],
  },
  audiences: {
    scope: "meta:read",
    family,
    method: "GET",
    path: "/ads/audiences",
    title: "Listar públicos salvos da conta de anúncios (clientes, visitantes, engajamento e semelhantes)",
    properties: {},
    required: [],
  },
  create_audience: {
    ...ads,
    path: "/ads/audiences",
    title: "Criar público: lista do CRM (criptografada), visitantes da loja pelo Pixel, engajamento no Instagram ou Facebook, ou semelhante",
    properties: {
      name,
      kind: { type: "string", enum: ["crm", "file", "site", "engagement", "lookalike"] },
      rows: { type: "array", maxItems: 50000, description: "file: [[sha256 do telefone com DDI, sha256 do e-mail minúsculo]], vazio quando não houver; nunca dados em texto", items: { type: "array", minItems: 2, maxItems: 2, items: { type: "string", pattern: "^([a-f0-9]{64})?$" } } },
      url_contains: { type: "string", maxLength: 100, description: "site: só quem visitou páginas cujo endereço contém este trecho" },
      segment: { type: "string", enum: ["all", "qualified", "buyers", "lost"], description: "crm" },
      consent: { type: "boolean", description: "crm e file: a empresa confirma que são seus clientes ou interessados" },
      event: { type: "string", enum: ["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase"], description: "site" },
      days: { type: "integer", minimum: 1, maximum: 365 },
      source: { type: "string", enum: ["instagram", "facebook"], description: "engagement" },
      origin_audience_id: id,
      percent: { type: "integer", minimum: 1, maximum: 10, description: "lookalike: 1 = mais parecido" },
    },
    required: ["name", "kind"],
  },
  publish_campaign: {
    ...ads,
    path: "/ads/publish",
    title: "Publicar campanha pausada depois que a pessoa confirmar verba e data (início futuro fica agendado)",
    properties: {
      campaign_id: id,
      approved_daily_brl: { type: "number", minimum: 1 },
      approved_total_brl: { type: "number", minimum: 1 },
      confirmed: { type: "boolean", const: true, description: "true somente depois do sim explícito da pessoa" },
    },
    required: ["campaign_id", "confirmed"],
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
/** Customer list already hashed in the browser: up to 50,000 rows of two SHA-256 values. */
export const audienceBodyLimit = 8 * 1024 * 1024;
export const extendedNotes = [
  "A administração emite a chave para uma única empresa. A autorização gerenciada exige administrador emissor ativo, projeto habilitado, contrato, escopos e ativos autorizados. Chaves antigas sem delegação continuam sujeitas ao vínculo do emissor.",
  "Em GET, use parâmetros de consulta. Nas escritas envie JSON e Idempotency-Key, inclusive no DELETE. Em caso de resultado incerto, confira na Meta antes de iniciar outra operação.",
  "Modelos usam o ID da variante e connection_id. PATCH envia a lista completa de components no formato Meta. DELETE exige também o nome exato. A alteração pode exigir nova aprovação.",
  "A Meta aprovou read_insights para a Página do Facebook e instagram_manage_insights para o perfil profissional do Instagram. Use uma chave com meta:read. Em GET /api/v1/meta/capabilities, consulte organic_insights e use somente as redes em networks quando available for true. Em network_access, authorization_missing pede reconexão e consentimento, asset_missing pede seleção da Página ou perfil. Uma rede pode estar disponível sozinha. Consulte de 1 a 28 dias completos em UTC (padrão 7). O intervalo inclui since e exclui until, em segundos Unix. Em daily_sum, o alcance pode contar a mesma pessoa em dias diferentes. Seguidores atuais são uma leitura do momento. Métricas ausentes ficam nulas. Para comparar, use até seis IDs de posts da mesma conta. Os valores por publicação são acumulados e independem de days.",
  "Objetivos como no Gerenciador: WEBSITE aceita OUTCOME_TRAFFIC, OUTCOME_SALES, OUTCOME_LEADS e OUTCOME_AWARENESS; WHATSAPP aceita OUTCOME_ENGAGEMENT, OUTCOME_SALES e OUTCOME_LEADS; LEAD_FORM usa OUTCOME_LEADS. Vendas e cadastros no site usam OFFSITE_CONVERSIONS com pixel_event e o Pixel conectado. budget_mode CAMPAIGN põe a verba na campanha (sem verba no conjunto). Imóveis, emprego e crédito não aceitam idade, gênero, interesses nem CEP; raio mínimo de 25 km.",
  "Publicar: POST /ads/publish com confirmed true e a verba confirmada (approved_daily_brl, ou approved_total_brl para verba total) somente depois de perguntar à pessoa e receber um sim. Se ela disser para não publicar, deixe pausada. Para agendar, crie o conjunto com start_time e confirme antes com a pessoa a data, a hora e o fuso por extenso (ex.: 00:00 de domingo, 21/12/2026, horário de Brasília); a publicação devolve o início em message.",
  "Crie campanha, conjunto, mídia, criativo e anúncio nessa ordem. Reutilize os IDs recebidos. A campanha, o conjunto e o anúncio nascem PAUSED. A ativação é separada e exige teto configurado na API.",
  "Escolha a categoria aplicável, incluindo HOUSING para habitação quando exigida. Informe country em ISO de duas letras, city_key da Meta opcional, fim de 1 hora a 90 dias em ISO 8601 e daily_budget_brl dentro do teto. A conta deve estar ativa em BRL.",
  "LEAD_FORM: crie antes o formulário em POST /ads/lead-forms com o link HTTPS da política de privacidade da empresa. Use o id e o receipt devolvidos em lead_gen_form_id e lead_form_receipt no criativo. A campanha usa OUTCOME_LEADS, e o conjunto otimiza para cadastros no próprio anúncio. Os cadastros chegam ao CRM. A Página precisa ter aceitado os Termos de Anúncios de Cadastro da Meta. LEAD_FORM não depende de Pixel. WEBSITE exige Pixel ativo, fora do modo de teste, da mesma conta de anúncios.",
  "WEBSITE exige link HTTPS no criativo. WHATSAPP exige o mesmo connection_id autorizado no conjunto e no criativo e um número vinculado à Página na Meta. Envie JPG ou PNG de até 8 MiB para image_hash. Vídeo exige outro envio MP4 de até 25 MiB, aguarde o processamento e use video_id com a capa. Envie o receipt de cada upload como image_receipt ou video_receipt.",
  "Em /ads/media, envie mime_type e base64 ou apenas media_id de uma mídia da biblioteca da empresa. No criativo, headline (título), description e call_to_action são opcionais; o botão precisa combinar com o destino (WHATSAPP usa WHATSAPP_MESSAGE). Vídeo pode ir sem image_hash: a capa usa um quadro do próprio vídeo depois do processamento. No conjunto, city_keys aceita até 25 cidades, cada uma com 25 km ao redor. Destinos MESSENGER, INSTAGRAM_DIRECT (exige Instagram conectado) e PHONE_CALL (envie phone com DDD; botão CALL_NOW) também são aceitos. No criativo, extra_messages e extra_headlines (até 4 cada) viram opções de texto que a Meta combina; se a Meta recusar, o anúncio sai com o texto principal e a resposta traz text_options_note. Em metas de compra ou cadastro no site, attribution escolhe a janela (7c1v padrão, 7c, 1c1v, 1c). Visualizações de vídeo: objetivo OUTCOME_AWARENESS com optimization_goal THRUPLAY e criativo em vídeo. Dias e horários (dayparts) exigem verba total do período. advantage_plus=true no conjunto, com objetivo OUTCOME_SALES e verba na campanha, forma a campanha Advantage+ de vendas. Destino INSTANT_EXPERIENCE abre uma experiência instantânea publicada da Página (canvas_id). url_tags_extra soma parâmetros próprios aos utm fixos do site.",
];
