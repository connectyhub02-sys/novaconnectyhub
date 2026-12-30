import { createHash, randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { commerceDatabase } from "./helpers/commerce-database";
import * as messages from "../src/lib/automations/lead-contact-message";

const url="https://fixture.invalid/contato/preferencias/10000000-0000-4000-8000-000000000001";
function agenda(audience="lead",responsible="5511999999999") {
  const db=commerceDatabase({
    leads:[{id:"lead",organization_id:"org",phone_number:"5511999999999",status:"active",metadata:{}}],
    customer_agenda_bookings:[{id:"booking",organization_id:"org",lead_id:"lead",resource_id:"resource",agent_id:"agent",conversation_id:"conversation",status:"booked",version:1,confirmed_at:"confirmed",starts_at:new Date(Date.now()+3600000).toISOString()}],
    customer_agenda_resources:[{id:"resource",organization_id:"org"}],customer_agenda_settings:[{organization_id:"org",enabled:true}],
    agent_registry:[{id:"agent",organization_id:"org",name:"Ana"}],
    whatsapp_instances:[{id:"instance",organization_id:"org",status:"connected",instance_token_encrypted:"credential",metadata:{agent_id:"agent"}}],
    customer_agenda_notices:[{id:"notice",organization_id:"org",booking_id:"booking",booking_version:1,recipient_phone:"5511999999999",audience,kind:"reminder",status:"pending",attempts:0,due_at:new Date(Date.now()-60000).toISOString(),message_text:"Seu horário está marcado."}],
  });
  const prepare=vi.fn(async():Promise<string|null>=>url),fetch=vi.fn(async(...args:[string,RequestInit])=>{void args;return new Response('{"id":"delivered"}');});
  const service=serverModuleHarness<typeof import("../src/lib/automations/agenda-notifications")>("src/lib/automations/agenda-notifications.ts",{
    "node:crypto":{randomUUID},"./lead-contact-preferences":{prepareLeadContact:prepare},"./lead-contact-message":messages,
    "@/lib/agents/responsible-human":{normalizeBrazilianWhatsappPhone:(v:string)=>v,readAgentResponsibleHumans:()=>[{phone:responsible,notifyOperational:true}]},
    "@/lib/whatsapp/conversation-sender":{resolveConversationSender:async()=>({whatsappInstanceId:"instance"})},
    "@/lib/whatsapp/uazapi-credentials":{loadUazapiCredentials:async()=>({baseUrl:"https://provider.invalid"})},
    "@/lib/security/credentials-crypto":{decryptCredentialValue:()=>"test"},"@/lib/billing/contract-access":{getContractAccess:async()=>({allowed:true})},
  },[],{fetch});
  const client = {...db.client, rpc:async (_name:string, args:Record<string,unknown>)=>{
    const notice=db.tables.customer_agenda_notices.find(n=>n.id===args.p_notice && n.claim_token===args.p_claim && n.status==="processing");
    const booking=db.tables.customer_agenda_bookings[0];
    const allowed=Boolean(notice && booking.version===notice.booking_version && booking.status==="booked");
    if(allowed) notice!.status="sending";
    return {data:allowed,error:null};
  }};
  return {db,prepare,fetch,run:()=>service.dispatchAgendaNotifications(client as never),prepareNotices:()=>service.prepareAgendaNotifications({ ...client, from(table:string) {
    const query=client.from(table);
    if(table==="customer_agenda_notices") query.upsert=(rows:Record<string,unknown>)=>query.insert(rows);
    return query;
  }} as never)};
}
it("schedules both notifications exactly half an hour before even after presence confirmation",async()=>{
  const f=agenda("lead","5511888888888");
  const start=Date.now()+3600000;
  Object.assign(f.db.tables.customer_agenda_bookings[0],{scheduled_at:new Date().toISOString(),ends_at:new Date(start+3600000).toISOString(),starts_at:new Date(start).toISOString(),google_meet_url:"https://meet.google.com/abc-defg-hij"});
  f.db.tables.customer_agenda_events=[{id:"event",organization_id:"org",booking_id:"booking",version:1,event_type:"meet_ready",notices_prepared_at:null}];
  f.db.tables.customer_agenda_notices=[];
  await f.prepareNotices();
  const notices=f.db.tables.customer_agenda_notices;
  const reminders=notices.filter(n=>n.kind==="reminder");
  expect(reminders.map(n=>n.audience).sort()).toEqual(["lead","responsible"]);
  expect(reminders.every(n=>n.due_at===new Date(start-1800000).toISOString())).toBe(true);
  expect(notices.filter(n=>n.kind==="meet")).toHaveLength(2);
});
it("preserves the invitation when the customer confirms before the next sweep",async()=>{
  const f=agenda("lead","5511888888888");
  Object.assign(f.db.tables.customer_agenda_bookings[0],{version:2,scheduled_at:new Date().toISOString(),ends_at:new Date(Date.now()+7200000).toISOString()});
  f.db.tables.customer_agenda_events=["booked","confirm"].map((type,i)=>({id:"event"+i,organization_id:"org",booking_id:"booking",version:i+1,event_type:type,notices_prepared_at:null}));
  f.db.tables.customer_agenda_notices=[];
  await f.prepareNotices();
  expect(f.db.tables.customer_agenda_notices.map(n=>n.kind)).toEqual(["invite","event:confirm","reminder","reminder","outcome"]);
});
const room="https://meet.google.com/abc-defg-hij";
function online(type:string,booking:Record<string,unknown>={}) {
  const f=agenda("lead","5511888888888");
  f.db.tables.customer_agenda_settings[0].timezone="America/Sao_Paulo";
  f.db.tables.customer_agenda_resources[0].service_name="Reunião";
  Object.assign(f.db.tables.customer_agenda_bookings[0],{google_meet:true,google_sync_status:"pending",scheduled_at:new Date().toISOString(),starts_at:"2099-12-28T14:00:00.000Z",ends_at:"2099-12-28T15:00:00.000Z",...booking});
  f.db.tables.customer_agenda_events=[{id:"event",organization_id:"org",booking_id:"booking",version:1,event_type:type,notices_prepared_at:null}];
  f.db.tables.customer_agenda_notices=[];
  f.db.tables.customer_agenda_actions=[];
  const from=f.db.client.from.bind(f.db.client);
  f.db.client.from=((table:string)=>{const q=from(table);
    if(table==="customer_agenda_actions") q.upsert=((row:Record<string,unknown>)=>q.insert({token:randomUUID(),...row})) as never;
    return q;}) as never;
  const lead=(kind:string)=>f.db.tables.customer_agenda_notices.filter(n=>n.audience==="lead"&&n.kind===kind);
  return {...f,lead,ready:async()=>{
    Object.assign(f.db.tables.customer_agenda_bookings[0],{google_meet_url:room,google_sync_status:"synced"});
    f.db.tables.customer_agenda_events.push({id:"ready",organization_id:"org",booking_id:"booking",version:1,event_type:"meet_ready",notices_prepared_at:null});
    await f.prepareNotices();
  }};
}
it("holds the booking message for the room and sends the room button, then the change buttons",async()=>{
  const f=online("booked");
  await f.prepareNotices();
  expect(Date.parse(String(f.lead("invite")[0].due_at))).toBeGreaterThan(Date.now()+120000);
  Object.assign(f.lead("invite")[0],{id:"invite",status:"pending"});
  await f.ready();
  expect(Date.parse(String(f.lead("invite")[0].due_at))).toBeLessThanOrEqual(Date.now());
  expect(f.lead("meet")).toHaveLength(0);
  f.db.tables.customer_agenda_notices=f.lead("invite").map(n=>({...n,attempts:0}));
  expect(await f.run()).toEqual({sent:1});
  const [body,change]=f.fetch.mock.calls.map(call=>JSON.parse(String(call[1].body)));
  expect(f.fetch.mock.calls.map(call=>String(call[0]).split("/send/")[1])).toEqual(["menu","menu"]);
  expect(body.text).toBe("Reunião\n📅 segunda-feira, 28/12, das 11:00 às 12:00.");
  expect(body.choices).toEqual([`Entrar na reunião|${room}`]);
  expect(change.text).toBe("Precisa mudar o horário?");
  expect(change.choices.map((c:string)=>c.split("|")[0])).toEqual(["Remarcar","Cancelar"]);
  expect(JSON.stringify([body,change])).not.toContain("Sair da lista");
  expect(f.db.tables.customer_agenda_notices[0].message_text).toContain(room);
});
it("never repeats the booking message when only the change buttons fail",async()=>{
  const f=online("booked",{google_meet_url:room});
  await f.prepareNotices();
  f.db.tables.customer_agenda_notices=f.lead("invite").map(n=>({...n,id:"invite",status:"pending",attempts:0}));
  f.fetch.mockResolvedValueOnce(new Response('{"id":"delivered"}')).mockRejectedValueOnce(new Error("timeout"));
  expect(await f.run()).toEqual({sent:1});
  expect(f.db.tables.customer_agenda_notices[0].status).toBe("sent");
});
it("keeps Remarcar and Cancelar in the booking message when there is no online room",async()=>{
  const f=online("booked",{google_meet:false,google_sync_status:null});
  await f.prepareNotices();
  f.db.tables.customer_agenda_notices=f.lead("invite").map(n=>({...n,id:"invite",status:"pending",attempts:0}));
  expect(await f.run()).toEqual({sent:1});
  expect(f.fetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(f.fetch.mock.calls[0][1].body)).choices.map((c:string)=>c.split("|")[0])).toEqual(["Remarcar","Cancelar"]);
});
it("sends the room separately only when the booking message already left without it",async()=>{
  const f=online("booked");
  await f.prepareNotices();
  Object.assign(f.lead("invite")[0],{status:"sent"});
  await f.ready();
  expect(f.lead("meet")).toHaveLength(1);
});
it("says the meeting moved, and does not wait when there is no room to create",async()=>{
  const f=online("rescheduled",{google_meet:false,google_sync_status:null});
  await f.prepareNotices();
  expect(f.lead("invite")[0].message_text).toBe("Reunião\n📅 Remarcado para segunda-feira, 28/12, das 11:00 às 12:00. Desconsidere o horário anterior.");
  expect(Date.parse(String(f.lead("invite")[0].due_at))).toBeLessThanOrEqual(Date.now());
});
it("does not schedule a delayed reminder when booking at the last minute",async()=>{
  const f=agenda("lead","5511888888888");
  Object.assign(f.db.tables.customer_agenda_bookings[0],{scheduled_at:new Date().toISOString(),ends_at:new Date(Date.now()+3600000).toISOString(),starts_at:new Date(Date.now()+600000).toISOString()});
  f.db.tables.customer_agenda_events=[{id:"event",organization_id:"org",booking_id:"booking",version:1,event_type:"booked",notices_prepared_at:null}];
  f.db.tables.customer_agenda_notices=[];
  await f.prepareNotices();
  expect(f.db.tables.customer_agenda_notices.map(n=>n.kind)).toEqual(["invite","event:booked","outcome"]);
});
it("attaches the verified meeting URL to both reminders and never gives the professional the client's buttons",async()=>{
  for(const side of ["responsible","lead"]){
    const f=agenda(side);
    Object.assign(f.db.tables.customer_agenda_bookings[0],{google_meet_url:"https://meet.google.com/abc-defg-hij",confirmed_at:null});
    if(side==="lead") f.db.tables.customer_agenda_bookings[0].confirmed_at="yes";
    expect(await f.run()).toEqual({sent:1});
    const body=JSON.parse(String(f.fetch.mock.calls[0][1].body));
    expect(body.text).toContain("https://meet.google.com/abc-defg-hij");
    expect(JSON.stringify(body)).not.toContain("agenda-action:");
  }
});
it("queues separate lead and responsible cancellation notices once, even after the panel disables scheduling",async()=>{
  const f=agenda();
  Object.assign(f.db.tables.customer_agenda_bookings[0],{status:"cancelled",version:2,appointment_context:{item_title:"Apartamento correto"}});
  Object.assign(f.db.tables.customer_agenda_settings[0],{enabled:false,timezone:"America/Sao_Paulo"});
  f.db.tables.customer_agenda_events=[{id:"event",organization_id:"org",booking_id:"booking",version:2,event_type:"cancel",notices_prepared_at:null}];
  await f.prepareNotices(); await f.prepareNotices();
  const notices=f.db.tables.customer_agenda_notices.filter(n=>n.kind==="event:cancel");
  expect(notices).toHaveLength(2);expect(notices.map(n=>n.audience).sort()).toEqual(["lead","responsible"]);
  for(const notice of notices){expect(notice.booking_version).toBe(2);expect(notice.message_text).toContain("Apartamento correto");}
});
it("includes and archives the unsubscribe action on lead reminders",async()=>{
  const f=agenda();expect(await f.run()).toEqual({sent:1});
  expect(f.fetch.mock.calls[0][0]).toMatch(/\/send\/menu$/);
  const body=JSON.parse(String(f.fetch.mock.calls[0][1].body));
  expect(body.choices).toEqual([`Sair da lista|${url}`]);
  expect(f.db.tables.conversation_messages[0].text_content).toBe(body.text);
});
it("does not send a reminder after the final consent check is denied",async()=>{
  const f=agenda();f.prepare.mockResolvedValue(null);expect(await f.run()).toEqual({sent:0});
  expect(f.fetch).not.toHaveBeenCalled();expect(f.db.tables.customer_agenda_notices[0]).toMatchObject({status:"skipped",reason:"lead_opted_out"});
});
it("does not attach a lead's unsubscribe link to responsible-human operational notices",async()=>{
  const f=agenda("responsible");expect(await f.run()).toEqual({sent:1});
  expect(f.prepare).not.toHaveBeenCalled();expect(String(f.fetch.mock.calls[0][1].body)).not.toContain("contato/preferencias");
});
it("respects cancellation of a processing reminder before the delivery claim",async()=>{
  const f=agenda();f.prepare.mockImplementation(async()=>{f.db.tables.customer_agenda_notices[0].status="skipped";return url;});
  expect(await f.run()).toEqual({sent:0});expect(f.fetch).not.toHaveBeenCalled();
});

