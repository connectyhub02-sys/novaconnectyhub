import {INTELLIGENCE_PRICE_VERSION} from '@/lib/intelligence/catalog';
import {getConsultationCatalog} from '@/lib/intelligence/availability';
import {errorResponse} from '@/lib/intelligence/access';
export const dynamic='force-dynamic';
export async function GET(){try{return Response.json({priceVersion:INTELLIGENCE_PRICE_VERSION,services:await getConsultationCatalog()},{headers:{'Cache-Control':'no-store'}});}catch(e){return errorResponse(e);}}
