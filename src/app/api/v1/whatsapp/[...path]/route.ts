import {officialApiRequest} from "@/lib/connectyhub-api/official";
import {GatewayHttpError} from "@/lib/connectyhub-api/gateway";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function handle(request:Request,{params}:{params:Promise<{path:string[]}>}) {
 try {const data=await officialApiRequest(request,(await params).path.join("/"));return Response.json(data,{status:"error" in data?422:200});}
 catch(error){return Response.json({error:{code:error instanceof GatewayHttpError?error.code:"invalid_request",message:error instanceof GatewayHttpError?error.message:"Revise os campos, a conexão e a configuração da API oficial."}},{status:error instanceof GatewayHttpError?error.status:400});}
}
export {handle as GET,handle as POST};
