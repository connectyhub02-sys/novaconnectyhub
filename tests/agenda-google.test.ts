import { afterEach, expect, it, vi } from "vitest";
import {eventId, listBusy, overlapsGoogle, syncGoogleEvent} from "@/lib/automations/agenda-google-api";
import { commerceDatabase } from "./helpers/commerce-database";
import { syncDueCalendars } from "@/lib/automations/agenda-google";
vi.mock("@/lib/security/credentials-crypto",()=>({decryptCredentialValue:()=> "fixture"}));
vi.mock("@/lib/client-os/guided-oauth",()=>({loadGoogleGuidedOAuthConfig:async()=>({clientId:"test",clientSecret:"test"})}));
vi.mock("server-only",()=>({}));
afterEach(()=>{vi.unstubAllGlobals();});

const booking={id:"ba083e91-3273-4e03-a25f-3b64339e05da",status:"booked",google_meet:true,
  starts_at:"2027-04-18T16:00:00Z",ends_at:"2027-04-18T17:00:00Z"};
const url="https://meet.google.com/abc-defg-hij";
const event={id:eventId(booking.id),start:{dateTime:booking.starts_at},end:{dateTime:booking.ends_at},
  extendedProperties:{private:{connectyBooking:booking.id}}};
function google(...responses:(number|object)[]){
  const calls=vi.fn(async (path:string,init:RequestInit)=>{
    if(!path.startsWith("https://www.googleapis.com/calendar/v3/calendars/primary/events")||!init.signal) throw Error("unexpected calendar");
    const data=responses.shift();
    if(data===undefined) throw Error("unexpected request");
    return typeof data==="number"?new Response(null,{status:data}):Response.json(data);
  });
  vi.stubGlobal("fetch",calls);
  return calls.mock.calls;
}
it("isola contas, persiste o link e não repete um trabalho concluído",async()=>{
  const row={...booking,organization_id:"company",resource_id:"service",version:1,google_attempts:0,
    google_binding:"calendar",google_due_at:new Date(Date.now()-10000).toISOString()};
  const {client,tables}=commerceDatabase({
    customer_agenda_resources:[{organization_id:"company",id:"service",service_name:"Demonstração"}],
    customer_agenda_bookings:[row,{...row,id:"other",google_binding:"revoked"}],
    customer_agenda_google_connections:[{id:"calendar",organization_id:"company",resource_id:"service",refresh_encrypted:"fixture"},
      {id:"revoked",organization_id:"different",resource_id:"service",refresh_encrypted:"unreachable"}],
  });
  const fetcher=vi.fn(async(path:string,init:RequestInit)=>{
    if(path==="https://oauth2.googleapis.com/token") return Response.json({access_token:"test"});
    if(init.method==="GET") return new Response(null,{status:404});
    return Response.json({...event,hangoutLink:url});
  });
  vi.stubGlobal("fetch",fetcher);
  expect(await syncDueCalendars(client as never)).toEqual({synced:1,errors:0});
  expect(tables.customer_agenda_bookings[0]).toMatchObject({google_sync_status:"synced",google_meet_url:url,google_due_at:null});
  expect(tables.customer_agenda_bookings[1]).toMatchObject({google_sync_status:"failed",google_problem:"authorization",google_due_at:null});
  expect(await syncDueCalendars(client as never)).toEqual({synced:0,errors:0});
  expect(fetcher).toHaveBeenCalledTimes(3);
});
it("aguarda a sala sem criar outro evento ou convidar alguém duas vezes",async()=>{
  const calls=google(404,event,{...event,conferenceData:{entryPoints:[{entryPointType:"video",uri:url}]}});
  const b={...booking,google_invitee:"teste@example.org"};
  await expect(syncGoogleEvent("token",b,"Demonstração",1)).rejects.toThrow("meet_pending");
  expect(await syncGoogleEvent("token",b,"Demonstração",2)).toBe(url);
  expect(calls.map(c=>c[1].method)).toEqual(["GET","POST","GET"]);
  expect(calls[1][0]).toContain("conferenceDataVersion=1&sendUpdates=all");
  expect(JSON.parse(String(calls[1][1].body))).toMatchObject({id:event.id,visibility:"private",
    attendees:[{email:b.google_invitee}],conferenceData:{createRequest:{conferenceSolutionKey:{type:"hangoutsMeet"}}}});
});
it("solicita salas distintas para duas reservas, mesmo no mesmo serviço",async()=>{
  const next={...booking,id:"bb083e91-3273-4e03-a25f-3b64339e05da"};
  const calls=google(404,{hangoutLink:url},404,{hangoutLink:"https://meet.google.com/xyz-defg-abc"});
  const first=await syncGoogleEvent("token",booking,"Visita",1);
  expect(await syncGoogleEvent("token",next,"Visita",1)).not.toBe(first);
  const requests=calls.filter(c=>c[1].method==="POST").map(c=>JSON.parse(String(c[1].body)));
  expect(new Set(requests.map(r=>r.id)).size).toBe(2);
  expect(new Set(requests.map(r=>r.conferenceData.createRequest.requestId)).size).toBe(2);
});
it("presencial sem convite não solicita sala, não expõe o lead e não envia e-mail",async()=>{
  const calls=google(404,event);
  expect(await syncGoogleEvent("token",{...booking,google_meet:false},"Visita",1)).toBeNull();
  expect(calls[1][0]).toContain("sendUpdates=none");
  const payload=JSON.parse(String(calls[1][1].body));
  expect(payload.conferenceData).toBeUndefined();
  expect(payload.attendees).toBeUndefined();
  expect(payload.summary).toBe("Visita");
});
it("remarca no mesmo evento e tolera cancelamento repetido",async()=>{
  const calls=google({...event,start:{dateTime:"2027-04-16T12:00:00Z"}},{...event,hangoutLink:url},event,204,410);
  expect(await syncGoogleEvent("token",booking,"Visita",1)).toBe(url);
  const cancelled={...booking,status:"cancelled"};
  await syncGoogleEvent("token",cancelled,"Visita",1);
  await syncGoogleEvent("token",cancelled,"Visita",2);
  expect(calls.map(c=>c[1].method)).toEqual(["GET","PATCH","GET","DELETE","GET"]);
  expect(calls.every(c=>c[0].includes("/"+event.id))).toBe(true);
  expect(JSON.parse(String(calls[1][1].body))).toEqual({start:event.start,end:event.end});
});
it("recusa evento de terceiro, URL indevida e falhas sem vazar a resposta",async()=>{
  const calls=google({...event,extendedProperties:{}},{...event,hangoutLink:"https://meet.google.com.example.org/abc"},403,404,409);
  for(const code of ["external_change","meet_pending","permission","event_pending"])
    await expect(syncGoogleEvent("token",booking,"Atendimento",1)).rejects.toThrow(code);
  expect(calls.filter(c=>c[1].method!=="GET")).toHaveLength(1);
});
it("consulta todas as páginas, ignora o próprio evento na remarcação e respeita limites e dia inteiro",async()=>{
  const calls=google({items:[event,{...event,id:"b",status:"cancelled"},{...event,id:"c",transparency:"transparent"}],nextPageToken:"def"},
    {items:[{start:{date:"2027-04-17"},end:{date:"2027-04-18"}},{start:{dateTime:booking.ends_at},end:{dateTime:"2027-04-18T18:00:00Z"}}]},401);
  const busy=await listBusy("token","2027-04-16T12:00:00Z","2027-04-20T12:00:00Z",booking.id);
  expect(calls[1][0]).toContain("pageToken=def");
  expect(busy).toHaveLength(2);
  const from=Date.parse(booking.starts_at),until=Date.parse(booking.ends_at);
  expect(overlapsGoogle(busy,from,until,"2027-04-18","2027-04-18")).toBe(false);
  expect(overlapsGoogle(busy,from,until+1000,"2027-04-18","2027-04-18")).toBe(true);
  expect(overlapsGoogle(busy,from-86400000,until-86400000,"2027-04-17","2027-04-17")).toBe(true);
  await expect(listBusy("token",booking.starts_at,booking.ends_at)).rejects.toThrow("authorization");
});
