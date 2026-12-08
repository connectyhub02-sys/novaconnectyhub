import {limitedOfficialBody} from "@/lib/connectyhub-api/official-request";
import {createHash,createHmac} from "node:crypto";
import {authenticateGatewayRequest,GatewayHttpError} from "@/lib/connectyhub-api/gateway";
import {officialApiActor,officialApiConnection} from "@/lib/connectyhub-api/official";
import {officialIdempotency} from "@/lib/connectyhub-api/official-policy";
import {storeTemplateImage} from "@/lib/meta/template-media";
import {uploadOfficialMedia} from "@/lib/meta/whatsapp-media";
export const runtime="nodejs";
export async function POST(request:Request) {
 try {
  const auth=await authenticateGatewayRequest(request,["whatsapp:media:write"]);
  const key=officialIdempotency(request.headers.get("idempotency-key"));
  const size=Number(request.headers.get("content-length"));
  if(!size || size>17*1024*1024) throw new GatewayHttpError(413,"upload_size_required","Envie Content-Length e arquivo de até 16 MB (imagem: 5 MB).");
  const bytes=await limitedOfficialBody(request,17*1024*1024);
  const form=await new Response(bytes,{headers:{"Content-Type":request.headers.get("content-type")||""}}).formData(),file=form.get("file"),purpose=form.get("purpose")||"message";
  if(!(file instanceof File) || file.size>16*1024*1024 || !["message","template"].includes(String(purpose))) throw new GatewayHttpError(400,"invalid_file","Informe file e purpose: message ou template.");
  const connection=await officialApiConnection(auth,form.get("connection_id"));
  const secret=process.env.CREDENTIAL_ENCRYPTION_KEY;if(!secret)throw new Error("Cofre indisponível.");
  const digest=createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex");
  const hash=createHmac("sha256",secret).update(JSON.stringify([connection.phone_number_id,purpose,file.name,file.type,digest])).digest("hex");
  const claimed=await auth.client.rpc("claim_official_api_operation",{p_client:auth.apiClient.id,p_key:auth.apiKey.id,p_org:auth.apiClient.organization_id,p_phone:connection.phone_number_id,p_operation:"media",p_idempotency:key,p_hash:hash});
  if(claimed.error)throw new GatewayHttpError(409,"upload_not_claimed","Confira os limites e a chave de idempotência.");
  const op=claimed.data;
  if(op.replay)return Response.json(op.result??{id:op.id,status:op.status});
  try{
   await officialApiConnection(await authenticateGatewayRequest(request,["whatsapp:media:write"]),connection.phone_number_id);
   const media=purpose==="template"?await storeTemplateImage(auth.client,connection,await officialApiActor(auth),file):await uploadOfficialMedia(auth.client,connection,file);
   const result={id:op.id,status:"uploaded",purpose,media};
   const saved=await auth.client.from("connectyhub_official_api_operations").update({status:"uploaded",result}).eq("id",op.id);
   if(saved.error)throw new Error("Resultado não registrado.");
   return Response.json(result);
  }catch{
   const result={id:op.id,status:"uncertain",error:{code:"upload_unconfirmed",message:"Upload não confirmado. Não repita automaticamente."}};
   await auth.client.from("connectyhub_official_api_operations").update({status:"uncertain",result}).eq("id",op.id);
   return Response.json(result,{status:422});
  }
 }catch(error){return Response.json({error:{code:error instanceof GatewayHttpError?error.code:"upload_failed",message:error instanceof GatewayHttpError?error.message:"Não foi possível enviar o arquivo."}},{status:error instanceof GatewayHttpError?error.status:400});}
}
