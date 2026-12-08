import {panelAccess,errorResponse} from '@/lib/intelligence/access';
import {getBatchExport,postBatch} from '@/lib/intelligence/batch-http';
export const runtime='nodejs';
export async function GET(r:Request){try{return await getBatchExport(r,await panelAccess());}catch(e){return errorResponse(e);}}
export async function POST(r:Request){try{return await postBatch(r,await panelAccess(r,true));}catch(e){return errorResponse(e);}}
