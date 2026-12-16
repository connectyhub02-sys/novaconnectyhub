import { createServiceClient } from "@/lib/supabase/service";
import { codeFor,companyNumber,hash } from "@/lib/meta/private-whatsapp";
import { appendStoreHandoffCode } from "@/lib/push/store-handoff-code";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"};
const skip=()=>new Response(null,{status:204,headers});
export function HEAD(){return skip();}

export async function GET(request:Request,{params}:{params:Promise<{token:string}>}) {
  const {token}=await params;
  if(!/^[0-9a-f]{48}$/.test(token))return new Response(null,{status:404,headers});
  const purpose=["purpose","sec-purpose","x-purpose"].map(k=>request.headers.get(k)).join(" ");
  if(/prefetch|preview/i.test(purpose) || /facebookexternalhit|meta-external|Facebot|WhatsApp\/|bot\b|crawl|spider|preview|headless/i.test(request.headers.get("user-agent")??""))return skip();
  const {data,error}=await createServiceClient().rpc("open_private_whatsapp",{p_hash:hash(token)});
  if(error)return new Response("Tente novamente em instantes.",{status:503,headers});
  const phone=companyNumber(data?.phone);
  if(!phone || !["instagram_direct","facebook_messenger"].includes(data?.channel))
    return new Response("Link indisponível ou já usado. Peça outro na conversa original.",{status:410,headers});
  const channel=data.channel==="instagram_direct"?"Instagram":"Messenger";
  const url=new URL("https://wa.me/"+phone);
  url.searchParams.set("text",appendStoreHandoffCode("Olá! Vim do "+channel+" e quero continuar meu atendimento por aqui.",codeFor(token)));
  return new Response(null,{status:302,headers:{...headers,Location:url.href}});
}
