import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { operationHref, operationRedirect, operationRoutes } from "@/lib/ui/operation-routes";
import { clientSectionLabel, groupPanelNavigation, operationNavigation, panelContextLinks, sidebarNavigation } from "@/lib/ui/panel-navigation";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as social from "@/lib/social/policy";
import * as meta from "@/lib/meta/workspace-navigation";

type Menu = {label:string;items:{label:string;href:string;icon:unknown}[]}[];
const source = readFileSync("src/components/connectyhub-os/connecty-shell.tsx","utf8");
const extract = (key:string) => source.slice(source.indexOf("const "+key+": NavSection[]"), source.indexOf("];",source.indexOf("const "+key+": NavSection[]"))+2);
const whole = extract("adminSections")+"\n"+extract("clientSections");
const menus = () => {
  const icons = [...new Set(whole.match(/\b[A-Z][a-zA-Z0-9]+\b/g))];
  return serverModuleHarness<{clientSections:Menu;adminSections:Menu}>("src/components/connectyhub-os/connecty-shell.tsx",{
    "react":{createContext:()=>({})},
    "lucide-react":Object.fromEntries(icons.map(k=>[k,k])),
    "@/lib/meta/workspace-navigation":meta,
    "@/lib/social/policy":social,
  },["clientSections","adminSections"]);
};

describe("Operação própria",()=>{
  it("mirrors labels, icons and order of the real client menu before management",()=>{
    const {clientSections,adminSections}=menus();
    const client = sidebarNavigation(groupPanelNavigation(clientSections,"client"),"client");
    const office = operationNavigation(clientSections,adminSections);
    const admin = sidebarNavigation(office,"admin");
    // Purchases, contracted projects, affiliation and the ConnectyHub store belong to clients only.
    const clientOnly = ["/dashboard/empresa", "/dashboard/meus-produtos", "/dashboard/infraestrutura", "/dashboard/produtos", "/dashboard/produtos-connectyhub"];
    const clientPaths = client.flatMap(g=>g.items.map(i=>i.href));
    const searchable = office.flatMap(g=>g.items.map(i=>i.href));
    expect(clientPaths).toEqual(expect.arrayContaining(clientOnly));
    for (const path of clientOnly) {
      if (operationRoutes[path]) expect(searchable).not.toContain(operationRoutes[path]);
      expect(searchable).not.toContain(path);
    }
    expect(searchable.filter(h=>h==="/admin/infrastructure")).toHaveLength(1);
    // TikTok Ads is a head office pilot: until clients get it, it is the only tool without a mirror.
    const pilot="/admin/trafego/tiktok-ads"; expect(admin.slice(0,client.length).flatMap(g=>g.items).filter(i=>i.href===pilot)).toHaveLength(1);
    expect(admin.slice(0,client.length).map(g=>({...g,items:g.items.filter(i=>i.href!==pilot)}))).toEqual(client.map(group=>({
      label:clientSectionLabel(group.label), items:group.items.filter(item=>!clientOnly.includes(item.href)).map(item=>({...item,label:item.href==="/dashboard/loja"?"Site e páginas":item.label,href:operationHref(item.href)})),
    })));
    expect(admin[client.length].label).toBe("Administração da plataforma");
    expect(admin[client.length].items.map(i=>i.href)).toEqual(["/admin/clientes","/admin/clientes/whatsapp","/admin/clientes/integracoes"]);
    for (const path of ["/admin/inteligencia","/admin/conteudo"]) { expect(admin.flatMap(s=>s.items.map(i=>i.href))).not.toContain(path); expect(searchable).toContain(path); }
    const routes=admin.flatMap(s=>s.items.map(i=>i.href));
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.every(r=>r.startsWith("/admin"))).toBe(true);
    expect(routes.indexOf("/admin/operacao/voz")).toBeLessThan(routes.indexOf("/admin/voz"));
    expect(routes).toEqual(expect.arrayContaining(["/admin/operacao/links","/admin/operacao/automacoes","/admin/operacao/consultas","/admin/operacao/voz","/admin/operacao/agenda","/admin/clientes","/admin/planos","/admin/api-consultas"]));
    expect(routes).not.toContain("/admin/automacoes");
    expect(routes.filter(path => path === "/admin/operacao/automacoes")).toHaveLength(1);
    expect(routes).not.toContain("/admin/meta");
    // The official WhatsApp opens from Atendimento, like the client's; Contas conectadas keeps its card link.
    expect(searchable).toContain("/admin/meta");
    expect(panelContextLinks("/admin/whatsapp/atendimento","admin")?.items.map(i=>i.href)).toContain("/admin/meta");
    expect(panelContextLinks("/admin/conexoes","admin")).toBeNull();
  });
  it("routes shared actions to real protected pages and rejects unknown redirects",()=>{
    for (const [path,target] of Object.entries(operationRoutes)) {
      if(!target.startsWith("/admin/operacao/")) continue;
      if(path==="/dashboard"){expect(operationRedirect(path)).toBe("/admin");continue;}
      expect(operationRedirect(path)).toBe(target);
      const file = "src/app"+target+"/page.tsx";
      expect(existsSync(file),file).toBe(true);
      expect(readFileSync(file,"utf8")).toContain("profile.isPlatformAdmin");
    }
    expect(operationRedirect("/dashboard/empresa")).toBe("/admin/whatsapp/agentes");
    expect(operationRedirect("/dashboard/../../elsewhere")).toBe("/admin");
    expect(operationRedirect("/dashboard/loja-editor")).toBe("/admin/operacao/loja-editor");
  });
});

