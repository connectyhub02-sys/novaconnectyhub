import {isPanelReport} from '@/lib/intelligence/report-access';
import {customerService} from '@/lib/intelligence/catalog-presentation';
import {getConsultationCatalog} from '@/lib/intelligence/availability';
import {errorResponse} from '@/lib/intelligence/access';
export const dynamic='force-dynamic';
export async function GET(){try{const services=await getConsultationCatalog();return Response.json({priceVersion:services.map(s=>s.priceVersion).sort().at(-1),services:services.filter(s=>!isPanelReport(s.code)).map(customerService)},{headers:{'Cache-Control':'no-store'}});}catch(e){return errorResponse(e);}}
