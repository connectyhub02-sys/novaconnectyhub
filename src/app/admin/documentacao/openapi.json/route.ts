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
import { connectyhubOpenApiSpec } from "@/lib/connectyhub-api/openapi";

export const runtime = "nodejs";


function download(){
  return NextResponse.json(connectyhubOpenApiSpec, {
    headers: {
      "cache-control": "private, no-store",
    },
  });
}
