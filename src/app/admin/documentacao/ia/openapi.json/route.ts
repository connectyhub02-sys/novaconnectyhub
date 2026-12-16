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
import { NextResponse } from "next/server";
import { aiOpenApiSpec } from "@/lib/ai-api/openapi";



function download(){
  return NextResponse.json(aiOpenApiSpec, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="connectyhub-ia-openapi.json"',
    },
  });
}