function scope(admin:boolean, missing=false){
  const row = {id:"hq",name:"ConnectyHub",slug:"connectyhub-platform-whatsapp",plan_code:"internal",status:"active"};
  const db={from:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),
    single:async()=>({data:missing?null:row,error:null})};
  const clientCompany={id:"other",planCode:"scale"};
  const auth={user:{id:"u"},profile:{isPlatformAdmin:admin},organization:clientCompany,accountOrganization:clientCompany};
  const api=serverModuleHarness<typeof import("@/lib/admin/operation-workspace")>("src/lib/admin/operation-workspace.ts",{
    react:{cache:(fn:unknown)=>fn},
    "@/lib/supabase/profile":{getCurrentWorkspace:async()=>auth},
    "@/lib/admin/operation-units":{selectedOperationUnit:async()=>{
      const r=(await db.from("organizations").select().eq("slug",row.slug).single()).data;
      if(!r)throw new Error("Operação interna da ConnectyHub indisponível.");
      return {...r,created_at:null,metadata:null,head:true};
    }},
    "@/lib/client-os/companies":{requireClientCompanyAccess:async()=>clientCompany,listClientCompanies:async()=>[clientCompany]},
  });
  return {api,auth,db};
}

it("pins both workspace and wallet to the active office, never the first membership",async()=>{
  const {api}=scope(true);
  const w=await api.getOperationWorkspace({account:true});
  expect(w?.organization?.id).toBe("hq");
  expect(w?.accountOrganization?.id).toBe("hq");
  expect((await api.listOperationCompanies("u")).map(c=>c.id)).toEqual(["hq"]);
  await expect(api.requireOperationCompanyAccess({userId:"u",companyId:"other"})).rejects.toThrow();
  await expect(api.requireHeadOffice("forged","hq")).rejects.toThrow();
  await expect(scope(true,true).api.getOperationWorkspace()).rejects.toThrow();
});
it("does not change client accounts or expose the platform registry",async()=>{
  const {api,auth,db}=scope(false);
  expect(await api.getOperationWorkspace()).toEqual(auth);
  await expect(api.requireHeadOffice("u","other")).rejects.toThrow();
  expect(db.from).not.toHaveBeenCalled();
});

it("uses only the internal organization for voice contracts and consultation limits", async () => {
  const {api} = scope(true);
  const rpc = vi.fn().mockResolvedValue({error:null});
  const service = {from:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),
    single:async()=>({data:{status:"active"}}),rpc};
  const imports = {
    "@/lib/admin/operation-workspace":api,
    "@/lib/supabase/service":{createServiceClient:()=>service},
    "@/lib/auth/meta-review-access":{readMetaReviewAccess:()=>null},
    "@/lib/account/signup-completion":{assertAccountComplete:async()=>{}},
    "@/lib/billing/contract-access":{assertContractAccess:async (org:string)=>({billing_organization_id:org,plan_code:"internal"})},
  };
  const voice=serverModuleHarness<typeof import("@/lib/voice-api/auth")>("src/lib/voice-api/auth.ts",imports);
  expect(await voice.voiceWorkspace()).toMatchObject({org:"hq",billingOrg:"hq"});
  const search=serverModuleHarness<typeof import("@/lib/intelligence/access")>("src/lib/intelligence/access.ts",imports);
  expect((await search.panelAccess()).organizationId).toBe("hq");
  expect(rpc).toHaveBeenCalledWith("take_intelligence_rate",expect.objectContaining({p_key:"hq"}));
});

it("opens every site tab from the admin menu, AI presence included", async () => {
  const { readFileSync } = await import("node:fs");
  const shell = readFileSync("src/components/connectyhub-os/connecty-shell.tsx", "utf8");
  for (const item of panelContextLinks("/admin/presenca-ias", "admin")!.items) expect(shell).toContain(`href: "${item.href}"`);
});
