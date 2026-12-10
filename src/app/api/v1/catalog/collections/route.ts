import type { NextRequest } from "next/server";
import { createCatalogCollection, listCatalogCollections } from "@/lib/connectyhub-api/catalog";
import { catalogRoute } from "@/lib/connectyhub-api/catalog-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return catalogRoute(request, "read", (auth, instanceId) => listCatalogCollections(auth, instanceId));
}

export function POST(request: NextRequest) {
  return catalogRoute(request, "write", (auth, instanceId, body) => createCatalogCollection(auth, instanceId, body), 201);
}
