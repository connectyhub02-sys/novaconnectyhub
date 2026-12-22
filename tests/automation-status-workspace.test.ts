import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { commerceDatabase } from "./helpers/commerce-database";
import { GET, POST } from "../src/app/api/dashboard/whatsapp/channels/route";

vi.mock("@/lib/admin/operation-workspace",()=>({
  getOperationWorkspace:async()=>({organization:{id:"hq"},user:{id:"admin"}}),
}));
vi.mock("@/lib/supabase/profile",()=>({getCurrentWorkspace:async()=>({organization:{id:"personal"}})}));
vi.mock("@/lib/client-os/agents",()=>({
  getClientAgentsWorkspace:async({organizationId}:{organizationId:string})=>({
    companies:[{id:organizationId}],
    agents:[{id:"internal",companyId:organizationId,whatsappStatus:"connected"},{id:"draft",whatsappStatus:"draft"}],
  }),
}));
vi.mock("@/lib/client-os/current-company",()=>({currentOrganizationToClientCompany:(org:unknown)=>org}));
vi.mock("@/lib/billing/trial",()=>({assertBillableAccess:async()=>true}));
vi.mock("@/lib/billing/gemini-metering",()=>({}));
vi.mock("@/lib/inngest/client",()=>({}));
vi.mock("@/lib/whatsapp/channel-operations",()=>({}));
vi.mock("@/lib/whatsapp/traffic-routine",()=>({}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:()=>db.client}));
const db=commerceDatabase({whatsapp_traffic_routines:[
  {organization_id:"hq",agent_id:"internal",room_enabled:true,lead_status_view:true},
  {organization_id:"personal",agent_id:"internal",lead_status_view:false},
]});
it("resolves Status in the operation workspace, leaving other channel actions scoped as before",async()=>{
  const url="http://localhost/?companyId=hq";
  expect((await GET(new NextRequest(url))).status).toBe(422);
  const data=await (await GET(new NextRequest(url+"&statusInteraction=1"))).json();
  expect(data.numbers).toMatchObject([{agentId:"internal",leadStatusView:true}]);
  const save=(agentId:string,companyId="hq")=>POST(new NextRequest(url,{method:"POST",
    body:JSON.stringify({companyId,agentId,action:"save_lead_status",routine:{roomEnabled:false,leadStatusReact:true}})}));
  expect((await save("draft")).status).toBe(422);
  expect((await save("foreign")).status).toBe(422);
  expect((await save("internal","personal")).status).toBe(422);
  expect((await save("internal")).status).toBe(200);
  expect(db.tables.whatsapp_traffic_routines[0]).toMatchObject({lead_status_view:true,lead_status_react:true,room_enabled:true});
  expect(db.tables.whatsapp_traffic_routines[1]).not.toHaveProperty("lead_status_react");
});
