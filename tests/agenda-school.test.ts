import {readFileSync} from "node:fs";
import {describe,expect,it,vi} from "vitest";
import {PGlite} from "@electric-sql/pglite";
import {activityPresets} from "../src/lib/whatsapp/activity-presets";
import {agendaProfiles,agendaProfile} from "../src/lib/automations/agenda-profiles";
import {withinHours,availableAppointments} from "../src/lib/automations/agenda";
import {agendaTeam} from "../src/lib/automations/agenda-team";
import {commerceDatabase} from "./helpers/commerce-database";
import {loadFormationLines} from "../src/lib/client-os/formation-context";
vi.mock("server-only",()=>({}));

describe("agenda by activity",()=>{
  it("covers the complete signup catalog, seeds once and respects existing work",async()=>{
    const keys=Object.keys(activityPresets).sort();
    expect(Object.keys(agendaProfiles).sort()).toEqual(keys);
    expect(keys).toHaveLength(44);
    const db=new PGlite();
    try {
      const schema=readFileSync("supabase/migrations/0317_business_activity_agent_school.sql","utf8").split("-- Companies whose")[0];
      await db.exec("create role service_role;create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid);"+schema);
      const seed=readFileSync("supabase/migrations/0331_agenda_school_support.sql","utf8");
      await db.exec(seed);
      const rows=(await db.query<{activity_id:string;knowledge:string;skills:unknown[]}>("select * from agent_school_formations where role_id='support' and status='trained' and version=1")).rows;
      expect(rows.map(r=>r.activity_id).sort()).toEqual(keys);
      for(const row of rows) {
        const p=agendaProfile(row.activity_id);
        expect(row.knowledge).toContain(p.instruction);
        expect(row.knowledge).toContain(p.service);
        expect(row.knowledge).toContain(p.alternative);
        expect(row.skills).toHaveLength(3);
      }
      await db.exec("update agent_school_formations set knowledge='privado', status='training', version=0 where activity_id='advogado';");
      await db.exec(seed);
      expect((await db.query("select knowledge from agent_school_formations where activity_id='advogado'")).rows).toEqual([{knowledge:"privado"}]);
    } finally { await db.close(); }
  },45000);

  it("suggests only one connected enabled agent of this activity and loads the published formation",async()=>{
    const f=commerceDatabase({
      organizations:[{id:"pizza",business_activity:"pizzaria_delivery"}],
      agent_school_formations:[{role_id:"support",activity_id:"pizzaria_delivery",status:"trained",version:1,knowledge:"Confirme o grupo."}],
      agent_registry:["a","b","foreign"].map(id=>({id,name:id,organization_id:id==="foreign"?"other":"pizza",status:"needs_review",
        metadata:{prompt_builder_config:{templateId:"pizzaria_delivery"},whatsapp_behavior_config:{agentEnabled:true}}})),
      whatsapp_instances:[{organization_id:"pizza",status:"connected",metadata:{agent_id:"a"}}],
    });
    const team=await agendaTeam(f.client as never,"pizza");
    expect(team.suggestedId).toBe("a");
    expect(team.options).toHaveLength(2);
    expect((await loadFormationLines(f.client as never,"pizza","support")).join(" ")).toContain("Confirme o grupo");
    f.tables.whatsapp_instances.push({organization_id:"pizza",status:"connected",metadata:{agent_id:"b"}});
    expect((await agendaTeam(f.client as never,"pizza")).suggestedId).toBeNull();
  });

  it("checks overnight spill and holidays on both dates",()=>{
    const r={weekly_hours:[{days:[7],start:"19:00",end:"02:00"}],blocked_dates:[] as string[]};
    const before={day:"2030-09-15",minute:1410},after={day:"2030-09-16",minute:30};
    expect(withinHours(r,before,after)).toBe(true);
    expect(withinHours(r,after,{...after,minute:120})).toBe(true);
    expect(withinHours(r,after,{...after,minute:121})).toBe(false);
    r.blocked_dates=[before.day];
    expect(withinHours(r,after,{...after,minute:120})).toBe(false);
    r.blocked_dates=[after.day];
    expect(withinHours(r,before,after)).toBe(false);
    expect(withinHours(r,before,{...after,minute:0})).toBe(true);
  });
  it("filters shared occupancy before proposing a time",async()=>{
    const start=new Date(Date.now()+86400000);start.setUTCHours(12,0,0,0);
    const end=new Date(+start+3600000);
    const f=commerceDatabase({
      customer_agenda_settings:[{organization_id:"org",enabled:true,timezone:"UTC"}],
      customer_agenda_resources:[{id:"a",organization_id:"org",owner_key:"service:ana",kind:"service",enabled:true,duration_minutes:60,capacity:2,blocked_dates:[],weekly_hours:[{days:[1,2,3,4,5,6,7],start:"10:00",end:"19:00"}]},
        {id:"b",organization_id:"org",owner_key:"service:ana",kind:"service",enabled:false}],
      customer_agenda_bookings:[{organization_id:"org",resource_id:"b",status:"booked",starts_at:start.toISOString(),ends_at:end.toISOString()}],
    });
    const client=f.client;
    expect((await availableAppointments(client as never,"org","a",start))[0].starts_at).toBe(end.toISOString());
  });
});
