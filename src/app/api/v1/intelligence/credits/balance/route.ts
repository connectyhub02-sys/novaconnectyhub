import {apiAccess,errorResponse} from '@/lib/intelligence/access';
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
export async function GET(r:Request){try{const a=await apiAccess(r,'consultations:read');return Response.json(await getIntelligenceWalletSummary(a.organizationId,a.client));}catch(e){return errorResponse(e);}}
