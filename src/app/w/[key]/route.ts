import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { lookupIpNetwork } from "@/lib/tracking/ip-geo";
import { readRequestVisitor, readVisitorCookies } from "@/lib/tracking/request-visitor";
import { detectSiteVisitorRobot } from "@/lib/tracking/site-visitors";
export const dynamic="force-dynamic";
type Context={params:Promise<{key:string}>};
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"};
const valid=(key:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key);
async function redirect(request:Request,context:Context,count:boolean){
  const {key}=await context.params;
  if(!valid(key))return new Response("Link não encontrado.",{status:404,headers});
  try{
    const client=createServiceClient(),who=readRequestVisitor(request.headers);
    const preview=/bot|crawler|spider|facebookexternalhit|whatsapp|preview/i.test(who.user_agent) || /prefetch|preview/i.test(request.headers.get("purpose")??request.headers.get("sec-purpose")??"") || Boolean(detectSiteVisitorRobot(who,lookupIpNetwork(who.ip_address)));
    // The same browser is one person, however many times it taps. The tap opens its file (cold lead) before the page does, even when the link leaves our sites.
    const browser=readVisitorCookies(request.headers,request.headers.get("x-forwarded-host")??request.headers.get("host")??""),counted=count&&!preview;
    let destination:string|null;
    if(counted){const {user_agent:_agent,...file}=who;void _agent;const r=await client.rpc("record_whatsapp_link_click",{p_link:key,p_visitor:createHash("sha256").update(`link:${browser.visitor}`).digest("hex"),p_device:who.os==="android"||who.os==="ios"?who.os:"computador",p_file:browser.refused?null:{...file,visitor_cookie_id:browser.visitor,session_cookie_id:browser.session,network_org:lookupIpNetwork(who.ip_address)?.organization??null}});if(r.error)throw r.error;destination=r.data;}
    else{const r=await client.from("whatsapp_outbound_links").select("target_url").eq("id",key).maybeSingle();if(r.error)throw r.error;destination=r.data?.target_url??null;}
    if(!destination)return new Response("Link não encontrado.",{status:404,headers});
    const url=new URL(destination);
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password)throw new Error("Invalid destination");
    const response=new Response(null,{status:302,headers:{...headers,Location:destination}});
    if(counted)for(const cookie of browser.cookies)response.headers.append("Set-Cookie",cookie);
    return response;
  }catch{return new Response("Não foi possível abrir este link. Tente novamente.",{status:503,headers});}
}
export const GET=(request:Request,context:Context)=>redirect(request,context,true);
export const HEAD=(request:Request,context:Context)=>redirect(request,context,false);
