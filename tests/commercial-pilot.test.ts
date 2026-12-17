import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { estimateRecharge, compareUsage, pilotLimits, publishingBenefit, type PilotUsage } from "../src/lib/billing/commercial-pilot";
import { resolvePlanFeatureEntitlement } from "../src/lib/billing/plan-entitlements";
import { buildPublicPricingPlan } from "../src/lib/billing/public-pricing";
import type { BillingPlan } from "../src/lib/billing/plans";

const plans = ["trial","starter","pro","scale"].map((planCode,i)=>({
  planCode, status:"active", name:planCode, agentLimit:[1,1,4,8][i], userLimit:[1,2,5,15][i],
  whatsappInstanceLimit:[1,1,4,8][i], monthlyPriceBrl:[0,97,247,497][i], trialDays:i===0?7:0,
  includedCredits:[1000,3000,10000,25000][i], moduleCodes:["api_whatsapp"], storageLimitBytes:0,
} as BillingPlan));

it("compara combinações dos pacotes sem alterar saldos",()=>{
  const offers=[{credits:5000,amount:47},{credits:12000,amount:97},{credits:30000,amount:197}];
  expect(estimateRecharge(12000,offers)).toBe(97);
  expect(estimateRecharge(15000,offers)).toBe(141);
  expect(estimateRecharge(12000.1,offers)).toBe(141);
  expect(estimateRecharge(1,[])).toBeNull();
  expect(estimateRecharge(-5,[])).toBe(0);
});
it.each(plans)("inclui publicação sem vender chave de API no $name", plan=>{
  const pricing = buildPublicPricingPlan(plan);
  expect(pricing.priceValue).toBe(plan.monthlyPriceBrl);
  expect(pricing.included).toContain(publishingBenefit);
  expect([...pricing.included,...pricing.locked].join(" ")).not.toMatch(/API WhatsApp|todos os recursos|recarga mínima|usuários da equipe/i);
  expect(resolvePlanFeatureEntitlement("social_publishing", {planCode:plan.planCode}).allowed).toBe(true);
  expect(resolvePlanFeatureEntitlement("social_publishing", {planCode:plan.planCode,billingState:"paid_expired"}).allowed).toBe(false);
});
it("sugere por capacidade apenas se ultrapassar o limite",()=>{
  const usage={code:"starter",posts:24,companies:1,users:2,agents:1,whatsapp:1,profiles:1} as PilotUsage;
  expect(compareUsage(usage,plans)?.alerts.map(a=>a.key)).toContain("posts");
  expect(compareUsage({...usage,posts:30},plans)?.suggested).toBeNull();
  expect(compareUsage({...usage,posts:31},plans)?.suggested).toBe("pro");
  expect(compareUsage({...usage,profiles:11},plans)?.suggested).toBe("scale");
  expect(compareUsage({...usage,companies:6},plans)?.suggested).toBe("Sob medida");
  expect(pilotLimits.trial.posts).toBe(3);
});
it("simula por pagador, sem duplicar redes, perfis, usuários ou reenvios",async()=>{
  const db=new PGlite();
  try {
    await db.exec(`
      create role service_role;create role anon;create role authenticated;
      create table organizations(id int,name text,plan_code text,created_at timestamptz,billing_organization_id int,status text);
      create function accepted_custom_contract_terms(int) returns jsonb language sql as 'select case when $1=4 then jsonb_build_object() end';
      create function resolve_organization_contract_access(int) returns jsonb language sql as 'select jsonb_build_object(''allowed'',true)';
      create table billing_cycles(organization_id int,plan_id int,cycle_start timestamptz,cycle_end timestamptz);
      create table billing_plans(id int,plan_code text);
      create table organization_members(organization_id int,user_id int);
      create table whatsapp_instances(organization_id int,status text);
      create table agent_registry(organization_id int,scope text,status text,metadata jsonb);
      create table social_connections(organization_id int,provider text,status text,selected_account_id text,accounts jsonb);
      create table organization_integrations(organization_id int,provider_id text,status text,metadata jsonb);
      create table social_posts(id int,organization_id int,scheduled_for timestamptz,approved_at timestamptz,created_at timestamptz);
      create table social_deliveries(post_id int,organization_id int,target text,status text);
      create table content_pipeline_items(organization_id int,id int,scheduled_for timestamptz,published_at timestamptz,created_at timestamptz,status text,scope text,content_type text,metadata jsonb);
      insert into organizations values(1,'A','pro',now(),null,'active'),(2,'B','pro',now(),1,'active'),(3,'C','internal',now(),null,'active'),(4,'D','scale',now(),null,'active');
      insert into organization_members values (1,1),(2,1),(2,2);
      insert into whatsapp_instances values (1,'connected'),(2,'archived');
      insert into agent_registry values(2,'organization','active','{"client_created":true}');
      insert into social_connections values(1,'youtube','connected','a','[{"id":"a"}]'),(2,'youtube','connected','a','[{"id":"a"}]');
      insert into organization_integrations values(1,'meta-ads','connected','{"facebook_page_id":"f","instagram_business_id":"i"}');
      insert into social_posts select n,2,case when n=6 then now()+interval '2 months' end,now(),now() from generate_series(1,6) n;
      insert into social_deliveries values (1,2,'youtube','published'),(1,2,'facebook','published'),(1,2,'instagram','failed'),
        (2,2,'youtube','failed'),(3,2,'youtube','cancelled'),(4,2,'youtube','queued'),(5,2,'whatsapp_groups','published'),(6,2,'facebook','queued');
      insert into content_pipeline_items values(1,8,null,now(),now(),'published','organization','meta_organic_post','{"meta_organic":true,"deliveries":[{"phase":"published"},{"phase":"published"}]}');
    `);
    await db.exec(readFileSync("supabase/migrations/0314_plan_pilot.sql","utf8"));
    const rows=async()=>(await db.query<{result:PilotUsage[]}>("select measure_plan_pilot() result")).rows[0].result;
    expect(await rows()).toEqual([{name:"A",code:"pro",companies:2,users:2,agents:1,whatsapp:1,profiles:3,posts:3,published:2,reserved:1,deliveries:4}]);
    await db.exec("update social_deliveries set status='failed' where post_id=4");
    expect((await rows())[0].posts).toBe(2);
    await db.exec("update social_deliveries set status='published' where post_id=4");
    expect((await rows())[0]).toMatchObject({posts:3,published:3,reserved:0});
    await db.exec("set role authenticated");
    await expect(rows()).rejects.toThrow(/permission denied/);
  } finally { await db.close(); }
},60000);
