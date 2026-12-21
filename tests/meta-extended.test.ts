import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({
  graph: vi.fn(),
  list: vi.fn(),
  cloud: vi.fn(),
  expire: vi.fn(),
  inbox: vi.fn(),
  posts: vi.fn(),
  profile: vi.fn(),
  managed: vi.fn(),
  member: vi.fn(),
  sender: vi.fn(),
}));
vi.mock("@/lib/meta/ads-leads-context", () => ({
  adsLeadsGraph: mock.graph,
  requireMetaScopes: vi.fn(),
  metaRecord: (v: unknown) => v ?? {},
  MetaGraphError: class extends Error {},
}));
vi.mock("@/lib/meta/inbox-content", () => ({
  loadInboxContext: mock.profile,
  inboxGraph: mock.inbox,
  inboxAsset: () => "777777",
  readInboxPosts: mock.posts,
  graphId: (id: string) => /^\d+$/.test(id),
  readInboxPost: vi.fn(),
}));
vi.mock("@/lib/social/insights", () => ({ readSocialInsights: vi.fn() }));
vi.mock("@/lib/meta/lead-ads", () => ({ setLeadForm: vi.fn(async () => ({})) }));
vi.mock("@/lib/meta/pixel-conversions", () => ({ assertWebsitePixel: vi.fn(async () => { throw Error("Pixel em modo de teste"); }) }));
vi.mock("@/lib/meta/whatsapp-cloud", () => ({
  officialConnection: mock.sender,
  cloudList: mock.list,
  cloudRequest: mock.cloud,
  officialSettings: async () => ({}),
}));
vi.mock("@/lib/meta/template-cache", () => ({ invalidateOfficialTemplates: mock.expire }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "fake" }));
vi.mock("@/lib/client-os/companies", () => ({
  managedMetaCompany: mock.managed,
  requireClientCompanyAccess: mock.member,
}));
vi.mock("@/lib/connectyhub-api/gateway", () => ({
  GatewayHttpError: class extends Error {
    constructor(
      public status: number,
      public code: string,
      message: string,
    ) {
      super(message);
    }
  },
}));
import { manageTemplate } from "@/lib/meta/template-management";
import { expandedInsights } from "@/lib/meta/expanded-insights";
import { createAdPart, mediaBytes } from "@/lib/meta/expanded-ads";
import { metaApiActor } from "@/lib/connectyhub-api/meta-actor";
import { extendedKeys, extendedMeta } from "@/lib/meta/expanded-contract";
import { officialOpenApi, officialApiGuide } from "@/lib/connectyhub-api/official-documentation";

