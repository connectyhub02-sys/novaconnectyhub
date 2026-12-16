import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  metaEventFamily, onboardingState, parseAdminFamilies, parseAdsStatus, parseBudgetCap, parseDailyBudget,
  parseOnboardingRequest, parsePhoneList, parsePixelEvent,
} from "@/lib/connectyhub-api/meta-api-policy";
import { evaluateMetaCapabilities, evaluateMetaCapability, metaCapabilityFamilies, type MetaCapabilityInput } from "@/lib/connectyhub-api/meta-capabilities";
import { metaApiRoutes, officialApiGuide, officialOpenApi } from "@/lib/connectyhub-api/official-documentation";

const now = Date.parse("2026-12-16T12:00:00Z");
const sha = (value: string) => createHash("sha256").update(value).digest("hex");

describe("Meta API rules", () => {
  it("maps webhook events to the family that can turn them off", () => {
    expect(metaEventFamily("meta.message.received")).toBe("inbox");
    expect(metaEventFamily("meta.comment.received")).toBe("comments");
    expect(metaEventFamily("meta.lead.received")).toBe("lead_ads");
    expect(metaEventFamily("meta.publish.failed")).toBe("publishing");
    expect(metaEventFamily("whatsapp.message.received")).toBeNull();
  });

  it("validates admin controls", () => {
    expect(parseAdminFamilies(["ads_manage", "ads_manage", "inbox"])).toEqual(["ads_manage", "inbox"]);
    expect(() => parseAdminFamilies(["whatsapp_messaging"])).toThrow("Área desconhecida");
    expect(parseBudgetCap(null)).toBeNull();
    expect(parseBudgetCap("150.555")).toBe(150.56);
    expect(() => parseBudgetCap(0)).toThrow("Teto");
  });

  it("blocks ads spend without a ceiling and above it", () => {
    expect(parseAdsStatus("PAUSED")).toBe("PAUSED");
    expect(() => parseAdsStatus("DELETED")).toThrow("status");
    expect(() => parseDailyBudget(50, null)).toThrow("teto");
    expect(() => parseDailyBudget(250, 200)).toThrow("acima do teto");
    expect(parseDailyBudget(199.99, 200)).toBe(19999);
  });

  it("accepts only https return links for hosted onboarding and tracks its state", () => {
    expect(parseOnboardingRequest({})).toEqual({ kind: "meta_assets", returnUrl: null });
    expect(parseOnboardingRequest({ kind: "whatsapp", return_url: "https://app.example/ok" }).returnUrl).toBe("https://app.example/ok");
    expect(() => parseOnboardingRequest({ return_url: "http://app.example" })).toThrow("https");
    expect(() => parseOnboardingRequest({ kind: "x" })).toThrow("kind");
    const future = new Date(now + 1000).toISOString(), past = new Date(now - 1000).toISOString();
    expect(onboardingState({ status: "pending", expires_at: future, completed_at: null }, now)).toBe("pending");
    expect(onboardingState({ status: "opened", expires_at: past, completed_at: null }, now)).toBe("expired");
    expect(onboardingState({ status: "opened", expires_at: past, completed_at: past }, now)).toBe("completed");
  });

  it("hashes personal data of website events and requires consent", () => {
    const base = { consent: true, event_name: "Purchase", event_id: "order-1", visitor_id: "6f1c2a8e-1b2c-4d3e-8f90-123456789abc", event_source_url: "https://loja.example/obrigado", custom_data: { value: 10, currency: "brl" } };
    const event = parsePixelEvent({ ...base, user_data: { email: " Ana@Example.com ", phone: "+55 (11) 99999-0000", fbp: "fb.1.1700000000000.abc" } }, now);
    expect(event.userData).toEqual({ em: [sha("ana@example.com")], ph: [sha("5511999990000")], fbp: "fb.1.1700000000000.abc" });
    expect(event.customData).toEqual({ value: 10, currency: "BRL" });
    expect(() => parsePixelEvent({ ...base, consent: false }, now)).toThrow("consent");
    expect(() => parsePixelEvent({ ...base, custom_data: undefined }, now)).toThrow("Purchase");
    expect(() => parsePixelEvent({ ...base, event_source_url: "http://x" }, now)).toThrow("https");
  });

  it("normalizes phone lists", () => {
    expect(parsePhoneList(["+55 11 99999-0000", "5511999990000"])).toEqual(["5511999990000"]);
    expect(() => parsePhoneList(["123"])).toThrow("phones[0]");
  });
});

const ready: MetaCapabilityInput = {
  oauth: { connected: true, grantedPermissions: metaCapabilityFamilies.flatMap((family) => [...family.permissions]), facebookPageId: "1", instagramBusinessId: "2", adAccountId: "act_3" },
  whatsappGrantCount: 1,
  officialProjectEnabled: true,
};

describe("capabilities with admin control", () => {
  it("opens every approved family that has an endpoint", () => {
    const map = Object.fromEntries(evaluateMetaCapabilities(ready).map((item) => [item.id, item.status]));
    for (const id of ["connections", "whatsapp_campaigns", "inbox", "comments", "publishing", "lead_ads", "pixel_conversions", "ads_read", "ads_manage"]) expect(map[id]).toBe("available");
    expect(map.organic_insights).toBe("meta_review_pending");
  });

  it("closes a family turned off by the administration, and everything with the global switch", () => {
    const inbox = metaCapabilityFamilies.find((family) => family.id === "inbox")!;
    expect(evaluateMetaCapability(inbox, { ...ready, disabledFamilies: ["inbox"] }).status).toBe("admin_disabled");
    expect(evaluateMetaCapabilities({ ...ready, metaApiEnabled: false }).every((item) => item.status === "admin_disabled")).toBe(true);
  });

  it("requires the API project to be enabled for every family", () => {
    expect(evaluateMetaCapabilities({ ...ready, officialProjectEnabled: false }).filter((item) => item.status === "available")).toEqual([]);
  });

  it("lets connections work before the company connected Meta", () => {
    const connections = metaCapabilityFamilies.find((family) => family.id === "connections")!;
    expect(evaluateMetaCapability(connections, { ...ready, oauth: null, whatsappGrantCount: 0 }).status).toBe("available");
  });
});

describe("Meta API documentation", () => {
  it("documents every route under /meta without overriding WhatsApp paths", () => {
    const paths = officialOpenApi.paths as Record<string, Record<string, unknown>>;
    for (const [method, path] of metaApiRoutes) expect(paths[`/meta${path}`]?.[method.toLowerCase()]).toBeTruthy();
    expect(paths["/connections"].servers).toBeUndefined();
    expect(paths["/connections"].get).toBeTruthy();
    expect(officialApiGuide).toContain("POST /comments/moderate");
  });
});
