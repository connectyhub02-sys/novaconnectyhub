import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
describe("customer agenda", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      "create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key);create table leads(id uuid primary key,organization_id uuid,status text default 'active',last_message_at timestamptz default now());create table conversations(id uuid primary key,organization_id uuid,lead_id uuid);create table agent_registry(id uuid primary key,organization_id uuid);create table agent_runs(id uuid primary key);create table sales_catalog_orders(id uuid primary key);",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/0114_intelligent_automation_dispatch.sql",
        "utf8",
      ),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/0115_customer_agenda_and_returns.sql",
        "utf8",
      ),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/0116_customer_agenda_notifications.sql",
        "utf8",
      ),
    );
    await db.exec(
      "create table intelligence_events(scope text,organization_id uuid,source_type text,source_id text,event_type text,title text,summary text,visibility text,tags text[],payload jsonb)",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/0117_lead_relationship_profiles.sql",
        "utf8",
      ),
    );
    await db.exec(
      "create table whatsapp_instances(id uuid primary key,organization_id uuid)",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/0118_automation_destination_discovery.sql",
        "utf8",
      ),
    );
    await db.exec(`alter table agent_registry add column metadata jsonb;
      create table intelligence_memory(id uuid primary key,organization_id uuid,scope text,memory_type text,metadata jsonb,title text);
      create table sales_catalog_import_jobs(default_sales_destination text);
      create table sales_catalog_import_items(id uuid primary key,organization_id uuid,sales_destination text,status text,metadata jsonb,source_evidence jsonb,fulfillment jsonb,warnings text[]);
      create table sales_catalog_order_items(order_id uuid,organization_id uuid,catalog_item_id uuid);
      create table sales_catalog_payment_sessions(order_id uuid,organization_id uuid,status text);
      create table sales_catalog_card_attempts(order_id uuid,organization_id uuid,state text);`);
    await db.exec(readFileSync("supabase/migrations/0130_catalog_item_appointments.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/0131_explicit_agenda_activation.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/0136_direct_customer_agenda.sql", "utf8"));
    await db.exec("alter table whatsapp_instances add column metadata jsonb");
    await db.exec(readFileSync("supabase/migrations/0137_agenda_item_context_and_notices.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/0330_agenda_shared_capacity.sql", "utf8"));
    await db.exec("alter table leads add column if not exists metadata jsonb; alter table organizations add column slug text, add column plan_code text; alter table agent_registry add column status text, add column scope text;alter table whatsapp_instances add column status text;");
    await db.exec(readFileSync("supabase/migrations/0333_agenda_store_channels.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/0334_agenda_google_and_reminders.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/0335_agenda_internal_channel.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/0339_agenda_periods_and_channels.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/0353_agenda_buttons_survive_confirmation.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/0376_agenda_many_tables.sql","utf8"));
  }, 45000);
  it("saves a catalog appointment using the only enabled calendar, rejects ambiguous fallback", async () => {
    const f=await fixture(), item=randomUUID();
    await db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3,'Visita')",
      [item,f.org,{status:"active",sales_destination:"appointment",action_version:1}]);
    const query="select reserve_customer_appointment_item($1,$2,$3,$4,1,$5,$6) result";
    const params=[f.org,f.resource,f.lead,f.start.toISOString(),randomUUID(),item];
    expect((await db.query<{result:{status:string}}>(query,params)).rows[0].result.status).toBe("booked");
    await sibling(f.resource,"Outra pessoa");
    await expect(db.query(query,[...params.slice(0,4),randomUUID(),item])).rejects.toThrow("AGENDA_RESOURCE_SCOPE");
  });

  async function sibling(original:string, name="PROFISSIONAL  ou mesa") {
    const id=randomUUID();
    await db.query("insert into customer_agenda_resources(id,organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours) select $1,organization_id,$2,'Retorno',kind,duration_minutes,capacity,weekly_hours from customer_agenda_resources where id=$3",[id,name,original]);
    return id;
  }

  describe("many tables behind one service",()=>{
    async function house(sizes=[2,4,6], join=true, extra:Record<string,unknown>={}) {
      const f=await fixture();
      await db.query("delete from customer_agenda_resources where organization_id=$1",[f.org]);
      const rows=sizes.map((capacity,i)=>({name:`Mesa 0${i+1}`,service_name:"Reserva de mesa",kind:"table",duration_minutes:90,capacity,weekly_hours:[{days:[1,2,3,4,5,6,7],start:"00:00",end:"23:59"}],...extra}));
      await db.query("select create_agenda_resources($1,$2,null,$3)",[f.org,JSON.stringify(rows),join]);
      const ids=(await db.query<{id:string}>("select id from customer_agenda_resources where organization_id=$1 order by name",[f.org])).rows.map(r=>r.id);
      const book=(table:number,party:number,joined:number[]=[],minutes=0,replace:[string,number]|null=null)=>db.query<{r:Record<string,unknown>}>(
        "select reserve_customer_appointment($1,$2,$3,$4,$5,$6,null,null,$7,$8,$9) r",
        [f.org,ids[table],f.lead,new Date(+f.start+minutes*60000).toISOString(),party,randomUUID(),replace?.[0]??null,replace?.[1]??null,joined.map(i=>ids[i])]).then(r=>r.rows[0].r);
      return {...f,ids,book,rows};
    }
    it("joins tables only when allowed, keeps both busy and frees both when cancelled",async()=>{
      const closed=await house([2,4,6],false);
      await expect(closed.book(1,9,[2])).rejects.toThrow("INVALID_APPOINTMENT");
      const f=await house();
      await expect(f.book(1,11,[2])).rejects.toThrow("INVALID_APPOINTMENT");
      await expect(f.book(1,4,[1])).rejects.toThrow("INVALID_APPOINTMENT");
      const joined=await f.book(1,9,[2]);
      expect(joined).toMatchObject({resource_id:f.ids[1],joined_resources:[f.ids[2]],party_size:9});
      await expect(f.book(2,5)).rejects.toThrow("SLOT_UNAVAILABLE");
      await expect(f.book(2,5,[],60)).rejects.toThrow("SLOT_UNAVAILABLE");
      await expect(db.query("select block_customer_agenda($1,$2,$3,$3::timestamptz+interval '1 hour','x',$4)",[f.org,f.ids[2],f.start.toISOString(),randomUUID()])).rejects.toThrow("SLOT_UNAVAILABLE");
      await f.book(0,2);
      await db.query("select update_customer_appointment($1,$2,1,'cancel','panel')",[f.org,joined.id]);
      await f.book(2,5);
    });
    it("moves a reservation to another table, never to another service",async()=>{
      const f=await house();
      const first=await f.book(0,2), other=await f.book(1,4,[],90);
      const moved=await f.book(2,2,[],90,[String(first.id),1]);
      expect(moved).toMatchObject({id:first.id,resource_id:f.ids[2],version:2});
      await expect(f.book(1,2,[],90,[String(first.id),2])).rejects.toThrow("SLOT_UNAVAILABLE");
      await db.query("update customer_agenda_resources set service_name='Evento' where id=$1",[f.ids[0]]);
      await expect(f.book(0,2,[],0,[String(other.id),1])).rejects.toThrow("STALE_BOOKING");
    });
    it("keeps the travel time between bookings in both orders",async()=>{
      const f=await house([4],false,{buffer_minutes:30});
      await f.book(0,2,[],120);
      await expect(f.book(0,2,[],225)).rejects.toThrow("SLOT_UNAVAILABLE");
      await expect(f.book(0,2,[],15)).rejects.toThrow("SLOT_UNAVAILABLE");
      await f.book(0,2,[],240);
      await f.book(0,2,[],0);
    });
    it("closes the whole house or nothing, and refuses duplicated tables",async()=>{
      const f=await house();
      const close=(minutes:number)=>db.query("select block_whole_agenda($1,$2,$2::timestamptz+interval '1 hour','Evento',$3) n",[f.org,new Date(+f.start+minutes*60000).toISOString(),randomUUID()]);
      await f.book(1,4);
      await expect(close(0)).rejects.toThrow("SLOT_UNAVAILABLE");
      expect((await db.query("select 1 from customer_agenda_blocks where organization_id=$1",[f.org])).rows).toHaveLength(0);
      expect((await close(120)).rows[0]).toEqual({n:3});
      await expect(f.book(0,2,[],120)).rejects.toThrow("SLOT_UNAVAILABLE");
      await expect(db.query("select create_agenda_resources($1,$2)",[f.org,JSON.stringify([f.rows[0]])])).rejects.toThrow("DUPLICATE_RESOURCE");
    });
    it("accepts any table for an item linked to one, and only the chosen person unless anyone can attend",async()=>{
      const f=await house([4,4],false);
      const item=randomUUID();
      const reserve=(resource:string)=>db.query("select reserve_customer_appointment_item($1,$2,$3,$4,1,$5,$6)",[f.org,resource,f.lead,f.start.toISOString(),randomUUID(),item]);
      await db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3,'Mesa')",[item,f.org,{status:"active",sales_destination:"appointment",action_version:1,fulfillment:{agenda_resource_id:f.ids[0]}}]);
      await reserve(f.ids[1]);
      await db.query("update customer_agenda_resources set kind='service' where organization_id=$1",[f.org]);
      await expect(reserve(f.ids[1])).rejects.toThrow("AGENDA_RESOURCE_SCOPE");
      await db.query("update customer_agenda_resources set pooled=true, capacity=2 where organization_id=$1",[f.org]);
      await reserve(f.ids[1]);
    });
  });

  it("shares occupancy and blocks between services, including a shared room",async()=>{
    const f=await fixture(), other=await sibling(f.resource), colleague=await sibling(f.resource,"Ana");
    await db.query("update customer_agenda_resources set shared_space='Sala 01' where organization_id=$1 and id<>$2",[f.org,other]);
    await f.book();
    for(const id of [other,colleague]){
      await expect(db.query("select reserve_customer_appointment($1,$2,$3,$4,1,$5)",[f.org,id,f.lead,f.start.toISOString(),randomUUID()])).rejects.toThrow("SLOT_UNAVAILABLE");
      await expect(db.query("select block_customer_agenda($1,$2,$3,$3::timestamptz+interval '1 hour','Teste',$4)",[f.org,id,f.start.toISOString(),randomUUID()])).rejects.toThrow("SLOT_UNAVAILABLE");
    }
    await db.query("select block_customer_agenda($1,$2,$3,$3::timestamptz+interval '1 hour','Teste',$4)",[f.org,other,new Date(+f.start+3600000).toISOString(),randomUUID()]);
    await expect(f.book(60)).rejects.toThrow("SLOT_UNAVAILABLE");
  });

  it("books on both sides of midnight, respects end and blocked dates",async()=>{
    const f=await fixture();
    await db.query("update customer_agenda_settings set timezone='UTC' where organization_id=$1",[f.org]);
    await db.query("update customer_agenda_resources set weekly_hours=$1 where id=$2",[JSON.stringify([{days:[f.start.getUTCDay()||7],start:"19:00",end:"02:00"}]),f.resource]);
    await f.book(510);
    await f.book(600);
    await expect(f.book(660)).rejects.toThrow("OUTSIDE_HOURS");
    await db.query("update customer_agenda_resources set blocked_dates=array[$1::date+1] where id=$2",[f.start.toISOString(),f.resource]);
    await expect(f.book(510)).rejects.toThrow("OUTSIDE_HOURS");
  });
  it("persists the first resource and scoped attendant together without overwriting prior setup", async () => {
    const f=await fixture(), agent=randomUUID();
    await db.query("delete from customer_agenda_resources where organization_id=$1",[f.org]);
    await db.query("insert into agent_registry(id,organization_id) values($1,$2)",[agent,f.org]);
    const args=[f.org,{name:"Mesa 1",service_name:"Reserva",kind:"table",duration_minutes:90,capacity:4,enabled:true,
      weekly_hours:[{days:[1,2],start:"18:00",end:"01:00"}],blocked_dates:["2030-01-01"]},agent];
    const query="select create_initial_agenda_resource($1,$2,$3)";
    await expect(db.query(query,[args[0],args[1],randomUUID()])).rejects.toThrow("AGENT_SCOPE");
    await db.query(query,args);
    await expect(db.query(query,args)).rejects.toThrow("STALE_AGENDA_SETUP");
    expect((await db.query("select booking_agent_id from customer_agenda_settings where organization_id=$1",[f.org])).rows[0]).toMatchObject({booking_agent_id:agent});
  });
  afterAll(async () => {
    await db?.close();
  });
  it("persists a real catalog subject, rejects a foreign item and preserves its snapshot on replay", async () => {
    const f=await fixture(), item=randomUUID(), key=randomUUID();
    await db.query("update customer_agenda_settings set default_resource_id=$1 where organization_id=$2",[f.resource,f.org]);
    await db.query("insert into intelligence_memory(id,organization_id,scope,memory_type,metadata,title) values($1,$2,'organization','sales_catalog_item',$3,'Apartamento real de teste')",[item,f.org,{status:"active",sales_destination:"appointment",action_version:1}]);
    const start=new Date();start.setUTCDate(start.getUTCDate()+8);start.setUTCHours(15,0,0,0);
    const query="select reserve_customer_appointment_item($1,$2,$3,$4,1,$5,$6) result";
    const params=[f.org,f.resource,f.lead,start.toISOString(),key,item];
    const first=(await db.query<{result:Record<string,unknown>}>(query,params)).rows[0].result;
    expect(first.appointment_context).toMatchObject({catalog_item_id:item,item_title:"Apartamento real de teste"});
    await db.query("update intelligence_memory set title='Título alterado' where id=$1",[item]);
    expect((await db.query<{result:Record<string,unknown>}>(query,params)).rows[0].result).toEqual(first);
    await expect(db.query(query,[...params.slice(0,4),randomUUID(),randomUUID()])).rejects.toThrow("CATALOG_APPOINTMENT_UNAVAILABLE");
    expect((await db.query("select id from customer_agenda_bookings where organization_id=$1",[f.org])).rows).toHaveLength(1);
  });
  it("separates notice receipts by audience and rejects a stale final claim after cancellation", async () => {
    const f=await fixture();const booked=await f.book();const claim=randomUUID(), notice=randomUUID();
    await db.query("insert into customer_agenda_notices(id,organization_id,booking_id,booking_version,recipient_phone,audience,kind,due_at,message_text,status,claim_token,lease_until) values($1,$2,$3,1,'5511999999999','lead','reminder',now(),'Lembrete','processing',$4,now()+interval '2 minutes')",[notice,f.org,booked.id,claim]);
    await db.query("insert into customer_agenda_notices(organization_id,booking_id,booking_version,recipient_phone,audience,kind,due_at,message_text) values($1,$2,1,'5511999999999','responsible','reminder',now(),'Responsável')",[f.org,booked.id]);
    await db.query("select update_customer_appointment($1,$2,1,'cancel','panel')",[f.org,booked.id]);
    expect((await db.query<{allowed:boolean}>("select begin_customer_agenda_notice($1,$2) allowed",[notice,claim])).rows[0].allowed).toBe(false);
    expect((await db.query<{status:string}>("select status from customer_agenda_notices where id=$1",[notice])).rows[0].status).toBe("skipped");
  });
  it.each(["assigned_whatsapp_instance_ids", "whatsapp_instance_ids"])("enforces instance-only catalog restrictions through %s", async field => {
    const f=await fixture(), item=randomUUID(), agent=randomUUID(), instance=randomUUID();
    await db.query("update customer_agenda_settings set default_resource_id=$1 where organization_id=$2",[f.resource,f.org]);
    await db.query("insert into intelligence_memory(id,organization_id,scope,memory_type,metadata,title) values($1,$2,'organization','sales_catalog_item',$3,'Restrito')",[item,f.org,{status:"active",sales_destination:"appointment",[field]:[instance]}]);
    const start=new Date();start.setUTCDate(start.getUTCDate()+8);start.setUTCHours(15,0,0,0);
    const query="select reserve_customer_appointment_item($1,$2,$3,$4,1,$5,$6,null,$7) result";
    const params=[f.org,f.resource,f.lead,start.toISOString(),randomUUID(),item,agent];
    await expect(db.query(query,params)).rejects.toThrow("AGENT_SCOPE");
    await db.query("insert into agent_registry(id,organization_id) values($1,$2)",[agent,f.org]);
    await db.query("insert into whatsapp_instances(id,organization_id,metadata) values($1,$2,$3)",[instance,f.org,{agent_id:agent}]);
    expect((await db.query<{result:{appointment_context:unknown}}>(query,params)).rows[0].result.appointment_context).toMatchObject({catalog_item_id:item});
  });
  it("keeps reservation execution limited to the internal service", async () => {
    const {rows} = await db.query<{anon:boolean;authenticated:boolean;service:boolean}>(`select has_function_privilege('anon','reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[])','execute') anon, has_function_privilege('authenticated','reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[])','execute') authenticated, has_function_privilege('service_role','reserve_customer_appointment(uuid,uuid,uuid,timestamptz,integer,text,uuid,uuid,uuid,integer,uuid[])','execute') service`);
    expect(rows[0]).toEqual({anon:false,authenticated:false,service:true});
  });
  async function fixture(kind = "service", capacity = 1) {
    const org = randomUUID(),
      lead = randomUUID(),
      resource = randomUUID();
    await db.query("insert into organizations values($1)", [org]);
    await db.query("insert into leads(id,organization_id) values($1,$2)", [
      lead,
      org,
    ]);
    await db.query(
      "insert into customer_agenda_settings(organization_id,enabled) values($1,true)",
      [org],
    );
    await db.query(
      "insert into customer_agenda_resources(id,organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours,return_days) values($1,$2,'Profissional ou mesa','Atendimento',$3,60,$4,$5,30)",
      [
        resource,
        org,
        kind,
        capacity,
        JSON.stringify([
          { days: [1, 2, 3, 4, 5, 6, 7], start: "00:00", end: "23:59" },
        ]),
      ],
    );
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 7);
    start.setUTCHours(15, 0, 0, 0);
    async function book(
      offset = 0,
      party = 1,
      extra: {
        key?: string;
        replace?: string;
        version?: number;
        lead?: string;
      } = {},
    ) {
      return (
        await db.query<{
          result: {
            id: string;
            version: number;
            status: string;
            starts_at: string;
          };
        }>(
          "select reserve_customer_appointment($1,$2,$3,$4,$5,$6,null,null,$7,$8) result",
          [
            org,
            resource,
            extra.lead ?? lead,
            new Date(start.getTime() + offset * 60000).toISOString(),
            party,
            extra.key ?? randomUUID(),
            extra.replace ?? null,
            extra.version ?? null,
          ],
        )
      ).rows[0].result;
    }
    return { org, lead, resource, start, book };
  }
  it("enforces the date window and end-exclusive occupation in the booking transaction",async()=>{
    const f=await fixture();
    const day=f.start.toISOString().slice(0,10);
    await db.query("update customer_agenda_settings set store_booking_channel='both' where organization_id=$1",[f.org]);
    await db.query("update customer_agenda_resources set weekly_hours=$1 where id=$2",
      [JSON.stringify([{days:[1,2,3,4,5,6,7],start:"09:00",end:"20:00",startDate:day,endDate:day}]),f.resource]);
    await expect(f.book(-1440)).rejects.toThrow("OUTSIDE_HOURS");
    await expect(f.book(1440)).rejects.toThrow("OUTSIDE_HOURS");
    expect((await f.book()).status).toBe("booked");
    await expect(f.book(45)).rejects.toThrow("SLOT_UNAVAILABLE");
    expect((await f.book(60)).status).toBe("booked");
  });
  it("isolates internal agents by organization, number status and sector",async()=>{
    const f=await fixture(),other=await fixture(),a=randomUUID(),w=randomUUID();
    await db.query("update organizations set slug='connectyhub-platform-whatsapp',plan_code='internal' where id=$1",[f.org]);
    await db.query("insert into agent_registry(id,scope,status,metadata) values($1,'platform','active',$2)",[a,{admin_whatsapp:true,agent_kind:"whatsapp",sector_id:"s1"}]);
    await db.query("insert into whatsapp_instances(id,organization_id,metadata,status) values($1,$2,$3,'connected')",[w,f.org,{agent_id:a,admin_whatsapp:true,sector_id:"s1"}]);
    const book=(x:typeof f)=>db.query("select reserve_customer_appointment($1,$2,$3,$4,1,$5,null,$6)",[x.org,x.resource,x.lead,x.start.toISOString(),randomUUID(),a]);
    await expect(book(other)).rejects.toThrow("AGENT_SCOPE");
    await book(f);
    await db.query("update whatsapp_instances set metadata=metadata||'{\"sector_id\":\"wrong\"}'::jsonb where id=$1",[w]);
    await expect(book(f)).rejects.toThrow("AGENT_SCOPE");
  });
  it("keeps a single reminder per recipient across confirmation and invalidates the old time",async()=>{
    const f=await fixture();
    await db.query("update leads set metadata=$2 where id=$1",[f.lead,{email:"contact@example.org"}]);
    await db.query("insert into customer_agenda_google_connections(organization_id,resource_id,account,refresh_encrypted,meet,invite_email,connected_by) values($1,$2,'host@example.org','fixture',true,true,$3)",[f.org,f.resource,randomUUID()]);
    const b=await f.book();
    expect(b).toMatchObject({google_sync_status:"pending",google_meet:true,google_invitee:"contact@example.org"});
    await db.query("update customer_agenda_bookings set google_meet_url='https://meet.google.com/abc-defg-hij',google_sync_status='synced',google_due_at=null where id=$1",[b.id]);
    expect((await db.query("select * from customer_agenda_events where booking_id=$1 and event_type='meet_ready'",[b.id])).rows).toHaveLength(1);
    for(const who of ["lead","responsible"]) await db.query("insert into customer_agenda_notices(organization_id,booking_id,booking_version,audience,recipient_phone,kind,due_at) values($1,$2,1,$3,'5511999999999','reminder',now())",[f.org,b.id,who]);
    await db.query("select update_customer_appointment($1,$2,1,'confirm','test')",[f.org,b.id]);
    expect((await db.query("select * from customer_agenda_notices where booking_id=$1 and booking_version=2 and status='pending'",[b.id])).rows).toHaveLength(2);
    const moved=await f.book(120,1,{replace:b.id,version:2});
    expect(moved).toMatchObject({id:b.id,google_meet_url:null,google_sync_status:"pending",version:3});
    expect((await db.query("select * from customer_agenda_notices where booking_id=$1 and status='skipped'",[b.id])).rows).toHaveLength(2);
    await db.query("select update_customer_appointment($1,$2,3,'cancel','test')",[f.org,b.id]);
    expect((await db.query("select * from customer_agenda_bookings where id=$1",[b.id])).rows[0]).toMatchObject({status:"cancelled",google_sync_status:"pending"});
    await db.query("delete from customer_agenda_google_connections where organization_id=$1",[f.org]);
    expect((await db.query("select * from customer_agenda_bookings where id=$1",[b.id])).rows[0]).toMatchObject({google_sync_status:"disconnected",google_due_at:null});
  });
  it("prevents overlapping bookings and permits adjacent appointments", async () => {
    const f = await fixture();
    await f.book();
    await expect(f.book(30)).rejects.toThrow("SLOT_UNAVAILABLE");
    expect((await f.book(60)).status).toBe("booked");
  });
  it("does not promote catalog items or import previews through legacy activity defaults while disabled", async () => {
    const f = await fixture(), agent = randomUUID(), item = randomUUID(), preview = randomUUID();
    await db.query("update customer_agenda_settings set enabled=false where organization_id=$1", [f.org]);
    await db.query("insert into agent_registry(id,organization_id,metadata) values($1,$2,$3)", [agent, f.org, { prompt_builder_config: { templateId: "dentista" } }]);
    await db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3)", [item, f.org, { source_agent_id: agent }]);
    await db.query("insert into sales_catalog_import_items(id,organization_id,sales_destination,status,source_evidence) values($1,$2,'connectyhub_checkout','draft',$3)", [preview, f.org, { source_agent_id: agent }]);
    await db.query("update agent_registry set metadata=jsonb_set(metadata,'{prompt_builder_config,templateId}','\"advogado\"') where id=$1", [agent]);
    await db.query("update sales_catalog_import_items set status='ready' where id=$1", [preview]);
    const catalog = await db.query<{ destination: string | null }>("select metadata->>'sales_destination' destination from intelligence_memory where id=$1", [item]);
    expect(catalog.rows[0].destination).not.toBe("appointment");
    expect((await db.query<{ sales_destination: string }>("select sales_destination from sales_catalog_import_items where id=$1", [preview])).rows[0].sales_destination).toBe("connectyhub_checkout");
    await expect(db.query("update intelligence_memory set metadata=metadata || '{\"sales_destination\":\"appointment\",\"action_version\":1}' where id=$1", [item])).rejects.toThrow("AGENDA_NOT_ENABLED");
    await expect(db.query("update sales_catalog_import_items set sales_destination='appointment' where id=$1", [preview])).rejects.toThrow("AGENDA_NOT_ENABLED");
  });
  it("keeps the delivered Remarcar and Cancelar buttons working after presence is confirmed, but not after a new time",async()=>{
    const f=await fixture(),b=await f.book();
    const notice=randomUUID(),token=randomUUID();
    await db.query("insert into customer_agenda_notices(id,organization_id,booking_id,booking_version,audience,recipient_phone,kind,status,due_at,message_text) values($1,$2,$3,1,'lead','5547999999999','invite','sent',now(),'x')",[notice,f.org,b.id]);
    await db.query("insert into customer_agenda_actions(token,notice_id,organization_id,booking_id,booking_version,recipient_phone,action,expires_at) values($1,$2,$3,$4,1,'5547999999999','cancel',now()+interval '1 day')",[token,notice,f.org,b.id]);
    await db.query("select update_customer_appointment($1,$2,1,'confirm','test')",[f.org,b.id]);
    expect((await db.query("select booking_version from customer_agenda_actions where token=$1",[token])).rows[0]).toEqual({booking_version:2});
    await db.query("update customer_agenda_bookings set starts_at=starts_at+interval '1 day',ends_at=ends_at+interval '1 day',confirmed_at=null,version=3 where id=$1",[b.id]);
    expect((await db.query("select booking_version from customer_agenda_actions where token=$1",[token])).rows[0]).toEqual({booking_version:2});
    await expect(db.query("select consume_customer_agenda_action($1,$2,'5547999999999')",[f.org,token])).rejects.toThrow("STALE_BOOKING");
  });
  it("preserves catalog links and unrelated edits when paused, while refusing new links even through direct SQL", async () => {
    const f = await fixture(), item = randomUUID();
    await db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3)", [item, f.org, { sales_destination: "appointment", action_version: 1, fulfillment: { agenda_resource_id: f.resource } }]);
    await db.query("update customer_agenda_settings set enabled=false where organization_id=$1", [f.org]);
    await db.query("update customer_agenda_resources set enabled=false where id=$1", [f.resource]);
    await db.query("update intelligence_memory set metadata=metadata || '{\"description\":\"Descrição atualizada\"}' where id=$1", [item]);
    expect((await db.query<{ metadata: unknown }>("select metadata from intelligence_memory where id=$1", [item])).rows[0].metadata).toMatchObject({ sales_destination: "appointment", description: "Descrição atualizada", fulfillment: { agenda_resource_id: f.resource } });
    await expect(db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3)", [randomUUID(), f.org, { sales_destination: "appointment", action_version: 1 }])).rejects.toThrow("AGENDA_NOT_ENABLED");
    await db.query("update intelligence_memory set metadata=metadata || '{\"sales_destination\":\"manual_handoff\"}' where id=$1", [item]);
    await db.query("update customer_agenda_settings set enabled=true where organization_id=$1", [f.org]);
    await expect(db.query("update intelligence_memory set metadata=metadata || '{\"sales_destination\":\"appointment\"}' where id=$1", [item])).rejects.toThrow("AGENDA_RESOURCE_UNAVAILABLE");
    await db.query("update customer_agenda_resources set enabled=true where id=$1", [f.resource]);
    await db.query("update intelligence_memory set metadata=metadata || '{\"sales_destination\":\"appointment\"}' where id=$1", [item]);
  });
  it("rejects direct creation, replay and rescheduling after deactivation, preserving existing appointments", async () => {
    const f = await fixture();
    const original = await f.book(0, 1, { key: "original" });
    await db.query("update customer_agenda_settings set enabled=false where organization_id=$1", [f.org]);
    await expect(f.book(120)).rejects.toThrow("AGENDA_UNAVAILABLE");
    await expect(f.book(0, 1, { key: "original" })).rejects.toThrow("AGENDA_UNAVAILABLE");
    await expect(f.book(120, 1, { replace: original.id, version: original.version })).rejects.toThrow("AGENDA_UNAVAILABLE");
    const saved = await db.query<{ id: string; version: number }>("select id,version from customer_agenda_bookings where organization_id=$1", [f.org]);
    expect(saved.rows).toEqual([{ id: original.id, version: original.version }]);
    await db.query("update customer_agenda_settings set enabled=true where organization_id=$1", [f.org]);
    expect((await f.book(120, 1, { replace: original.id, version: original.version })).version).toBe(original.version + 1);
  });
  it("shares availability between a WhatsApp reservation and a product-page reservation", async () => {
    const f = await fixture(), otherLead = randomUUID();
    await db.query("insert into leads(id,organization_id) values($1,$2)", [otherLead, f.org]);
    const whatsapp = await f.book(0, 1, { key: "whatsapp:run-one" });
    await expect(f.book(0, 1, { key: "public:product-one", lead: otherLead })).rejects.toThrow("SLOT_UNAVAILABLE");
    const publicBooking = await f.book(60, 1, { key: "public:product-one", lead: otherLead });
    const panel = await db.query<{ id: string; resource_id: string; status: string }>("select id,resource_id,status from customer_agenda_bookings where organization_id=$1 and resource_id=$2", [f.org, f.resource]);
    expect(panel.rows.map(row => row.id).sort()).toEqual([whatsapp.id, publicBooking.id].sort());
    await expect(f.book(60, 1, { key: "whatsapp:run-two" })).rejects.toThrow("SLOT_UNAVAILABLE");
  });
  it("uses peak simultaneous occupancy for resources with capacity", async () => {
    const f = await fixture("service", 2);
    await f.book();
    await f.book(60);
    await f.book(30);
    await expect(f.book(45)).rejects.toThrow("SLOT_UNAVAILABLE");
  });
  it("does not let two parties share a reserved restaurant table", async () => {
    const f = await fixture("table", 6);
    await f.book(0, 3);
    await expect(f.book(0, 2)).rejects.toThrow("SLOT_UNAVAILABLE");
    await expect(f.book(60, 7)).rejects.toThrow("INVALID_APPOINTMENT");
  });
  it("blocks periods atomically and shares them with every booking channel", async () => {
    const f = await fixture();
    await db.query("select block_customer_agenda($1,$2,$3,$4,'Indisponível',$5)", [f.org, f.resource, f.start.toISOString(), new Date(f.start.getTime()+3600000).toISOString(), randomUUID()]);
    await expect(f.book()).rejects.toThrow("SLOT_UNAVAILABLE");
    const b = await f.book(60);
    await expect(db.query("select block_customer_agenda($1,$2,$3,$4,'Reunião',$5)", [f.org,f.resource,new Date(f.start.getTime()+3600000).toISOString(),new Date(f.start.getTime()+7200000).toISOString(),randomUUID()])).rejects.toThrow("SLOT_UNAVAILABLE");
    expect(b.status).toBe("booked");
  });
  it("allows only one winner for simultaneous reservations of the same place", async () => {
    const f = await fixture();
    const results = await Promise.allSettled([f.book(), f.book()]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect((await db.query("select * from customer_agenda_events where organization_id=$1", [f.org])).rows).toHaveLength(1);
  });
  it("keeps default calendars scoped to their company", async () => {
    const f = await fixture(), other = await fixture();
    await expect(db.query("update customer_agenda_settings set default_resource_id=$1 where organization_id=$2", [other.resource,f.org])).rejects.toThrow();
  });
  it("reuses idempotent requests and rejects a changed payload", async () => {
    const f = await fixture(),
      key = randomUUID(),
      first = await f.book(0, 1, { key });
    expect((await f.book(0, 1, { key })).id).toBe(first.id);
    await expect(f.book(60, 1, { key })).rejects.toThrow(
      "REQUEST_KEY_CONFLICT",
    );
  });
  it("preserves the old booking if a reschedule conflicts", async () => {
    const f = await fixture(),
      first = await f.book();
    await f.book(60);
    await expect(
      f.book(60, 1, { replace: first.id, version: first.version }),
    ).rejects.toThrow("SLOT_UNAVAILABLE");
    expect(
      (
        await db.query<{ starts_at: Date }>(
          "select starts_at from customer_agenda_bookings where id=$1",
          [first.id],
        )
      ).rows[0].starts_at.toISOString(),
    ).toBe(f.start.toISOString());
  });
  it("requires the current version to reschedule", async () => {
    const f = await fixture(),
      first = await f.book();
    await expect(f.book(60, 1, { replace: first.id })).rejects.toThrow(
      "STALE_BOOKING",
    );
    const moved = await f.book(60, 1, { replace: first.id, version: 1 });
    expect(moved.version).toBe(2);
    await expect(
      f.book(120, 1, { replace: first.id, version: 1 }),
    ).rejects.toThrow("STALE_BOOKING");
  });
  it("refuses cross-tenant leads and blocked dates", async () => {
    const f = await fixture(),
      other = await fixture();
    await expect(f.book(0, 1, { lead: other.lead })).rejects.toThrow(
      "LEAD_SCOPE",
    );
    await db.query(
      "update customer_agenda_resources set blocked_dates=array[$1::date] where id=$2",
      [f.start.toISOString().slice(0, 10), f.resource],
    );
    await expect(f.book()).rejects.toThrow("OUTSIDE_HOURS");
  });
  it("only creates the next return after recorded completion", async () => {
    const f = await fixture(),
      first = await f.book();
    await db.query(
      "select update_customer_appointment($1,$2,1,'confirm','test')",
      [f.org, first.id],
    );
    expect(
      (await db.query("select * from customer_lead_visits")).rows,
    ).toHaveLength(0);
    await db.query(
      "update customer_agenda_bookings set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' where id=$1",
      [first.id],
    );
    await db.query(
      "select update_customer_appointment($1,$2,2,'complete','test')",
      [f.org, first.id],
    );
    const visits = await db.query<{ return_at: Date; occurred_at: Date }>(
      "select return_at,occurred_at from customer_lead_visits where organization_id=$1",
      [f.org],
    );
    expect(visits.rows).toHaveLength(1);
    expect(
      visits.rows[0].return_at.getTime() - visits.rows[0].occurred_at.getTime(),
    ).toBe(30 * 86400000);
  });
  it("binds action buttons to the recipient, organization and current booking version", async () => {
    const f = await fixture(),
      first = await f.book();
    const notice = randomUUID(),
      token = randomUUID();
    await db.query(
      "insert into customer_agenda_notices(id,organization_id,booking_id,booking_version,audience,recipient_phone,kind,due_at) values($1,$2,$3,1,'lead','5547999999999','reminder',now())",
      [notice, f.org, first.id],
    );
    await db.query(
      "insert into customer_agenda_actions(token,notice_id,organization_id,booking_id,booking_version,recipient_phone,action,expires_at) values($1,$2,$3,$4,1,'5547999999999','confirm',now()+interval '1 day')",
      [token, notice, f.org, first.id],
    );
    await expect(
      db.query("select consume_customer_agenda_action($1,$2,'5547888888888')", [
        f.org,
        token,
      ]),
    ).rejects.toThrow("ACTION_UNAVAILABLE");
    await expect(
      db.query("select consume_customer_agenda_action($1,$2,'5547999999999')", [
        randomUUID(),
        token,
      ]),
    ).rejects.toThrow("ACTION_UNAVAILABLE");
    const accepted = await db.query(
      "select consume_customer_agenda_action($1,$2,'5547999999999') result",
      [f.org, token],
    );
    expect(
      await db.query(
        "select consume_customer_agenda_action($1,$2,'5547999999999') result",
        [f.org, token],
      ),
    ).toEqual(accepted);
    const stale = randomUUID();
    await db.query(
      "insert into customer_agenda_actions(token,notice_id,organization_id,booking_id,booking_version,recipient_phone,action,expires_at) values($1,$2,$3,$4,1,'5547999999999','cancel',now()+interval '1 day')",
      [stale, notice, f.org, first.id],
    );
    await expect(
      db.query("select consume_customer_agenda_action($1,$2,'5547999999999')", [
        f.org,
        stale,
      ]),
    ).rejects.toThrow("STALE_BOOKING");
  });
  it("does not replace a recent visit with a historical import or duplicate request", async () => {
    const f = await fixture(),
      key = randomUUID();
    const now = new Date(Date.now() - 60000).toISOString(),
      older = new Date(Date.now() - 86400000).toISOString(),
      back = new Date(Date.now() + 30 * 86400000).toISOString();
    const sql =
      "select record_customer_visit($1,$2,'Corte','service',$3,$4,$5,null) result";
    const first = await db.query<{ result: { id: string } }>(sql, [
      f.org,
      f.lead,
      now,
      back,
      key,
    ]);
    expect(
      (
        await db.query<{ result: { id: string } }>(sql, [
          f.org,
          f.lead,
          now,
          back,
          key,
        ])
      ).rows[0].result.id,
    ).toBe(first.rows[0].result.id);
    const historical = await db.query<{ result: { return_status: string } }>(
      sql,
      [f.org, f.lead, older, back, randomUUID()],
    );
    expect(historical.rows[0].result.return_status).toBe("cancelled");
    await expect(
      db.query(sql, [f.org, randomUUID(), now, back, key]),
    ).rejects.toThrow("LEAD_SCOPE");
    expect(
      (
        await db.query(
          "select * from customer_lead_visits where organization_id=$1 and return_status='pending'",
          [f.org],
        )
      ).rows,
    ).toHaveLength(1);
  });
  it("rejects reusing a table request for a different party size", async () => {
    const f = await fixture("table", 6),
      key = randomUUID();
    await f.book(0, 2, { key });
    await expect(f.book(0, 3, { key })).rejects.toThrow("REQUEST_KEY_CONFLICT");
  });
  it("discovers destinations once per interval and refuses other companies", async () => {
    const f = await fixture(),
      instance = randomUUID();
    await db.query("insert into whatsapp_instances values($1,$2)", [
      instance,
      f.org,
    ]);
    const query =
      "select claim_automation_destination_discovery($1,$2) claimed";
    expect(
      (await db.query<{ claimed: boolean }>(query, [f.org, instance])).rows[0]
        .claimed,
    ).toBe(true);
    expect(
      (await db.query<{ claimed: boolean }>(query, [f.org, instance])).rows[0]
        .claimed,
    ).toBe(false);
    await expect(db.query(query, [randomUUID(), instance])).rejects.toThrow(
      "INSTANCE_SCOPE",
    );
  });
});
