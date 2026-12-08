import { getCurrentWorkspace } from '@/lib/supabase/profile';
import { createServiceClient } from '@/lib/supabase/service';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { readJson,errorResponse,IntelligenceError } from '@/lib/intelligence/access';
import { previewFreeConsultation } from '@/lib/intelligence/free-preview';
export async function POST(request:Request){
 try{
  const workspace=await getCurrentWorkspace({allowRestricted:true});
  if(!workspace?.profile.isPlatformAdmin)throw new IntelligenceError('INTELLIGENCE_ADMIN_REQUIRED',403);
  if(!isSameOriginRequest(request))throw new IntelligenceError('INTELLIGENCE_ORIGIN_DENIED',403);
  const body=await readJson(request);
  if(!body.input||typeof body.input!=='object'||Array.isArray(body.input))throw new IntelligenceError('INTELLIGENCE_INPUT_INVALID');
  return Response.json(await previewFreeConsultation(String(body.serviceCode),body.input as Record<string,unknown>,workspace.user.id,createServiceClient()),{headers:{'Cache-Control':'no-store'}});
 }catch(error){return errorResponse(error);}
}
