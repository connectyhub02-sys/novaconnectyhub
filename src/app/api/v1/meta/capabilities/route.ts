import { NextResponse } from "next/server";
import { authenticateGatewayRequest, formatGatewayError } from "@/lib/connectyhub-api/gateway";
import { evaluateMetaCapabilities } from "@/lib/connectyhub-api/meta-capabilities";
import { loadMetaCapabilityInput } from "@/lib/connectyhub-api/meta-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** What this API project can use from Meta right now, with the reason and next step for the rest. */
export async function GET(request: Request) {
  try {
    const auth = await authenticateGatewayRequest(request, ["meta:read"]);
    const capabilities = evaluateMetaCapabilities(await loadMetaCapabilityInput(auth));
    return NextResponse.json(
      { data: capabilities, key_scopes: auth.apiKey.scopes ?? [], organization_id: auth.apiClient.organization_id, checked_at: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const formatted = formatGatewayError(error);
    return NextResponse.json(formatted.body, { status: formatted.status, headers: { "Cache-Control": "private, no-store" } });
  }
}
