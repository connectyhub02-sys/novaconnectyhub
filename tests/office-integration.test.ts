import {it,expect,vi,beforeEach} from "vitest";
import {createHash,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {availableSkills,teamMembers,recommendSkill} from "@/lib/client-os/coordination";
import {maxAllows,parseMaxOperation} from "@/lib/max-internal";
import {officeScope,changeWork} from "@/lib/client-os/work";
import {POST} from "@/app/api/dashboard/office/work/route";

const db=vi.hoisted(()=>({customer:vi.fn(),admin:vi.fn(),billing:vi.fn(),client:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/profile",()=>({getCurrentWorkspace:db.customer}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:db.client}));
vi.mock("@/lib/meta/company-access",()=>({getMetaWorkspace:db.admin}));
vi.mock("@/lib/billing/trial",()=>({getOrganizationBillingAccess:db.billing}));
const scope={org:"client",shell:"client" as const,actor:"owner",plan:"scale",canManage:true};
const request=(shell:string,companyId:string)=>new Request("https://example.test/api/dashboard/office/work?shell="+shell+"&companyId="+companyId);
beforeEach(()=>{
  vi.clearAllMocks();
  db.customer.mockResolvedValue({organization:{id:"client",role:"owner",planCode:"scale"},user:{id:"owner"}});
  db.admin.mockResolvedValue({organization:{id:"own",role:"owner",planCode:"internal"},user:{id:"operator"},profile:{isPlatformAdmin:true}});
  db.billing.mockResolvedValue({planCode:"scale",state:"paid_active"});
});

it("binds a desk to the active identity, including the internal company",async()=>{
  expect(await officeScope(request("admin","client"))).toBeNull();
  expect(await officeScope(request("client","own"))).toBeNull();
  expect(await officeScope(request("client","client"))).toEqual(scope);
  db.billing.mockResolvedValue({planCode:"internal",state:"paid_active"});
  expect((await officeScope(request("admin","own")))?.org).toBe("own");
  db.admin.mockResolvedValue({organization:{id:"own",planCode:"internal"},profile:{isPlatformAdmin:false}});
  expect(await officeScope(request("admin","own"))).toBeNull();
  db.billing.mockResolvedValue({state:"paid_expired"});
  expect(await officeScope(request("client","client"))).toBeNull();
});
it("blocks cross-site writes and denies roles and skills before persistence",async()=>{
  const req=new Request(request("client","client"),{method:"POST",headers:{"Content-Type":"application/json","Sec-Fetch-Site":"cross-site"}});
  expect((await POST(req)).status).toBe(403);
  const task={action:"prepare",skill:"design",id:randomUUID(),brief:"Bolo de chocolate"};
  expect(await changeWork({...scope,canManage:false},task)).toBeNull();
  expect(db.client).not.toHaveBeenCalled();
  expect(await changeWork({...scope,plan:"starter"},task)).toBeNull();
  expect(availableSkills("internal","admin").find(s=>s.id==="flows")?.href).toBe("/admin/operacao/automacoes");
  expect(await changeWork({...scope,shell:"admin",plan:"internal"},{...task,skill:"coordination"})).toBeNull();
});
it("separates the two native permissions, rejects arbitrary customer requests and requires an idempotency key",()=>{
  const parse=(data:object)=>{
    const body=JSON.stringify(data);
    return parseMaxOperation(body,createHash("sha256").update(body).digest("base64url"));
  };
  const access={operations_enabled:true,allowed_actions:["office"]};
  expect(maxAllows(access,"office")).toBe(true);
  expect(maxAllows(access,"office_prepare")).toBe(false);
  expect(parse({action:"office",organizationId:randomUUID()})).toBeNull();
  const task={action:"office_prepare",query:"design",prompt:"Fundo para lançamento"};
  expect(parse(task)).toBeNull();
  expect(parse({...task,receiptId:randomUUID()})).toBeTruthy();
});
it("only suggests a configured tool and does not animate every role as busy",()=>{
  expect(recommendSkill("preciso de um carrossel","scale","admin")?.href).toBe("/admin/criativos");
  expect(recommendSkill("anúncio","starter","client")).toBeUndefined();
  expect(availableSkills("internal","admin").every(s=>s.href?.startsWith("/admin/"))).toBe(true);
  expect(teamMembers("pro",[],false).some(m=>m.working)).toBe(false);
  expect(teamMembers("scale",[],true).filter(m=>m.working).map(m=>m.id)).toEqual(["design"]);
});
it("assigns unique, stable floors and keeps all three tables inaccessible to browser roles",async()=>{
  const pg=new PGlite();
  try{
    await pg.exec("create role anon; create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create table public.ai_api_keys(id uuid primary key);create table public.organizations(id uuid primary key default gen_random_uuid(),created_at timestamptz default now(),plan_code text);insert into organizations(plan_code) values('internal'),('starter'),('scale')");
    await pg.exec(readFileSync("supabase/migrations/0316_office_work.sql","utf8"));
    await pg.exec("insert into organizations(plan_code) values('pro');update organizations set plan_code='pro' where plan_code='starter'");
    expect((await pg.query("select floor::int as n from office_floors order by floor")).rows).toEqual([{n:31},{n:32},{n:33}]);
    await pg.exec("insert into auth.users values(gen_random_uuid()); insert into office_skill_pauses(skill,version) values('design','1.1')");
    const task="insert into office_work(id,organization_id,actor_id,origin,skill,version,brief) select gen_random_uuid(),organization_id,id,'client','design','1.1','Teste' from office_floors,auth.users limit 1";
    await expect(pg.exec(task)).rejects.toThrow(/skill paused/);
    await pg.exec("delete from office_skill_pauses");
    await pg.exec(task);
    await pg.exec("set role authenticated");
    for(const table of ["office_work","office_image_keys","office_floors","office_skill_pauses"]){
      await expect(pg.query("select * from "+table)).rejects.toThrow(/permission denied/);
    }
  }finally{await pg.close()}
},30000);
