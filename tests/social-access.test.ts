import { expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { socialNavigation } from "../src/lib/social/policy";
import { isMetaReviewPath } from "../src/lib/auth/meta-review-access";
function setup(admin = false, role = "owner", review = false, linkedinReview: {active:boolean;organizationId:string}|null = null, pilot=false) {
  const current = { user: { id: "user" }, profile: { isPlatformAdmin: admin }, organization: { id: "customer" } };
  const billing = vi.fn();
  const mod = serverModuleHarness<typeof import("../src/lib/social/access")>("src/lib/social/access.ts", {
    "@/lib/supabase/profile": { getCurrentWorkspace: async () => current },
    "@/lib/meta/company-access": { getMetaWorkspace: async () => admin ? { ...current, organization: { id: "internal" } } : current, requireMetaCompanyAccess: async ({ companyId }: { companyId: string }) => ({ id: companyId, role }) },
    "@/lib/client-os/dashboard-route-scope": { resolveDashboardCompanyId: ({ workspace, requestedCompanyId }: { workspace: typeof current; requestedCompanyId?: string }) => {
      if (requestedCompanyId && workspace.organization.id !== requestedCompanyId) throw Error("Empresa fora do workspace"); return workspace.organization.id;
    } },
    "@/lib/supabase/service": { createServiceClient: () => ({}) },
    "@/lib/auth/meta-review-access": { metaReviewPilot: () => pilot, readMetaReviewAccess: () => review ? {active:true,organizationId:"customer"} : null },
    "@/lib/auth/linkedin-review-access": { readLinkedinReviewAccess: () => linkedinReview },
    "@/lib/billing/publishing-service-access": { assertPublishingWrite: billing },
  });
  return { mod, billing };
}
it('limits LinkedIn reviewers to their exact company and provider while preserving billing checks',async()=>{
 const {mod,billing}=setup(false,'admin',false,{active:true,organizationId:'customer'});
 expect((await mod.socialAccess('client','customer',true,'linkedin')).canManage).toBe(true);
 expect(billing).toHaveBeenCalledOnce();
 await expect(mod.socialAccess('client','customer',false,'facebook')).rejects.toThrow(/LinkedIn/);
 await expect(setup(false,'admin',false,{active:false,organizationId:'customer'}).mod.socialAccess('client')).rejects.toThrow(/LinkedIn/);
 await expect(setup(false,'admin',false,{active:true,organizationId:'other'}).mod.socialAccess('client')).rejects.toThrow(/restrita/);
});
it("keeps platform-owned connections separate from assisted customer access", async () => {
  const { mod } = setup(true);
  expect((await mod.socialAccess("admin")).organizationId).toBe("internal");
  expect((await mod.socialAccess("client")).organizationId).toBe("customer");
  await expect(mod.socialAccess("client", "internal", true)).rejects.toThrow(/workspace/);
  await expect(mod.socialAccess("admin", "customer", true)).rejects.toThrow(/workspace/);
});
it("denies admin shell to a customer", async () => { await expect(setup().mod.socialAccess("admin")).rejects.toThrow(/administrativo/); });
it("rejects X reads and writes from the client shell even for a platform administrator", async () => {
  for (const admin of [false,true]) for (const write of [false,true]) {
    await expect(setup(admin).mod.socialAccess("client",undefined,write,"x")).rejects.toThrow(/exclusivo/);
  }
  expect((await setup(true).mod.socialAccess("admin",undefined,true,"x")).organizationId).toBe("internal");
});
it("allows reading but not mutating connections to a non-manager", async () => {
  const { mod } = setup(false, "member"); expect((await mod.socialAccess("client")).canManage).toBe(false);
  await expect(mod.socialAccess("client", "customer", true)).rejects.toThrow(/gestores/);
});
it("requires billable access for mutations and rejects Meta-only review accounts", async () => {
  const { mod, billing } = setup(); await mod.socialAccess("client", "customer", true); expect(billing).toHaveBeenCalledTimes(1);
  await expect(setup(false, "owner", true).mod.socialAccess("client")).rejects.toThrow(/exclusiva/);
});
it("exposes matching social navigation without widening the Meta review grant", () => {
  expect(socialNavigation("client").map(i => i.label)).toEqual(socialNavigation("admin").map(i => i.label));
  expect(socialNavigation("client").some(i => i.key === "whatsapp")).toBe(true);
  expect(isMetaReviewPath("/dashboard/redes-sociais/publicacoes")).toBe(true);
  expect(isMetaReviewPath("/dashboard/redes-sociais/contas")).toBe(true);
  expect(isMetaReviewPath("/dashboard/redes-sociais/whatsapp")).toBe(false);
  expect(isMetaReviewPath("/api/dashboard/social/youtube")).toBe(false);
});

it("permits only active reviewer reads for owned Meta assets",async()=>{
 const {mod}=setup(false,"owner",true);
 expect((await mod.socialAccess("client","customer",false,"facebook")).canManage).toBe(false);
 expect((await mod.socialAccess("client","customer",false,"instagram")).organizationId).toBe("customer");
 for(const network of ["youtube","tiktok",undefined]) await expect(mod.socialAccess("client","customer",false,network)).rejects.toThrow(/exclusiva/);
 await expect(mod.socialAccess("client","customer",true,"facebook")).rejects.toThrow(/exclusiva/);
 await expect(mod.socialAccess("client","other",false,"facebook")).rejects.toThrow(/workspace/);
});

it('permits the dedicated Meta test company to use only Threads and the guarded video endpoints',async()=>{
  const {mod,billing}=setup(false,'owner',true,null,true);
  expect((await mod.socialAccess('client','customer',true,'threads')).canManage).toBe(true);
  expect((await mod.socialAccess('client','customer',true,undefined,true)).canManage).toBe(true);
  expect(billing).toHaveBeenCalledTimes(2);
  for(const n of ['x','facebook','instagram','youtube','linkedin','tiktok',undefined])
    await expect(mod.socialAccess('client','customer',true,n)).rejects.toThrow();
  await expect(mod.socialAccess('client','other',true,'threads')).rejects.toThrow();
  await expect(setup(false,'owner',true).mod.socialAccess('client','customer',true,'threads')).rejects.toThrow();
  expect((await setup(false,'owner',false,{active:true,organizationId:'customer'}).mod.socialAccess('client','customer',true,undefined,true)).canManage).toBe(true);
});
