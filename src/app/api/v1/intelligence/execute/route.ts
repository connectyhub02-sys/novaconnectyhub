import {apiAccess,readJson,errorResponse} from '@/lib/intelligence/access';
import {executeIntelligenceQuery} from '@/lib/intelligence/gateway';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{const a=await apiAccess(request,'consultations:execute');const b=await readJson(request);
return Response.json(await executeIntelligenceQuery({walletOrganizationId:a.organizationId,executorOrganizationId:a.organizationId,projectId:a.keyId,channel:'api',serviceCode:String(b.serviceCode),input:b.input as Record<string,unknown>,purpose:String(b.purpose??''),authorizationGranted:b.authorizationGranted===true,sandbox:b.sandbox===true,idempotencyKey:request.headers.get('idempotency-key')??undefined,maxCredits:typeof b.maxCredits==='number'?b.maxCredits:undefined,dailyLimit:a.maxCreditsPerDay,budgetScope:'key:'+a.keyId},a.client));}catch(e){return errorResponse(e);}}
