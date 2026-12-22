import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { commerceDatabase } from "./helpers/commerce-database";
import { GET } from "../src/app/api/dashboard/automations/monitor/route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/operation-workspace", () => ({
  getOperationWorkspace: async () => ({organization:{id:"hq"}, user:{id:"admin"}}),
}));
vi.mock("@/lib/supabase/service", () => ({createServiceClient: () => db.client}));
vi.mock("@/lib/automations/dispatch", () => ({loadAutomationPolicy: async () => ({timezone:"America/Sao_Paulo"})}));

const sent_at = new Date(Date.now()-10000).toISOString();
const row = { organization_id:"hq", status:"sent", lead_id:"lead", journey:"recommendation",
  leads:{display_name:'=SUM("1")'}, event_data:{browseProductId:"private"}, sent_at,
  updated_at:"2026-12-20T03:00:00.000Z" };
const db = commerceDatabase({
  automation_dispatches:[
    ...Array.from({length:501},(_,i)=>({...row,id:String(i).padStart(3,"0")})),
    {...row,id:"other",organization_id:"other"},
    {...row,id:"outside",status:"failed",updated_at:"2026-12-21T03:00:00.000Z"},
  ],
});
const get = (args:string) => GET(new NextRequest("http://localhost/?"+args));
describe("relationship monitor",()=>{
  it("keeps reports inside the current company and validates dates", async()=>{
    expect((await get("companyId=other&mode=live")).status).toBe(403);
    expect((await get("mode=csv&from=2026-02-30&to=2026-03-01")).status).toBe(400);
    expect((await get("mode=results&days=365")).status).toBe(400);
  });
  it("limits live activity and strips event details", async()=>{
    const {items}=await (await get("mode=live")).json();
    expect(items).toHaveLength(100);
    expect(items[0].journey).toBe("browse");
    expect(items[0]).not.toHaveProperty("event_data");
    expect(items.at(-1).id).toBe("outside");
  });
  it("exports all pages for the local day and quotes spreadsheet cells safely",async()=>{
    const csv=await (await get("mode=csv&from=2026-12-20&to=2026-12-20")).text();
    expect(csv.split("\r\n")).toHaveLength(502);
    expect(csv).toContain("'=SUM(");
    expect(csv).not.toMatch(/other|private|outside/);
  });
  it("aggregates multiple pages into a single result per journey",async()=>{
    const data=await (await get("mode=results&days=7")).json();
    expect(data.rows).toMatchObject([{kind:"browse",sent:501}]);
  });
});
