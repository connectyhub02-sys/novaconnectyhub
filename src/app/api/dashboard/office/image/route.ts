import {officeScope} from "@/lib/client-os/work";
import {studioImage} from "@/lib/client-os/studio-image";
import {AiApiError} from "@/lib/ai-api/gateway";
export const maxDuration=120;
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
  if(!request.headers.get("content-type")?.startsWith("application/json")||request.headers.get("sec-fetch-site")==="cross-site")return reply({},403);
  if(Number(request.headers.get("content-length"))>2850000)return reply({},413);
  try{
    const scope=await officeScope(request);
    if(!scope?.canManage)return reply({},403);
    const body=await request.json();
    return reply(await studioImage(scope,body));
  }catch(e){
    if(e instanceof AiApiError)return reply({error:e.message,requestId:e.requestId},e.status);
    return reply({error:"Não foi possível confirmar o resultado. Confira o histórico de IA da empresa antes de repetir."},503);
  }
}
