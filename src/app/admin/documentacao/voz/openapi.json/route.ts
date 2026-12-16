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
import { voiceOpenApiSpec } from "@/lib/voice-api/openapi";



function download(){
  return Response.json(voiceOpenApiSpec, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="connectyhub-voz-openapi.json"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
