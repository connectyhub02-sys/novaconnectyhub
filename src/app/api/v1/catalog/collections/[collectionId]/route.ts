import type { NextRequest } from "next/server";
import { deleteCatalogCollection, updateCatalogCollection } from "@/lib/connectyhub-api/catalog";
import { catalogRoute } from "@/lib/connectyhub-api/catalog-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ collectionId: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const { collectionId } = await params;
  return catalogRoute(request, "write", (auth, instanceId, body) => updateCatalogCollection(auth, instanceId, collectionId, body));
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { collectionId } = await params;
  return catalogRoute(request, "write", (auth, instanceId) => deleteCatalogCollection(auth, instanceId, collectionId));
}