const db = {} as never;
const connection = {
  permissions: ["whatsapp_business_management"],
  organization_id: "org",
  waba_id: "123456",
  status: "connected",
} as never;
const identity = {
  apiClient: { id: "app", organization_id: "org" },
  apiKey: {
    created_by: "issuer",
    client_id: "app",
    organization_id: "org",
    metadata: { product: "whatsapp_official", managed_company: "org" },
  },
  client: db,
};
const ctx = {
  adAccountId: "act_123456",
  pageId: "777777",
  config: { appSecret: "fixture" },
  scopes: ["read_insights"],
};
const account = { id: ctx.adAccountId, currency: "BRL", account_status: 1 };
const object = { id: "444444", status: "PAUSED", account_id: "123456", objective: "OUTCOME_ENGAGEMENT" };
beforeEach(() => {
  vi.resetAllMocks();
  mock.profile.mockResolvedValue(ctx);
  mock.managed.mockResolvedValue({ id: "org", role: "admin" });
  mock.member.mockRejectedValue(Error("unlinked"));
  mock.list.mockResolvedValue([{ id: "333333", name: "modelo", language: "pt_BR" }]);
  mock.cloud.mockResolvedValue({ success: true });
  mock.expire.mockResolvedValue(null);
});
describe("delegação restrita ao projeto", () => {
  it("keeps issuer identity in audit records", async () => {
    expect((await metaApiActor(identity as never)).userId).toBe("issuer");
    expect(mock.managed).toHaveBeenCalledWith(db, "org", undefined);
  });
  it("does not reuse delegation across organizations or projects", async () => {
    for (const change of [
      { client_id: "other" },
      { organization_id: "other" },
      { metadata: { managed_company: "other", product: "whatsapp_official" } },
      { metadata: {} },
    ]) {
      await expect(
        metaApiActor({ ...identity, apiKey: { ...identity.apiKey, ...change } } as never),
      ).rejects.toMatchObject({ status: 403 });
    }
    expect(mock.managed).not.toHaveBeenCalled();
  });
});
describe("variantes do WhatsApp", () => {
  it("checks ownership and name before touching the Graph node", async () => {
    await expect(manageTemplate(db, connection, "edit_template", "666666", {})).rejects.toThrow(
      "não pertence",
    );
    await expect(
      manageTemplate(db, connection, "delete_template", "333333", { name: "outro" }),
    ).rejects.toThrow("nome");
    expect(mock.cloud).not.toHaveBeenCalled();
  });
  it("excludes only one language and expires its cache", async () => {
    await manageTemplate(db, connection, "delete_template", "333333", { name: "modelo" });
    expect(mock.cloud).toHaveBeenCalledWith(
      {},
      "fake",
      "123456/message_templates",
      undefined,
      { name: "modelo", hsm_id: "333333" },
      [],
      true,
    );
    expect(mock.expire).toHaveBeenCalledWith(db, "123456", "org");
  });
  it("edits only template components and never forwards an arbitrary token", async () => {
    const components = [{ type: "BODY", text: "Novo" }];
    await manageTemplate(db, connection, "edit_template", "333333", { components, access_token: "bad" });
    expect(mock.cloud).toHaveBeenCalledWith({}, "fake", "333333", { components });
  });
});
describe("métricas", () => {
  it("keeps missing values distinct from zero", async () => {
    mock.inbox.mockImplementation(async (_ctx, _network, _id, params) =>
      params.metric === "page_media_view" ? { data: [{ values: [{ value: 0 }] }] } : {},
    );
    mock.posts.mockResolvedValue({ posts: [] });
    expect(await expandedInsights(db, "org", { network: "facebook" })).toMatchObject({
      values: { views: 0, reach: null, net_followers: null },
    });
  });
  it("requires specific consent and limits comparison size", async () => {
    await expect(expandedInsights(db, "org", { network: "instagram" })).rejects.toThrow("Reconecte");
    await expect(
      expandedInsights(db, "org", { network: "facebook", ids: "1,2,3,4,5,6,7" }, true),
    ).rejects.toThrow("6 IDs");
  });
});
describe("criação de anúncios", () => {
  const run = (
    action: Parameters<typeof createAdPart>[2],
    b: Record<string, unknown>,
    cap: number | null = 30,
  ) =>
    createAdPart(db, "org", action, { name: "Campanha", destination: "WHATSAPP", country: "BR", ...b }, cap);
  it("keeps HOUSING paused even when caller asks for ACTIVE", async () => {
    mock.graph
      .mockResolvedValueOnce(account)
      .mockResolvedValueOnce({ id: object.id })
      .mockResolvedValueOnce(object);
    await expect(run("create_campaign", { category: "HOUSING", status: "ACTIVE" })).resolves.toMatchObject({
      status: "PAUSED",
    });
    expect(mock.graph.mock.calls[1][2]).toMatchObject({
      status: "PAUSED",
      special_ad_categories: '["HOUSING"]',
      objective: "OUTCOME_ENGAGEMENT",
    });
  });
  it("rejects foreign account, no ceiling and excess budget", async () => {
    const input = {
      campaign_id: object.id,
      connection_id: "222222",
      daily_budget_brl: 50,
      end_time: new Date(Date.now() + 86400000).toISOString(),
    };
    mock.sender.mockResolvedValue({ display_phone: "+5511000000000" });
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ ...object, account_id: "321" });
    await expect(run("create_adset", input)).rejects.toThrow("fora");
    for (const cap of [null, 30]) {
      mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(object);
      await expect(run("create_adset", input, cap)).rejects.toThrow("teto");
    }
    expect(mock.graph.mock.calls.some((args) => args[4] === "POST")).toBe(false);
  });
  it("creates a paused WhatsApp ad set from the selected number", async () => {
    mock.sender.mockResolvedValue({ display_phone: "+5511000000000" });
    mock.graph
      .mockResolvedValueOnce(account)
      .mockResolvedValueOnce(object)
      .mockResolvedValueOnce({ id: object.id })
      .mockResolvedValueOnce(object);
    await run("create_adset", {
      campaign_id: object.id,
      connection_id: "222222",
      daily_budget_brl: 20,
      end_time: new Date(Date.now() + 86400000).toISOString(),
    });
    expect(mock.graph.mock.calls[2][2]).toMatchObject({
      daily_budget: "2000",
      status: "PAUSED",
      destination_type: "WHATSAPP",
      optimization_goal: "CONVERSATIONS",
    });
  });
  it("creates a lead form linked to the CRM and a paused lead campaign without Pixel", async () => {
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: "555555" });
    const form = await run("create_lead_form", { name: "Cadastro", privacy_url: "https://exemplo.com/privacidade", questions: ["FULL_NAME", "PHONE"] });
    expect(form).toMatchObject({ id: "555555", crm_connected: true });
    expect(mock.graph.mock.calls[1][1]).toBe("777777/leadgen_forms");
    expect(mock.graph.mock.calls[1][3]).toBe(true);
    expect(JSON.parse(mock.graph.mock.calls[1][2].questions)).toEqual([{ type: "FULL_NAME" }, { type: "PHONE" }]);
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: object.id }).mockResolvedValueOnce(object);
    await run("create_campaign", { destination: "LEAD_FORM", category: "NONE" });
    expect(mock.graph.mock.calls[3][2]).toMatchObject({ objective: "OUTCOME_LEADS", status: "PAUSED" });
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_creative", { destination: "LEAD_FORM", lead_gen_form_id: "555555", lead_form_receipt: "forged", message: "Cadastre-se agora", image_hash: "h", image_receipt: "x" })).rejects.toThrow();
  });
  it("blocks website campaigns when the Pixel cannot measure them", async () => {
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_campaign", { destination: "WEBSITE", category: "NONE" })).rejects.toThrow("modo de teste");
    expect(mock.graph.mock.calls.some((args) => args[4] === "POST")).toBe(false);
  });
  it("uses a scanned WhatsApp only from the owner's panel and only when connected to this company", async () => {
    const instance = "11111111-2222-3333-4444-555555555555";
    const rows: Record<string, unknown> = { phone_number: "5511912345678", status: "connected" };
    const scannedDb = { from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: rows, error: null }) }; return q; } } as never;
    const input = { name: "Campanha", destination: "WHATSAPP", country: "BR", campaign_id: object.id, whatsapp_instance_id: instance, daily_budget_brl: 20, end_time: new Date(Date.now() + 86400000).toISOString() };
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(object).mockResolvedValueOnce({ id: object.id }).mockResolvedValueOnce(object);
    await createAdPart(scannedDb, "org", "create_adset", input, 30, { allowScannedNumbers: true });
    expect(JSON.parse(mock.graph.mock.calls[2][2].promoted_object)).toEqual({ page_id: "777777", whatsapp_phone_number: "5511912345678" });
    // The public API path never accepts a scanned number in place of an authorized official connection.
    mock.graph.mockResolvedValueOnce(account);
    await expect(createAdPart(scannedDb, "org", "create_adset", input, 30)).rejects.toThrow("Identificador");
  });
  it("sends headline, description and the chosen button, and uses the video's own frame as cover", async () => {
    const { createHmac } = await import("node:crypto");
    const sign = (kind: string, id: string) => createHmac("sha256", "fixture").update(JSON.stringify(["org", ctx.adAccountId, kind, id])).digest("hex");
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: "888888" });
    await run("create_creative", { destination: "WEBSITE", link: "https://loja.exemplo.com/produto/1", message: "Confira a oferta", headline: "Oferta da semana", description: "Só até domingo",
      call_to_action: "SHOP_NOW", image_hash: "h1", image_receipt: sign("image", "h1") });
    const spec = JSON.parse(mock.graph.mock.calls[1][2].object_story_spec);
    expect(spec.link_data).toMatchObject({ name: "Oferta da semana", description: "Só até domingo", call_to_action: { type: "SHOP_NOW" } });
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_creative", { destination: "WEBSITE", link: "https://loja.exemplo.com", message: "Confira a oferta", call_to_action: "WHATSAPP_MESSAGE", image_hash: "h1", image_receipt: sign("image", "h1") })).rejects.toThrow("Botão");
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ status: { video_status: "ready" }, thumbnails: { data: [{ uri: "https://cdn.exemplo.com/quadro.jpg" }] } }).mockResolvedValueOnce({ id: "999999" });
    await run("create_creative", { destination: "WEBSITE", link: "https://loja.exemplo.com", message: "Veja o vídeo", headline: "Novidade", video_id: "123456", video_receipt: sign("video", "123456") });
    const video = JSON.parse(mock.graph.mock.calls[5][2].object_story_spec).video_data;
    expect(video).toMatchObject({ video_id: "123456", image_url: "https://cdn.exemplo.com/quadro.jpg", title: "Novidade" });
  });
  it("creates Messenger, Instagram Direct and call ads with Meta's own buttons", async () => {
    const { createHmac } = await import("node:crypto");
    const sign = (kind: string, id: string) => createHmac("sha256", "fixture").update(JSON.stringify(["org", ctx.adAccountId, kind, id])).digest("hex");
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: "888888" });
    await run("create_creative", { destination: "MESSENGER", message: "Fale com a gente", image_hash: "h1", image_receipt: sign("image", "h1") });
    expect(JSON.parse(mock.graph.mock.calls[1][2].object_story_spec).link_data).toMatchObject({ link: "https://www.facebook.com/777777", call_to_action: { type: "MESSAGE_PAGE", value: { app_destination: "MESSENGER" } } });
    // Direct needs the company's Instagram connected.
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_creative", { destination: "INSTAGRAM_DIRECT", message: "Chame no Direct", image_hash: "h1", image_receipt: sign("image", "h1") })).rejects.toThrow("Instagram");
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_creative", { destination: "PHONE_CALL", phone: "123", message: "Ligue agora mesmo", image_hash: "h1", image_receipt: sign("image", "h1") })).rejects.toThrow("telefone");
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: "888889" });
    await run("create_creative", { destination: "PHONE_CALL", phone: "(11) 98765-4321", message: "Ligue agora mesmo", image_hash: "h1", image_receipt: sign("image", "h1") });
    expect(JSON.parse(mock.graph.mock.calls.at(-1)![2].object_story_spec).link_data.call_to_action).toEqual({ type: "CALL_NOW", value: { link: "tel:+5511987654321" } });
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(object).mockResolvedValueOnce({ id: object.id }).mockResolvedValueOnce(object);
    await run("create_adset", { destination: "MESSENGER", campaign_id: object.id, daily_budget_brl: 20, end_time: new Date(Date.now() + 86400000).toISOString() });
    expect(mock.graph.mock.calls.at(-2)![2]).toMatchObject({ destination_type: "MESSENGER", optimization_goal: "CONVERSATIONS", promoted_object: '{"page_id":"777777"}' });
  });
  it("sends several text options and keeps the ad with the main text when Meta refuses them", async () => {
    const { createHmac } = await import("node:crypto");
    const sign = (kind: string, id: string) => createHmac("sha256", "fixture").update(JSON.stringify(["org", ctx.adAccountId, kind, id])).digest("hex");
    const input = { destination: "WHATSAPP", connection_id: "222222", message: "Texto principal do anúncio", headline: "Título A", extra_messages: ["Outro texto do anúncio", "Texto principal do anúncio", ""], extra_headlines: ["Título B"], image_hash: "h1", image_receipt: sign("image", "h1") };
    mock.sender.mockResolvedValue({ display_phone: "+5511000000000" });
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: "888888" });
    await expect(run("create_creative", input)).resolves.toMatchObject({ text_options: 2 });
    expect(JSON.parse(mock.graph.mock.calls[1][2].asset_feed_spec)).toEqual({ bodies: [{ text: "Texto principal do anúncio" }, { text: "Outro texto do anúncio" }], titles: [{ text: "Título A" }, { text: "Título B" }], optimization_type: "DEGREES_OF_FREEDOM" });
    const { MetaGraphError } = await import("@/lib/meta/ads-leads-context");
    mock.graph.mockResolvedValueOnce(account).mockRejectedValueOnce(Object.assign(new (MetaGraphError as unknown as new (m: string) => Error)("asset_feed_spec inválido"), { definitive: true })).mockResolvedValueOnce({ id: "888890" });
    await expect(run("create_creative", input)).resolves.toMatchObject({ id: "888890", text_options: 1 });
    expect(mock.graph.mock.calls.at(-1)![2].asset_feed_spec).toBeUndefined();
  });
  it("builds a carousel and sends Advantage+ enhancements, dropping them when Meta refuses", async () => {
    const { createHmac } = await import("node:crypto");
    const sign = (kind: string, id: string) => createHmac("sha256", "fixture").update(JSON.stringify(["org", ctx.adAccountId, kind, id])).digest("hex");
    mock.sender.mockResolvedValue({ display_phone: "+5511000000000" });
    const carousel = [{ image_hash: "c1", image_receipt: sign("image", "c1"), headline: "Cartão 1" }, { image_hash: "c2", image_receipt: sign("image", "c2") }];
    const input = { destination: "WHATSAPP", connection_id: "222222", message: "Texto principal do anúncio", headline: "Título", carousel, enhancements: ["image_touchups"], extra_messages: ["Outro texto"] };
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce({ id: "888891" });
    await expect(run("create_creative", input)).resolves.toMatchObject({ id: "888891", enhancements: "applied" });
    const args = mock.graph.mock.calls.at(-1)![2];
    const link = JSON.parse(args.object_story_spec).link_data;
    expect(link.child_attachments.map((c: { image_hash: string; name: string }) => [c.image_hash, c.name])).toEqual([["c1", "Cartão 1"], ["c2", "Título"]]);
    expect(args.asset_feed_spec).toBeUndefined();
    const dof = JSON.parse(args.degrees_of_freedom_spec).creative_features_spec;
    expect(dof.image_touchups).toEqual({ enroll_status: "OPT_IN" });
    expect(dof.enhance_cta).toEqual({ enroll_status: "OPT_OUT" });
    expect(dof.image_animation).toBeUndefined();
    const { MetaGraphError } = await import("@/lib/meta/ads-leads-context");
    mock.graph.mockResolvedValueOnce(account).mockRejectedValueOnce(Object.assign(new (MetaGraphError as unknown as new (m: string) => Error)("dof inválido"), { definitive: true })).mockResolvedValueOnce({ id: "888892" });
    const out = await run("create_creative", input) as Record<string, unknown>;
    expect(out).toMatchObject({ id: "888892", enhancements: "dropped" });
    expect(String(out.text_options_note)).toContain("melhorias automáticas");
    expect(mock.graph.mock.calls.at(-1)![2].degrees_of_freedom_spec).toBeUndefined();
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_creative", { ...input, carousel: carousel.slice(0, 1) })).rejects.toThrow("2 a 10");
    mock.graph.mockResolvedValueOnce(account);
    await expect(run("create_creative", { ...input, carousel: [carousel[0], { image_hash: "c9", image_receipt: "x" }] })).rejects.toThrow("comprovantes");
  });
  it("sends the attribution window only for website conversions", async () => {
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(object);
    mock.sender.mockResolvedValue({ display_phone: "+5511000000000" });
    mock.graph.mockResolvedValueOnce({ id: object.id }).mockResolvedValueOnce(object);
    await run("create_adset", { campaign_id: object.id, connection_id: "222222", daily_budget_brl: 20, attribution: "1c", end_time: new Date(Date.now() + 86400000).toISOString() });
    expect(mock.graph.mock.calls[2][2].attribution_spec).toBeUndefined();
  });
  it("targets several cities at once", async () => {
    mock.sender.mockResolvedValue({ display_phone: "+5511000000000" });
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(object).mockResolvedValueOnce({ id: object.id }).mockResolvedValueOnce(object);
    await run("create_adset", { campaign_id: object.id, connection_id: "222222", city_keys: ["111", "222"], daily_budget_brl: 20, end_time: new Date(Date.now() + 86400000).toISOString() });
    expect(JSON.parse(mock.graph.mock.calls[2][2].targeting).geo_locations.cities.map((c: { key: string }) => c.key)).toEqual(["111", "222"]);
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(object);
    await expect(run("create_adset", { campaign_id: object.id, connection_id: "222222", city_keys: ["abc"], daily_budget_brl: 20, end_time: new Date(Date.now() + 86400000).toISOString() })).rejects.toThrow("cidades");
  });
  it("publishes only with the amount the person confirmed and keeps a future start as scheduled", async () => {
    const start = new Date(Date.now() + 2 * 86400000).toISOString();
    const tree = (status: string) => [
      { id: object.id, name: "Campanha", account_id: "123456", status, daily_budget: "0" },
      { data: [{ id: "555555", status, daily_budget: "3000", start_time: start }] },
      { data: [{ id: "666666", status, adset_id: "555555" }] },
    ];
    mock.graph.mockResolvedValueOnce(account).mockResolvedValueOnce(account);
    await expect(run("publish_campaign", { campaign_id: object.id, approved_daily_brl: 30 })).rejects.toThrow("Confirme");
    await expect(run("publish_campaign", { campaign_id: object.id, confirmed: true, approved_daily_brl: 30 }, null)).rejects.toThrow("teto");
    mock.graph.mockResolvedValueOnce(account);
    for (const r of tree("PAUSED")) mock.graph.mockResolvedValueOnce(r);
    await expect(run("publish_campaign", { campaign_id: object.id, confirmed: true, approved_daily_brl: 20 }, 100)).rejects.toThrow("não confere");
    expect(mock.graph.mock.calls.some(c => c[4] === "POST")).toBe(false);
    mock.graph.mockReset();
    mock.graph.mockResolvedValueOnce(account);
    for (const r of tree("PAUSED")) mock.graph.mockResolvedValueOnce(r);
    mock.graph.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: true });
    for (const r of tree("ACTIVE")) mock.graph.mockResolvedValueOnce(r);
    const result = await run("publish_campaign", { campaign_id: object.id, confirmed: true, approved_daily_brl: 30 }, 100);
    expect(result).toMatchObject({ status: "ACTIVE", scheduled: true });
    expect(String((result as { message: string }).message)).toMatch(/^Agendada: começa às \d{2}:\d{2} de /);
    expect(mock.graph.mock.calls.filter(c => c[4] === "POST").map(c => c[1])).toEqual(["666666", "555555", object.id]);
  });
  it("never retries an uncertain Graph write", async () => {
    mock.graph.mockResolvedValueOnce(account).mockRejectedValueOnce(Error("timeout"));
    await expect(run("create_campaign", { category: "NONE" })).rejects.toMatchObject({ uncertain: true });
    expect(mock.graph).toHaveBeenCalledTimes(2);
  });
  it("refuses forged receipts and invalid files", async () => {
    expect(() => mediaBytes("image/png", "ZmFrZQ==")).toThrow();
    mock.graph.mockResolvedValueOnce(account);
    await expect(
      run("create_creative", { destination: "WEBSITE", image_hash: "fake", image_receipt: "x" }),
    ).rejects.toThrow("comprovantes");
  });
});
it("documents each API extension and MCP tool with its required arguments", () => {
  for (const key of extendedKeys) {
    const spec = extendedMeta[key];
    const op = officialOpenApi.paths["/meta" + spec.path][spec.method.toLowerCase()] as Record<
      string,
      unknown
    >;
    expect(op.operationId).toBe("meta_" + key);
    expect(officialApiGuide).toContain("meta_" + key);
    for (const k of spec.required) expect(JSON.stringify(op)).toContain('"' + k + '"');
  }
});
