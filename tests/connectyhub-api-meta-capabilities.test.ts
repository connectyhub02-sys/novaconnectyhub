import { describe, expect, it } from "vitest";
import {
  allowedMetaAssets,
  evaluateMetaCapabilities,
  evaluateMetaCapability,
  metaCapabilityFamilies,
  type MetaCapabilityInput,
} from "@/lib/connectyhub-api/meta-capabilities";

const allPermissions = [...new Set(metaCapabilityFamilies.flatMap((family) => family.permissions))];
const ready: MetaCapabilityInput = {
  oauth: { connected: true, grantedPermissions: allPermissions, facebookPageId: "1", instagramBusinessId: "2", adAccountId: "act_3" },
  whatsappGrantCount: 1,
  officialProjectEnabled: true,
};
const family = (id: string) => {
  const found = metaCapabilityFamilies.find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found;
};
const byId = (input: MetaCapabilityInput) => Object.fromEntries(evaluateMetaCapabilities(input).map((item) => [item.id, item]));

describe("Meta capability map", () => {
  it("has unique ids and only exposes implemented families as supported", () => {
    const ids = metaCapabilityFamilies.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const supported = evaluateMetaCapabilities(ready).filter((item) => item.supported).map((item) => item.id);
    expect([...supported].sort()).toEqual(["connections", "whatsapp_messaging", "whatsapp_campaigns", "whatsapp_conversion_events", "catalog", "inbox", "comments", "publishing", "lead_ads", "pixel_conversions", "ads_read", "ads_manage", "organic_insights"].sort());
  });

  it("marks the official WhatsApp API available when a number is granted and the project is enabled", () => {
    expect(byId(ready).whatsapp_messaging).toMatchObject({ available: true, status: "available", reason: null, endpoint: "/api/v1/whatsapp" });
  });

  it("explains a missing number grant before the project switch", () => {
    const result = evaluateMetaCapability(family("whatsapp_messaging"), { ...ready, whatsappGrantCount: 0, officialProjectEnabled: false });
    expect(result).toMatchObject({ available: false, status: "asset_missing" });
    expect(result.next_action).toContain("número WhatsApp");
  });

  it("reports a disabled official project", () => {
    expect(evaluateMetaCapability(family("whatsapp_messaging"), { ...ready, officialProjectEnabled: false }).status).toBe("project_disabled");
  });

  it("does not require a Meta login for WhatsApp, which runs on the platform connection", () => {
    expect(evaluateMetaCapability(family("whatsapp_messaging"), { ...ready, oauth: null }).status).toBe("available");
  });

  it("keeps the routes ready for Meta's approval closed until App Review changes", () => {
    const map = byId(ready);
    expect(map.whatsapp_conversion_events).toMatchObject({ supported: true, available: false, endpoint: "/api/v1/meta/whatsapp/conversion-events" });
    expect(map.catalog).toMatchObject({ supported: true, available: false, endpoint: "/api/v1/meta/catalogs" });
  });

  it("opens a ready family as soon as its App Review state is approved", () => {
    expect(evaluateMetaCapability({ ...family("catalog"), appReview: "approved" }, ready).status).toBe("available");
    expect(evaluateMetaCapability({ ...family("whatsapp_conversion_events"), appReview: "approved" }, ready).status).toBe("available");
  });

  it("keeps families waiting on Meta closed even when the customer granted everything", () => {
    const map = byId(ready);
    expect(map.organic_insights).toMatchObject({ available: true, status: "available" });
    expect(map.catalog).toMatchObject({ available: false, status: "meta_review_pending" });
    expect(map.whatsapp_conversion_events).toMatchObject({ available: false, status: "meta_review_pending" });
  });

  it("asks to connect Meta before anything else for page, Instagram and ads families", () => {
    const map = byId({ ...ready, oauth: null });
    for (const id of ["inbox", "comments", "publishing", "lead_ads", "ads_read", "ads_manage"]) {
      expect(map[id]).toMatchObject({ available: false, status: "authorization_missing" });
    }
  });

  it("lists the exact permissions the customer did not grant", () => {
    const result = evaluateMetaCapability(family("comments"), {
      ...ready,
      oauth: { ...ready.oauth!, grantedPermissions: ["pages_read_user_content"] },
    });
    expect(result.status).toBe("authorization_missing");
    expect(result.missing_permissions).toEqual(["pages_manage_engagement", "instagram_manage_comments"]);
  });

  it("asks for the right asset when the permission exists but no account was chosen", () => {
    const result = evaluateMetaCapability(family("ads_read"), { ...ready, oauth: { ...ready.oauth!, adAccountId: null } });
    expect(result).toMatchObject({ status: "asset_missing" });
    expect(result.next_action).toContain("conta de anúncios");
  });

  it("accepts either a page or an Instagram account for social families", () => {
    const pageOnly = { ...ready, oauth: { ...ready.oauth!, instagramBusinessId: null } };
    expect(evaluateMetaCapability(family("publishing"), pageOnly).status).toBe("available");
  });

  it("allows approved insights only on a selected network with its own consent", () => {
    expect(byId(ready).organic_insights).toMatchObject({ supported: true, available: true });
    const single={...ready,oauth:{...ready.oauth!,instagramBusinessId:null,grantedPermissions:["read_insights"]}};
    expect(byId(single).organic_insights.available).toBe(true);
    single.oauth.grantedPermissions=["instagram_manage_insights"];
    expect(byId(single).organic_insights.status).toBe("authorization_missing");
  });

  it("limits actions to the company's own chosen assets", () => {
    expect(allowedMetaAssets(ready, "ad_account")).toEqual(["act_3"]);
    expect(allowedMetaAssets(ready, "page_or_instagram")).toEqual(["1", "2"]);
    expect(allowedMetaAssets({ ...ready, oauth: { ...ready.oauth!, instagramBusinessId: null } }, "instagram_account")).toEqual([]);
    expect(allowedMetaAssets({ ...ready, oauth: null }, "facebook_page")).toEqual([]);
  });
});

it("diagnoses consent separately from asset selection without exposing disabled networks", () => {
  const fb = byId({...ready,oauth:{...ready.oauth!,grantedPermissions:["read_insights"]}}).organic_insights;
  expect(fb).toMatchObject({available:true, networks:["facebook"],network_access:{facebook:"available",instagram:"authorization_missing"}});
  const ig = byId({...ready,oauth:{...ready.oauth!,facebookPageId:null}}).organic_insights;
  expect(ig).toMatchObject({available:true,networks:["instagram"],network_access:{instagram:"available",facebook:"asset_missing"}});
  const none = byId({...ready,oauth:null}).organic_insights;
  expect(none.network_access).toEqual({facebook:"authorization_missing",instagram:"authorization_missing"});
  expect(byId({...ready,disabledFamilies:["organic_insights"]}).organic_insights.network_access).toBeUndefined();
  expect(byId({...ready,officialProjectEnabled:false}).organic_insights.networks).toBeUndefined();
});
