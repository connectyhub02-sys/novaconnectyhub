import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { authenticateGatewayRequest, formatGatewayError, type GatewayAuthContext } from "@/lib/connectyhub-api/gateway";
import { readJson } from "@/lib/connectyhub-api/request";

import type { CatalogProductInput } from "@/lib/connectyhub-api/catalog-shape";

export type CatalogRouteBody = Record<string, unknown> & CatalogProductInput & {
  instanceId?: unknown;
  productIds?: unknown;
  addProductIds?: unknown;
  removeProductIds?: unknown;
  visible?: unknown;
};

/** Reads need instances:read; changes to the catalog need instances:write. */
export async function catalogRoute(
  request: NextRequest,
  access: "read" | "write",
  run: (auth: GatewayAuthContext, instanceId: string, body: CatalogRouteBody) => Promise<unknown>,
  status = 200,
) {
  try {
    const auth = await authenticateGatewayRequest(request, [access === "read" ? "instances:read" : "instances:write"]);
    const body = (["GET", "DELETE"].includes(request.method) ? null : await readJson<CatalogRouteBody>(request)) ?? {};
    const instanceId = (typeof body.instanceId === "string" && body.instanceId.trim()) || request.nextUrl.searchParams.get("instanceId") || "";
    return NextResponse.json(await run(auth, instanceId, body), { status });
  } catch (error) {
    const formatted = formatGatewayError(error);
    return NextResponse.json(formatted.body, { status: formatted.status });
  }
}
