import type { NextRequest } from "next/server";
import { createCatalogProduct, listCatalogProducts } from "@/lib/connectyhub-api/catalog";
import { catalogRoute } from "@/lib/connectyhub-api/catalog-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return catalogRoute(request, "read", (auth, instanceId) => listCatalogProducts(auth, instanceId));
}

export function POST(request: NextRequest) {
  return catalogRoute(request, "write", (auth, instanceId, body) => createCatalogProduct(auth, instanceId, body), 201);
}
