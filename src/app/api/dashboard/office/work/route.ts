import {changeWork,officeScope,officeView} from "@/lib/client-os/work";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store",Vary:"Cookie"}});
export async function GET(req:Request){
  try{
    const scope=await officeScope(req);
    if(!scope)return reply({},403);
    return reply(await officeView(scope,new URL(req.url).searchParams.get("view")!=="tower"));
  }catch{return reply({},503)}
}
export async function POST(req:Request){
  if(!req.headers.get("content-type")?.startsWith("application/json")||req.headers.get("sec-fetch-site")==="cross-site")return reply({},403);
  try{
    const scope=await officeScope(req);
    if(!scope?.canManage)return reply({},403);
    const body=await req.json().catch(()=>null);
    const task=body&&await changeWork(scope,body);
    return task?reply(task):reply({},409);
  }catch{return reply({},503)}
}
