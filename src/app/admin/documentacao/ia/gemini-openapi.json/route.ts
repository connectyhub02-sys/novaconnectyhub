import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
export const dynamic='force-dynamic';
export async function GET() {
 const auth=await requirePlatformAdmin();
 if(auth instanceof Response)return auth;
 const file=await download();
 file.headers.set('Cache-Control','private, no-store');
 file.headers.set('X-Robots-Tag','noindex, nofollow');
 return file;
}
import {geminiOpenApiSpec} from '@/lib/ai-api/gemini-openapi';
function download(){return Response.json(geminiOpenApiSpec,{headers:{'Cache-Control':'private, no-store'}});}
