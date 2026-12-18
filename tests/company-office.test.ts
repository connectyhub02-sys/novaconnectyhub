import { expect, it, vi } from "vitest";
import { departments, officeRoster } from "../src/lib/client-os/office";
import { teamMembers, whatsappAttendant } from "../src/lib/client-os/coordination";
import { panelNavigation } from "../src/lib/ui/panel-navigation";
vi.mock("server-only", () => ({}));
const stub = vi.hoisted(() => ({ workspace: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: stub.workspace }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: stub.db }));
import { GET } from "../src/app/api/dashboard/office/route";
const now = Date.now();
const agent = { id: "a", organization_id: "one", name: "Luna", persona_name: null, avatar_url: null, status: "online",
  scope: "organization", metadata: { agent_kind: "whatsapp", client_created: true } };
const link = { organization_id: "one", status: "connected", metadata: { agent_id: "a" } };
const run = { organization_id: "one", agent_id: "a", run_status: "running", started_at: new Date(now).toISOString(), finished_at: null };

it("keeps roles separate from real people and preserves distinct agents with identical names", () => {
  expect(officeRoster("one", [], [link], [run], now)).toEqual([]);
  for (const d of departments) for (const [,path] of d.roles) expect(panelNavigation[path]).toBeTruthy();
  const result = officeRoster("one", [agent, agent, {...agent, id:"b"}, {...agent, id:"c", scope:"global"},
    {...agent, id:"d", metadata:null}, {...agent, id:"e", organization_id:"two"}],
    [link, {...link, status:"archived"}, {...link, organization_id:"two", metadata:{agent_id:"b"}}], [run], now);
  expect(result.map(a => [a.id,a.name,a.channel,a.running])).toEqual([["a","Luna","connected",true],["b","Luna","unlinked",false]]);
  expect(JSON.stringify(result)).not.toContain("metadata");
});
it("preserves the chosen human avatar even when disconnected and leaves specialists as robots", () => {
  const rows = ["female", "male", undefined, "robot"].map((office_avatar,i) => ({
    ...agent, id: String(i), metadata: { ...agent.metadata, office_avatar },
  }));
  const people = officeRoster("one", rows, [], [], now).map(whatsappAttendant);
  expect(people.map(p => p.officeAvatar)).toEqual(["female", "male", "neutral", "neutral"]);
  for (const plan of ["starter", "pro", "scale"]) {
    const team = teamMembers(plan, people, false);
    expect(team.filter(m => m.human)).toEqual(people);
    expect(team.filter(m => m.sector === "support")).toEqual(people);
    expect(team.some(m => !m.human)).toBe(true);
  }
});

it("does not infer activity from an open channel or an expired run", () => {
  expect(officeRoster("one",[agent],[link],[run],now+300001)[0].running).toBe(false);
  expect(officeRoster("one",[agent],[link],[{...run,organization_id:"two"}],now)[0].running).toBe(false);
  expect(officeRoster("one",[agent],null,null,now)[0]).toMatchObject({channel:"unknown",running:null});
});
it("denies a stale tab before invoking privileged database operations", async () => {
  stub.workspace.mockResolvedValue({organization:{id:"one"}});
  const response = await GET(new Request("https://example.test/api/dashboard/office?companyId=two"));
  expect(response.status).toBe(403);
  expect(stub.db).not.toHaveBeenCalled();
});

it("returns only the active company's staff and strips internal metadata", async () => {
  stub.workspace.mockResolvedValue({organization:{id:"one"}});
  const filters: string[] = [];
  const tables = {
    agent_registry: [{...agent, metadata:{...agent.metadata,private:"SECRET"}}, {...agent,id:"x",organization_id:"two"}],
    whatsapp_instances: [link], agent_runs: [run],
  };
  stub.db.mockReturnValue({from(table: keyof typeof tables) {
    return {
      select(){return this;}, contains(){return this;}, neq(){return this;}, is(){return this;},
      order(){return this;}, gte(){return this;},maybeSingle(){return {data:{floor:31}}},
      eq(key:string,value:string){if(key==="organization_id")filters.push(table+"/"+value);return this;},
      limit(){return {data:tables[table],error:null};},
    };
  }});
  const r = await GET(new Request("https://example.test/api/dashboard/office?companyId=one"));
  expect(r.headers.get("Cache-Control")).toBe("private, no-store");
  const data = await r.json();
  expect(data.floor).toBe(31);
  expect(data.attendants).toHaveLength(1);
  expect(data.attendants[0]).toMatchObject({id:"a",name:"Luna",channel:"connected"});
  expect(JSON.stringify(data)).not.toContain("SECRET");
  expect(filters.sort()).toEqual(["agent_registry/one","agent_runs/one","office_floors/one","whatsapp_instances/one"]);
});
