import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { mock, FakeMetaError } = vi.hoisted(() => ({ mock: { graph: vi.fn(), products: vi.fn(), open: vi.fn(), pixel: vi.fn(), record: vi.fn(), publish: vi.fn(), audit: vi.fn() },
  FakeMetaError: class extends Error { constructor(m: string, public definitive: boolean) { super(m); } } }));
vi.mock("@/lib/meta/ads-leads-context", () => ({ adsLeadsGraph: mock.graph, requireMetaScopes: vi.fn(), metaRecord: (v: unknown) => v && typeof v === "object" ? v : {}, MetaGraphError: FakeMetaError }));
vi.mock("@/lib/meta/inbox-content", () => ({ loadInboxContext: async () => ({ adAccountId: "act_123456", pageId: "777777", instagramId: null, pageToken: "p", scopes: ["catalog_management", "ads_management"] }) }));
vi.mock("@/lib/client-os/sales-catalog", () => ({ listOrganizationSalesCatalog: mock.products }));
vi.mock("@/lib/sales-catalog/public-commerce-access", () => ({ isPublicCommerceAvailable: mock.open }));
vi.mock("@/lib/meta/pixel-conversions", () => ({ pixelConfiguration: mock.pixel }));
vi.mock("@/lib/meta/lead-journey", () => ({ recordCampaign: mock.record }));
vi.mock("@/lib/meta/expanded-ads", () => ({ AD_URL_TAGS: "utm", createAdPart: mock.publish }));
vi.mock("@/lib/sales-catalog/public-urls", () => ({ buildSalesCatalogStoreUrl: (s: string) => `https://app.x/loja/${s}`, buildSalesCatalogStoreProductUrl: (i: { storeSlug: string; productId: string }) => `https://app.x/loja/${i.storeSlug}/produto/${i.productId}` }));
import { createCatalogCampaign, syncCatalog } from "@/lib/meta/ads-catalog";

const client = { from: (table: string) => table === "organizations"
  ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { slug: "loja-x", name: "Loja X" }, error: null }) }) }) }
  : { insert: mock.audit } } as never;
const account = { id: "act_123456", currency: "BRL", account_status: 1, business: { id: "999999" } };
const item = (id: string, extra = {}) => ({ id, title: `Produto ${id}`, description: "", category: "Roupas", price: "50,00", currency: "BRL", status: "active", offer: {}, media: [{ kind: "image", contentType: "image/jpeg", storageUrl: `https://cdn.x/${id}.jpg` }], ...extra });

beforeEach(() => { vi.clearAllMocks(); mock.open.mockResolvedValue(true); mock.pixel.mockResolvedValue(null); });
describe("catalog ads", () => {
  it("creates the catalog once, upserts products, retires the ones that left and creates the sets", async () => {
    mock.products.mockResolvedValue([item("p1"), item("p2", { price: null })]);
    mock.graph.mockImplementation(async (_c, path: string, params: Record<string, string>, _p, method = "GET") => {
      if (path === "act_123456") return account;
      if (path.endsWith("owned_product_catalogs") && method === "GET") return { data: [{ id: "555", name: "Outro" }] };
      if (path.endsWith("owned_product_catalogs")) return { id: "4444444" };
      if (path === "4444444/products") return { data: [{ retailer_id: "old" }, { retailer_id: "p1" }] };
      if (path === "4444444/items_batch") return { handles: ["h1"], validation_status: [] };
      if (path === "4444444/product_sets" && method === "GET") return { data: [] };
      if (path === "4444444/product_sets") return { id: "3333333" };
      throw Error("unexpected " + path + JSON.stringify(params));
    });
    const out = await syncCatalog(client, "org", "user");
    expect(out).toMatchObject({ catalogId: "4444444", created: true, sent: 1, retired: 1, setsCreated: ["Todos os produtos", "Categoria · Roupas"] });
    const batch = mock.graph.mock.calls.find(c => c[1] === "4444444/items_batch")!;
    const requests = JSON.parse(batch[2].requests);
    expect(requests).toEqual([expect.objectContaining({ method: "UPDATE", data: expect.objectContaining({ id: "p1", price: "50.00 BRL", link: "https://app.x/loja/loja-x/produto/p1" }) }), { method: "UPDATE", data: { id: "old", availability: "out of stock" } }]);
    expect(mock.graph.mock.calls.some(c => c[4] === "DELETE")).toBe(false);
  });
  it("refuses a closed store", async () => {
    mock.open.mockResolvedValue(false);
    mock.graph.mockResolvedValue(account);
    mock.products.mockResolvedValue([item("p1")]);
    await expect(syncCatalog(client, "org", "user")).rejects.toThrow("loja");
  });
  it("creates the campaign paused, falling back to the older catalog objective, and publishes only when asked", async () => {
    const posts: [string, Record<string, string>][] = [];
    mock.graph.mockImplementation(async (_c, path: string, params: Record<string, string>, _p, method = "GET") => {
      if (path === "act_123456") return account;
      if (path.endsWith("owned_product_catalogs")) return { data: [{ id: "4444444", name: "ConnectyHub · loja-x", product_count: 3 }] };
      if (path === "4444444/product_sets") return { data: [{ id: "3333333", name: "Todos os produtos" }] };
      if (method === "POST") {
        posts.push([path, params]);
        if (path.endsWith("campaigns") && params.objective === "OUTCOME_SALES") throw new FakeMetaError("objetivo", true);
        return { id: String(1000000 + posts.length) };
      }
      throw Error("unexpected " + path);
    });
    const base = { name: "Catálogo", productSetId: "3333333", dailyBudget: 30, message: "Novidades da semana" };
    const draft = await createCatalogCampaign(client, "org", "user", base);
    expect(draft).toMatchObject({ published: false });
    expect(posts.map(p => p[0])).toEqual(["act_123456/campaigns", "act_123456/campaigns", "act_123456/adsets", "act_123456/adcreatives", "act_123456/ads"]);
    expect(posts[1][1]).toMatchObject({ objective: "PRODUCT_CATALOG_SALES", status: "PAUSED", promoted_object: '{"product_catalog_id":"4444444"}' });
    expect(posts[2][1]).toMatchObject({ daily_budget: "3000", optimization_goal: "LINK_CLICKS", status: "PAUSED" });
    expect(JSON.parse(posts[3][1].object_story_spec).template_data).toMatchObject({ name: "{{product.name}}", link: "https://app.x/loja/loja-x", call_to_action: { type: "SHOP_NOW" } });
    expect(posts[3][1].product_set_id).toBe("3333333");
    expect(mock.publish).not.toHaveBeenCalled();
    mock.publish.mockResolvedValue({ message: "Publicada." });
    await expect(createCatalogCampaign(client, "org", "user", { ...base, publish: true, confirmed: true, approvedDaily: 30 })).resolves.toMatchObject({ published: true });
    expect(mock.publish.mock.calls[0][3]).toMatchObject({ confirmed: true, approved_daily_brl: 30 });
    await expect(createCatalogCampaign(client, "org", "user", { ...base, productSetId: "9999999" })).rejects.toThrow("grupo");
  });
});
