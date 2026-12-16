import { guardMetaOperation, metaRoute } from "@/lib/connectyhub-api/meta-guard";
import { listCatalogProducts } from "@/lib/meta/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ catalogId: string }> };

export function GET(request: Request, ctx: Context) {
  return metaRoute(async (track) => {
    const { catalogId } = await ctx.params;
    const context = track(await guardMetaOperation(request, { family: "catalog", scope: "meta:read", operation: "catalogs.products.list", assetId: catalogId, write: false }));
    const after = new URL(request.url).searchParams.get("after");
    return { body: await listCatalogProducts(context.auth.client, { organizationId: context.auth.apiClient.organization_id, catalogId, after }) };
  });
}
