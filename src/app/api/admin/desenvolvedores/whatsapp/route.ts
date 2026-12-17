import type {NextRequest} from "next/server";
import {developmentAccess} from "@/lib/development-access";
import {runGatewayAction} from "@/lib/connectyhub-api/workspace-action";

export async function POST(request: NextRequest) {
  const access=await developmentAccess(request);
  if (access instanceof Response) return access;
  const {client,org,w}=access;
  const {data:organization}=await client.from("organizations").select("id,name,slug,owner_id").eq("id",org).maybeSingle();
  if(!organization) return Response.json({error:{message:"Empresa indisponível."}},{status:404});
  const {data:owner}=await client.from("profiles").select("email").eq("id",organization.owner_id).maybeSingle();
  return runGatewayAction(request,{organization,userId:w.user.id,email:owner?.email??null,canManage:true});
}