it("records exit even on duplicate webhooks, scoped to the sending lead and independent of an agent",async()=>{
  const base=commerceDatabase({leads:[{id:"lead",organization_id:"org",phone_number:"5511999999999"},{id:"other",organization_id:"foreign",phone_number:"5511999999999"}],whatsapp_instances:[{id:"instance",organization_id:"org",provider_instance_id:"provider",provider:"uazapi",status:"connected"}],whatsapp_webhook_events:[{id:"event",provider:"uazapi",provider_message_id:"reply"}]});
  const client={rpc:async()=>({data:"allowed",error:null}),from:(table:string)=>{
    const q=base.client.from(table);
    if(table==="whatsapp_webhook_events")q.insert=()=>({select:()=>({single:async()=>({error:{code:"23505"},data:null})})}) as never;
    return q;
  }};
  const optOut=vi.fn(async()=>{});
  const service=serverModuleHarness<typeof import("../src/lib/whatsapp/webhook-ingest")>("src/lib/whatsapp/webhook-ingest.ts",{
    "node:crypto":{createHash},"@/lib/automations/lead-contact-preferences":{optOutLeadContact:optOut},"@/lib/automations/lead-contact-message":messages,
    "./lead-avatar-sync":{readLeadProfileImageUrl:()=>null},
  });
  const input={client:client as never,eventType:"messages",requestUrl:"https://fixture.invalid/webhook?instanceId=provider",headers:new Headers(),payload:{message:{id:"reply",fromMe:false,chatid:"5511999999999@s.whatsapp.net",text:"sair_da_lista"}}};
  const result=await service.ingestUazapiWebhook(input);
  expect(result.status).toBe("duplicate");expect(optOut).toHaveBeenCalledExactlyOnceWith(client,"org","lead","whatsapp_agent");
  optOut.mockRejectedValue(new Error("database offline"));
  await expect(service.ingestUazapiWebhook(input)).rejects.toThrow("database offline");
});

