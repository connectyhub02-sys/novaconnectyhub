import type { NextRequest } from "next/server";
import { GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { setCatalogProductVisibility } from "@/lib/connectyhub-api/catalog";
import { catalogRoute } from "@/lib/connectyhub-api/catalog-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  return catalogRoute(request, "write", (auth, instanceId, body) => {
    if (typeof body.visible !== "boolean") throw new GatewayHttpError(422, "missing_visible", "Informe visible: true (mostrar) ou false (ocultar).");
    return setCatalogProductVisibility(auth, instanceId, productId, body.visible);
  });
}
