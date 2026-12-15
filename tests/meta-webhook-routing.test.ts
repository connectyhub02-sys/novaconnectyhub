import { describe, expect, it } from "vitest";
import { findMetaWebhookIntegration } from "../src/lib/meta/webhook-routing";

const row = (organization: string, metadata: Record<string, unknown> | null) => ({ id: organization, organization_id: organization, metadata });
describe("Meta webhook workspace ownership", () => {
  const selection = {
    selected_instagram_business_id: "ig",
    selected_facebook_page_id: "page",
    webhook_activation: {ok: true, pageId: "page"},
  };
  const owner = {
    ...row("active", selection), workspace: {status: "active", purpose: null},
  };
  const pilot = {
    ...row("pilot", {...selection, review_pilot: {}}),
    workspace: {status: "trial", purpose: "meta_app_review"},
  };

  it.each([
    ["page", "meta.page.messaging"],
    ["ig", "meta.instagram.messaging"],
    ["ig", "meta.instagram.comments"],
    ["page", "meta.page.feed"],
  ])("routes %s %s to the verified subscriber instead of a duplicate review pilot", (id, type) => {
    expect(findMetaWebhookIntegration([pilot, owner], id, type)).toBe(owner);
    expect(findMetaWebhookIntegration([owner, pilot], id, type)).toBe(owner);
    expect(findMetaWebhookIntegration([pilot], id, type)).toBe(pilot);
    expect(findMetaWebhookIntegration([pilot, owner, {...owner, organization_id:"other"}], id, type)).toBeNull();
  });

  it("keeps ambiguous data isolated without explicit ownership and a matching Page subscription", () => {
    for (const other of [
      {...pilot, workspace: owner.workspace},
      {...pilot, metadata: selection},
      {...pilot, workspace: null},
      {...pilot, metadata: {...pilot.metadata, selected_facebook_page_id:"other"}},
      {...pilot, workspace: {status:"trial",purpose:null}},
    ]) {
      expect(findMetaWebhookIntegration([owner, other], "ig", "meta.instagram.messaging")).toBeNull();
    }
    for (const other of [
      {...owner, workspace:{status:"paused",purpose:null}},
      {...owner, metadata:{...selection, webhook_activation:{ok:false, pageId:"page"}}},
      {...owner, metadata:{...selection, webhook_activation:{ok:true, pageId:"other"}}},
    ]) {
      expect(findMetaWebhookIntegration([pilot, other], "page", "meta.page.messaging")).toBeNull();
    }
    expect(findMetaWebhookIntegration([pilot, owner], "page", "meta.page.leadgen")).toBeNull();
    expect(findMetaWebhookIntegration([pilot, owner], "ig", "meta.page.messaging")).toBeNull();
  });
  it("does not route discovered Pages or Instagram accounts", () => {
    expect(findMetaWebhookIntegration([row("foreign", { facebook_pages: [{ id: "page" }], instagram_accounts: [{ id: "ig", parentId: "page" }] })], "page")).toBeNull();
  });
  it("routes to the selected owner even when another workspace discovered it first", () => {
    const owner = row("owner", { selected_facebook_page_id: "page" });
    expect(findMetaWebhookIntegration([row("foreign", { facebook_pages: [{ id: "page" }] }), owner], "page")).toBe(owner);
  });
  it("rejects ambiguous ownership in either row order", () => {
    const rows = [row("one", { selected_facebook_page_id: "page" }), row("two", { facebook_page_id: "page" })];
    expect(findMetaWebhookIntegration(rows, "page")).toBeNull();
    expect(findMetaWebhookIntegration(rows.reverse(), "page")).toBeNull();
  });
  it.each([null, "", "other"])("respects explicit selection %s over legacy metadata", (value) => {
    expect(findMetaWebhookIntegration([row("owner", { selected_facebook_page_id: value, facebook_page_id: "page" })], "page")).toBeNull();
  });
  it("supports legacy selections without a selected key", () => {
    const owner = row("owner", { instagram_business_id: "ig" });
    expect(findMetaWebhookIntegration([owner], "ig")).toBe(owner);
  });
  it("does not infer a Page from the parent of a discovered Instagram account", () => {
    expect(findMetaWebhookIntegration([row("owner", { selected_instagram_business_id: "ig", instagram_accounts: [{id:"ig", parentId:"page"}] })], "page")).toBeNull();
  });
});
