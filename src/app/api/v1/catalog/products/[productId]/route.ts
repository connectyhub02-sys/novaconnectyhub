import type { NextRequest } from "next/server";
import { deleteCatalogProduct, getCatalogProduct, updateCatalogProduct } from "@/lib/connectyhub-api/catalog";
import { catalogRoute } from "@/lib/connectyhub-api/catalog-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ productId: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  const { productId } = await params;
  return catalogRoute(request, "read", (auth, instanceId) => getCatalogProduct(auth, instanceId, productId));
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const { productId } = await params;
  return catalogRoute(request, "write", (auth, instanceId, body) => updateCatalogProduct(auth, instanceId, productId, body));
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { productId } = await params;
  return catalogRoute(request, "write", (auth, instanceId) => deleteCatalogProduct(auth, instanceId, productId));
}