function meeting(metadata:Record<string,unknown>={}) {
  const db=commerceDatabase({
    leads:[{id:"lead",organization_id:"org",phone_number:"5511999999999",status:"active",metadata}],
    custom_software_requests:[{id:"request",organization_id:"org",lead_id:"lead",conversation_id:"conversation",slot_id:"slot",status:"booked"}],
    custom_software_meeting_slots:[{id:"slot",status:"booked",starts_at:new Date(Date.now()+3600000).toISOString()}],
    conversations:[{id:"conversation",organization_id:"org",lead_id:"lead",whatsapp_instance_id:"instance"}],
    whatsapp_instances:[{id:"instance",organization_id:"org",status:"connected",instance_token_encrypted:"credential",metadata:{platform_whatsapp:true}}],
    custom_software_meeting_notices:[{id:"notice",request_id:"request",slot_id:"slot",state:"claimed"}],
  });
  let claimed=false;
  const client={...db.client,rpc:async()=>{const data=claimed?null:db.tables.custom_software_meeting_notices[0];claimed=true;return{error:null,data};}};
  const prepare=vi.fn(async():Promise<string|null>=>url),fetch=vi.fn(async(...args:[string,RequestInit])=>{void args;return new Response('{"id":"delivered"}');});
  const service=serverModuleHarness<typeof import("../src/lib/whatsapp/custom-meeting-reminders")>("src/lib/whatsapp/custom-meeting-reminders.ts",{
    "@/lib/automations/lead-contact-preferences":{prepareLeadContact:prepare},"@/lib/automations/lead-contact-message":messages,
    "./uazapi-credentials":{loadUazapiCredentials:async()=>({baseUrl:"https://provider.invalid"})},
    "@/lib/security/credentials-crypto":{decryptCredentialValue:()=>"test"},"@/lib/billing/contract-access":{getContractAccess:async()=>({allowed:true})},
  },[],{fetch});
  return {db,prepare,fetch,run:()=>service.processCustomMeetingReminders(client as never)};
}
it("includes the exit link and button in custom meeting reminders",async()=>{
  const f=meeting();expect(await f.run()).toEqual({sent:1});
  const body=JSON.parse(String(f.fetch.mock.calls[0][1].body));expect(body.choices).toEqual([`Sair da lista|${url}`]);
  expect(f.db.tables.conversation_messages[0].text_content).toBe(body.text);
});
it("honors legacy nested opt-out on custom meetings",async()=>{
  const f=meeting({opt_out:{requested_at:new Date().toISOString()}});
  expect(await f.run()).toEqual({sent:0});expect(f.fetch).not.toHaveBeenCalled();
  expect(f.db.tables.custom_software_meeting_notices[0].state).toBe("cancelled");
});
it("honors the final shared preference on custom meetings",async()=>{
  const f=meeting();f.prepare.mockResolvedValue(null);
  expect(await f.run()).toEqual({sent:0});expect(f.fetch).not.toHaveBeenCalled();
  expect(f.db.tables.custom_software_meeting_notices[0].state).toBe("cancelled");
});

