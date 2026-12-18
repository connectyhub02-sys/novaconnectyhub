import { describe, expect, it, vi } from "vitest";
import { extendedEndpoint, extendedTools } from "@/lib/connectyhub-api/meta-extended";
import type { GatewayAuthContext } from "@/lib/connectyhub-api/gateway";

const fixture = vi.hoisted(() => {
  const read = vi.fn(async () => ({ok:true}));
  const context = {
    auth: {client:{}, apiClient:{organization_id:"owner"}},
    input:{oauth:{connected:true,grantedPermissions:["read_insights"],facebookPageId:"1",instagramBusinessId:"2"}}
  };
  return {read, context};
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/connectyhub-api/meta-guard", () => ({
  metaEndpoint: (_req: Request, _opts: object, run: Function) => run(fixture.context, {}),
  runMetaOperation: (_auth: unknown, _id: unknown, _opts: object, run: Function) => run(fixture.context),
}));
vi.mock("@/lib/connectyhub-api/meta-actor", () => ({
  metaApiActor: async () => ({company:{planCode:"starter",status:"active"}}),
  panelCall: (run: Function) => run(),
}));
vi.mock("@/lib/billing/trial", () => ({assertBillableAccess:async()=>{}}));
vi.mock("@/lib/meta/expanded-insights", () => ({expandedInsights:fixture.read}));
vi.mock("@/lib/connectyhub-api/meta-growth-api", () => ({}));
vi.mock("@/lib/meta/expanded-ads", () => ({}));
vi.mock("@/lib/meta/whatsapp-cloud", () => ({}));
vi.mock("@/lib/meta/template-management", () => ({}));
describe("per-network consent for Insights", () => {
  it("denies the other network before reading provider data, in HTTP and MCP", async () => {
    await expect(extendedEndpoint(new Request("https://example.test/api/v1/meta/insights?network=instagram"), "insights"))
      .rejects.toMatchObject({status:409,code:"authorization_missing"});
    const tool = extendedTools.find(t => t.name === "meta_post_insights")!;
    await expect(tool.run({} as GatewayAuthContext,{network:"instagram",ids:"123"}))
      .rejects.toMatchObject({status:409,code:"authorization_missing"});
    expect(fixture.read).not.toHaveBeenCalled();
  });
  it("binds a permitted post comparison to the owner of the key", async () => {
    await extendedEndpoint(new Request("https://example.test/api/v1/meta/insights/posts?network=facebook&ids=123_456&companyId=other"), "post_insights");
    expect(fixture.read).toHaveBeenCalledWith({}, "owner", expect.objectContaining({network:"facebook",ids:"123_456"}),true);
  });
});
