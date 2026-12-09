import {apiAccess,readJson,errorResponse} from '@/lib/intelligence/access';
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
import {calculateIntelligenceQuote} from '@/lib/intelligence/catalog';
import {getPricedConsultationService} from '@/lib/intelligence/commercial';
export async function POST(r:Request){try{const a=await apiAccess(r,'consultations:read');const b=await readJson(r);const s=await getPricedConsultationService(String(b.serviceCode),a.client);if(!s)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');const w=await getIntelligenceWalletSummary(a.organizationId,a.client);return Response.json({priceVersion:s.priceVersion,...calculateIntelligenceQuote(s,Number(b.quantity??1),w.serviceDiscounts[s.code]??0)});}catch(e){return errorResponse(e);}}
