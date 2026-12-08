import {apiAccess,errorResponse} from '@/lib/intelligence/access';
import {getBatchExport,postBatch} from '@/lib/intelligence/batch-http';
export const runtime='nodejs';
export async function GET(r:Request){try{return await getBatchExport(r,await apiAccess(r,'consultations:read'));}catch(e){return errorResponse(e);}}
export async function POST(r:Request){try{return await postBatch(r,await apiAccess(r,'batches:write'));}catch(e){return errorResponse(e);}}
