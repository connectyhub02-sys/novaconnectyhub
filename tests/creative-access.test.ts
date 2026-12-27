import { beforeEach, expect, it, vi } from "vitest";
import * as React from "react";
import CreativePage from "@/app/dashboard/criativos/page";
import SkillsPage from "@/app/admin/skills/page";
import AdminCreativePage from "@/app/admin/criativos/page";
import { CreativeWorkbench } from "@/components/connectyhub-os/creative-workbench";

const auth = vi.hoisted(()=>({ workspace: vi.fn(), billing: vi.fn(), admin: vi.fn(), internal:vi.fn() }));
vi.mock("@/lib/meta/company-access",()=>({getMetaWorkspace:auth.internal}));
vi.mock("@/lib/supabase/profile",()=>({getCurrentWorkspace:auth.workspace}));
vi.mock("@/lib/billing/trial",()=>({getOrganizationBillingAccess:auth.billing}));
vi.mock("@/lib/supabase/admin-auth",()=>({requirePlatformAdmin:auth.admin}));
beforeEach(()=>{
  vi.clearAllMocks();
  vi.stubGlobal("React",React);
  auth.workspace.mockResolvedValue({organization:{id:"selected",name:"Loja"}});
  auth.billing.mockReset();
});
it("restricts all administrative routes before rendering",async()=>{
  auth.admin.mockResolvedValue(new Response(null,{status:403}));
  await expect(SkillsPage()).rejects.toThrow();
  await expect(AdminCreativePage()).rejects.toThrow();
  expect(auth.internal).not.toHaveBeenCalled();
});
it("does not fall back to a customer for the internal studio",async()=>{
  auth.admin.mockResolvedValue({});
  auth.internal.mockResolvedValue({profile:{isPlatformAdmin:true},organization:{id:"selected",planCode:"scale"}});
  await expect(AdminCreativePage()).rejects.toThrow();
  auth.internal.mockResolvedValue({profile:{isPlatformAdmin:true},organization:{id:"own",planCode:"internal"}});
  expect(studio(await AdminCreativePage())?.props).toMatchObject({shell:"admin",companyId:"own"});
  expect(auth.workspace).not.toHaveBeenCalled();
});
// The studio sits in the first tab of the page.
const studio=(page:React.ReactElement)=>(page.props as {children?:React.ReactElement<Record<string,unknown>>}).children;
it("derives the studio company from the authenticated workspace",async()=>{
  auth.billing.mockResolvedValue({planCode:"scale",state:"paid_active"});
  const page=await CreativePage();
  expect(auth.billing).toHaveBeenCalledWith({organizationId:"selected"});
  expect(studio(page)?.type).toBe(CreativeWorkbench);
  expect(studio(page)?.props.companyId).toBe("selected");
});
it("includes manual templates with active paid plans and honors explicit restrictions",async()=>{
  for (const planCode of ["starter","pro","scale"]){
    auth.billing.mockResolvedValue({planCode,state:"paid_no_credits"});
    expect(studio(await CreativePage())?.type).toBe(CreativeWorkbench);
    auth.billing.mockResolvedValue({planCode,state:"paid_active",featureOverrides:{creative_studio:false}});
    expect(studio(await CreativePage())?.type).not.toBe(CreativeWorkbench);
  }
  for (const [planCode,state] of [["starter","paid_expired"],["scale","paid_expired"]]){
    auth.billing.mockResolvedValue({planCode,state});
    expect(studio(await CreativePage())?.type).not.toBe(CreativeWorkbench);
  }
});
