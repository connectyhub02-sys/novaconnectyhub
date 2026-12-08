import {apiAccess,readJson,errorResponse} from '@/lib/intelligence/access';
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
import {getIntelligenceService,calculateIntelligenceQuote,INTELLIGENCE_PRICE_VERSION} from '@/lib/intelligence/catalog';
export async function POST(r:Request){try{const a=await apiAccess(r,'consultations:read');const b=await readJson(r);const s=getIntelligenceService(String(b.serviceCode));if(!s)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');const w=await getIntelligenceWalletSummary(a.organizationId,a.client);return Response.json({priceVersion:INTELLIGENCE_PRICE_VERSION,...calculateIntelligenceQuote(s,Number(b.quantity??1),w.discountPercent)});}catch(e){return errorResponse(e);}}
