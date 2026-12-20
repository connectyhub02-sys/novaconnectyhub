import { extendedEndpoint } from "@/lib/connectyhub-api/meta-extended";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request:Request) {
  return extendedEndpoint(request,"create_lead_form");
}
