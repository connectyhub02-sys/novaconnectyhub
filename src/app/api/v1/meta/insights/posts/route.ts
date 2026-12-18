import { extendedEndpoint } from "@/lib/connectyhub-api/meta-extended";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request:Request) {
  return extendedEndpoint(request,"post_insights");
}
