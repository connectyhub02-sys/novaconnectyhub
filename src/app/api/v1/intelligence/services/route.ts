import {INTELLIGENCE_SERVICES,INTELLIGENCE_PRICE_VERSION} from '@/lib/intelligence/catalog';
export function GET(){return Response.json({priceVersion:INTELLIGENCE_PRICE_VERSION,services:INTELLIGENCE_SERVICES.map(s=>({...s,endpointPath:'/api/v1/intelligence/execute'}))});}