it("asks a day before whether the customer is coming, with the three choices and no exit button",async()=>{
  const f=agenda(), start=new Date(Date.now()+5*86400000);start.setUTCHours(17,0,0,0);
  f.db.tables.customer_agenda_settings=[{organization_id:"org",enabled:true,timezone:"America/Sao_Paulo",presence_hours:24}];
  f.db.tables.customer_agenda_resources=[{id:"resource",organization_id:"org",name:"Ana",service_name:"Corte"}];
  Object.assign(f.db.tables.customer_agenda_bookings[0],{confirmed_at:null,scheduled_at:new Date().toISOString(),starts_at:start.toISOString(),ends_at:new Date(+start+3600000).toISOString()});
  f.db.tables.customer_agenda_events=[{id:"event",organization_id:"org",booking_id:"booking",version:1,event_type:"booked",notices_prepared_at:null}];
  f.db.tables.customer_agenda_notices=[];
  await f.prepareNotices();
  const ask=f.db.tables.customer_agenda_notices.filter(n=>n.kind==="presence");
  expect(ask).toHaveLength(1);
  expect(ask[0]).toMatchObject({audience:"lead",due_at:new Date(+start-86400000).toISOString()});
  expect(ask[0].message_text).toMatch(/^Corte\n📅 .+, às 14:00\.\nPosso confirmar sua presença\?$/);
  f.db.tables.customer_agenda_notices=[{...ask[0],id:"ask",status:"pending",attempts:0,due_at:new Date(Date.now()-1000).toISOString()}];
  expect(await f.run()).toEqual({sent:1});
  const body=JSON.parse(String(f.fetch.mock.calls[0][1].body));
  expect(body.choices.map((c:string)=>c.split("|")[0])).toEqual(["Confirmar","Remarcar","Cancelar"]);
  expect(JSON.stringify(body)).not.toContain("preferencias");
});
it("does not ask who already confirmed, nor when the company switched it off",async()=>{
  for(const [booking,hours] of [[{confirmed_at:"confirmed"},24],[{confirmed_at:null},0]] as const){
    const f=agenda();
    f.db.tables.customer_agenda_settings=[{organization_id:"org",enabled:true,timezone:"America/Sao_Paulo",presence_hours:hours}];
    Object.assign(f.db.tables.customer_agenda_bookings[0],booking);
    f.db.tables.customer_agenda_notices[0].kind="presence";
    expect(await f.run()).toEqual({sent:0});
    expect(f.db.tables.customer_agenda_notices[0].status).toBe("skipped");
  }
});
it("sends the company's fixed video room as the button of the booking message",async()=>{
  const f=online("booked",{google_meet:false,google_sync_status:null,confirmed_at:null,appointment_context:{service_name:"Reunião",location_url:"https://us02web.zoom.us/j/123"}});
  await f.prepareNotices();
  f.db.tables.customer_agenda_notices=f.lead("invite").map(n=>({...n,id:"invite",status:"pending",attempts:0,due_at:new Date(Date.now()-1000).toISOString()}));
  expect(await f.run()).toEqual({sent:1});
  const [body,change]=f.fetch.mock.calls.map(call=>JSON.parse(String(call[1].body)));
  expect(body.choices).toEqual(["Entrar na reunião|https://us02web.zoom.us/j/123"]);
  expect(change.choices.map((c:string)=>c.split("|")[0])).toContain("Remarcar");
});
