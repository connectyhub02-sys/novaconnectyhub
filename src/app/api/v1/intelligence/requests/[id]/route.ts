import {apiAccess,errorResponse} from '@/lib/intelligence/access';
import {requestResult} from '@/lib/intelligence/panel';
export async function GET(r:Request,c:{params:Promise<{id:string}>}){try{const a=await apiAccess(r,'consultations:read');return Response.json(await requestResult(a.organizationId,(await c.params).id,a.client));}catch(e){return errorResponse(e);}}
