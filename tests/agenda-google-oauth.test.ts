import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { commerceDatabase } from "./helpers/commerce-database";
import { POST } from "@/app/api/dashboard/agenda/google/route";
import { finishCalendar } from "@/lib/automations/agenda-google-oauth";
import { calendarScope } from "@/lib/automations/agenda-google-api";

const mocks=vi.hoisted(()=>({workspace:vi.fn(),client:vi.fn(),exchange:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/admin/operation-workspace",()=>({getOperationWorkspace:mocks.workspace}));
vi.mock("@/lib/billing/trial",()=>({assertBillableAccess:vi.fn()}));
vi.mock("@/lib/security/credentials-crypto",()=>({encryptCredentialValue:()=>"encrypted"}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:mocks.client}));
vi.mock("@/lib/client-os/guided-oauth",()=>({
  loadGoogleGuidedOAuthConfig:async()=>({scopes:["other"]}),
  buildGoogleAuthorizationUrl:({state,config}:{state:string;config:{scopes:string[]}})=>
    "https://accounts.google.com/o/oauth2/v2/auth?state="+state+"&scope="+encodeURIComponent(config.scopes.join(" ")),
  exchangeGoogleAuthorizationCode:mocks.exchange,
  getAppBaseUrl:()=>"https://example.org",
}));

const session=(role="owner",id="user",office=true)=>({organization:{role,id:"org",planCode:office?"internal":"pro"},user:{id},profile:{isPlatformAdmin:office}});
const request=(resourceId="service",companyId="org",action="connect")=>POST(new NextRequest("https://example.org/api/dashboard/agenda/google",{
  method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,resourceId,companyId}),
}));
let db:ReturnType<typeof commerceDatabase>;
beforeEach(()=>{
  db=commerceDatabase({
    customer_agenda_settings:[{organization_id:"org",enabled:true}],
    customer_agenda_resources:[{id:"service",organization_id:"org",kind:"service",capacity:1},
      {id:"table",organization_id:"org",kind:"table",capacity:1},{id:"other",organization_id:"other",kind:"service",capacity:1}],
    customer_agenda_google_connections:[],customer_agenda_google_states:[],
  });
  mocks.workspace.mockResolvedValue(session());
  mocks.client.mockReturnValue({from:(name:string)=>{
    const q=db.client.from(name);
    // Simulate DELETE ... RETURNING on the one-use state row in this in-memory fixture.
    return Object.assign(q,{delete:()=>q.update({expires_at:"1970-01-01T00:00:00Z"})});
  }});
  mocks.exchange.mockResolvedValue({access_token:"short",refresh_token:"sensitive",scope:calendarScope});
  vi.stubGlobal("fetch",vi.fn(async(path:string)=>Response.json(path.includes("userinfo")
    ? {email:"host@example.org",verified_email:true}:{items:[]})));
});
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});

it("Contas conectadas limita a consulta da Agenda à empresa e ao perfil administrador",async()=>{
  db.tables.customer_agenda_google_connections.push(
    {organization_id:"org",resource_id:"service",account:"local@example.org"},
    {organization_id:"other",resource_id:"other",account:"other@example.org"},
  );
  const read=(company="org")=>request("service",company,"connections");
  const result=await read();
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toBe("no-store");
  const data=await result.json();
  expect(data.enabled).toBe(true);
  expect(data.connections.map((row:{account:string})=>row.account)).toEqual(["local@example.org"]);
  expect(data.resources.map((row:{id:string})=>row.id).sort()).toEqual(["service","table"]);
  expect((await read("other")).status).toBe(403);
  mocks.workspace.mockResolvedValue(session("member"));
  expect((await read()).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
  expect(db.tables.customer_agenda_google_states).toHaveLength(0);
});

it("não conecta o Google de clientes, só deixa desfazer uma ligação antiga",async()=>{
  mocks.workspace.mockResolvedValue(session("owner","user",false));
  for(const action of ["connect","connections","configure","retry"]) expect((await request("service","org",action)).status).toBe(403);
  expect(db.tables.customer_agenda_google_states).toHaveLength(0);
  expect((await request("service","org","disconnect")).status).not.toBe(403);
});

async function start(){
  const res=await request();
  expect(res.status).toBe(200);
  const url=new URL((await res.json()).url);
  expect(url.searchParams.get("scope")).toBe("openid email "+calendarScope);
  expect(url.searchParams.get("include_granted_scopes")).toBe("false");
  return url.searchParams.get("state")!;
}
async function outcome(state:string,code?:string){
  const response=await finishCalendar(state,code);
  return new URL(response.headers.get("location")!).searchParams.get("agendaGoogle");
}
it("restringe a autorização à empresa, ao proprietário ou administrador e aos serviços individuais",async()=>{
  expect((await request("table")).status).toBe(400);
  expect((await request("other")).status).toBe(404);
  expect((await request("service","other")).status).toBe(403);
  mocks.workspace.mockResolvedValue(session("member"));
  expect((await request()).status).toBe(403);
  expect(db.tables.customer_agenda_google_states).toHaveLength(0);
});
it("valida a sessão, consome o estado uma única vez e salva só a credencial protegida",async()=>{
  const state=await start();
  mocks.workspace.mockResolvedValue(session("admin","another"));
  expect(await outcome(state,"code")).toBe("error");
  mocks.workspace.mockResolvedValue(session());
  expect(await outcome(state,"code")).toBe("connected");
  expect(await outcome(state,"code")).toBe("error");
  expect(mocks.exchange).toHaveBeenCalledTimes(1);
  const rows=db.tables.customer_agenda_google_connections;
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({resource_id:"service",organization_id:"org",account:"host@example.org",refresh_encrypted:"encrypted"});
  expect(JSON.stringify(rows)).not.toContain("sensitive");
});
it("preserva as configurações quando a pessoa nega acesso ou escolhe outra conta",async()=>{
  const existing={id:"binding",organization_id:"org",resource_id:"service",account:"original@example.org",meet:true};
  db.tables.customer_agenda_google_connections.push({...existing});
  expect(await outcome(await start())).toBe("denied");
  expect(await outcome(await start(),"code")).toBe("account");
  expect(db.tables.customer_agenda_google_connections).toEqual([existing]);
});
it("não ativa uma conta sem permissão ou se a API do Google estiver indisponível",async()=>{
  mocks.exchange.mockResolvedValueOnce({scope:"email"});
  expect(await outcome(await start(),"code")).toBe("permission");
  vi.stubGlobal("fetch",async(path:string)=>path.includes("userinfo")
    ? Response.json({email:"host@example.org",verified_email:true}):new Response(null,{status:403}));
  expect(await outcome(await start(),"code")).toBe("permission");
  expect(db.tables.customer_agenda_google_connections).toHaveLength(0);
});
it('identifica API desativada sem salvar uma conexão',async()=>{
  vi.stubGlobal('fetch',async(path:string)=>path.includes('userinfo') ? Response.json({email:'host@example.org',verified_email:true}) : Response.json({error:{details:[{reason:'SERVICE_DISABLED'}]}},{status:403}));
  expect(await outcome(await start(),'code')).toBe('api_disabled');
  expect(db.tables.customer_agenda_google_connections).toHaveLength(0);
});
