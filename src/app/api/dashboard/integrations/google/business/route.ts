import { googleHubAccess } from "@/lib/google/hub-access";
import { organizationAnalyticsToken, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { businessAccounts, businessAvailable, businessLocations, businessReport, businessWrite } from "@/lib/google/business-profile";
import { scopeGranted } from "@/lib/google/services-policy";
import { GoogleServiceError } from "@/lib/google/services-http";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";

export const runtime="nodejs";
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
function failure(e:unknown) {
  if (e instanceof GoogleServiceError || e instanceof OrganizationAnalyticsError) return json({error:e.message},e.status);
  return json({error:"Não foi possível acessar o Perfil da Empresa. Confira a empresa selecionada e sua autorização."},statusForDashboardCompanyScopeError(e,503));
}
async function authorization(request:Request){
  const ctx=await googleHubAccess(request);
  if (!businessAvailable(ctx.platform)) return {state:"pending"} as const;
  const grant=await ctx.client.from("organization_integrations").select("status,scopes").eq("organization_id",ctx.organizationId).eq("provider_id","google-growth").maybeSingle();
  if(grant.error) throw new Error("grant unavailable");
  if(grant.data?.status!=="connected" || !scopeGranted(grant.data.scopes??[],"business.manage")) return {state:"authorize"} as const;
  return {state:"ready",ctx} as const;
}
async function getToken(ctx:Awaited<ReturnType<typeof googleHubAccess>>){
  const {token,integration}=await organizationAnalyticsToken(ctx.client,ctx.organizationId,null);
  if(!scopeGranted(integration.scopes??[],"business.manage")) throw new OrganizationAnalyticsError("Autorize o Perfil da Empresa.",403);
  return token;
}
export async function GET(request:Request){
  try{
    const auth=await authorization(request);
    const params=new URL(request.url).searchParams;
    if(auth.state!=="ready" || params.get("operation")==="status")return json({state:auth.state});
    const token=await getToken(auth.ctx);
    const account=params.get("account"),location=params.get("location");
    if(!account) return json({accounts:await businessAccounts(token)});
    if(!location) return json({locations:await businessLocations(token,account)});
    return json({report:await businessReport(token,account,location)});
  }catch(e){return failure(e);}
}
export async function POST(request:Request){
  if (!isSameOriginRequest(request) || !request.headers.get("content-type")?.startsWith("application/json")) return json({error:"Origem ou formato inválido."},403);
  const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:"google-business-profile",maxPayloadBytes:24000,rateLimit:{limit:12,windowMs:60000}});
  if(!guard.ok) return json({error:guard.message},guard.status);
  try{
    const raw=await request.text();
    if(Buffer.byteLength(raw)>24000)return json({error:"Texto muito longo."},413);
    let input;
    try { input=JSON.parse(raw); } catch { return json({error:"JSON inválido."},400); }
    if(!input||typeof input!=="object"||Array.isArray(input)||input.confirm!==true)return json({error:"Confirme a ação no painel."},400);
    const auth=await authorization(request);
    if(auth.state!=="ready")return json({error:"Autorização do Perfil da Empresa necessária."},403);
    return json(await businessWrite(await getToken(auth.ctx),input));
  }catch(e){return failure(e);}
}
