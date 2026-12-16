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
import { renderAiGuide } from "@/lib/ai-api/guide";



function download(){
  return new Response(renderAiGuide(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="connectyhub-ia-guia.md"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
