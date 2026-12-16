import { guardMetaOperation, metaInput, metaReplay, metaRoute, readMetaJson } from "@/lib/connectyhub-api/meta-guard";
import { deleteCatalogItems } from "@/lib/meta/catalog";
import { parseRetailerIds } from "@/lib/meta/catalog-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ catalogId: string }> };

/** Removes products by retailer id. */
export function POST(request: Request, ctx: Context) {
  return metaRoute(async (track) => {
    const { catalogId } = await ctx.params;
    const body = await readMetaJson(request);
    const retailerIds = metaInput(() => parseRetailerIds(body.ids));
    const context = track(await guardMetaOperation(request, { family: "catalog", scope: "meta:catalog:write", operation: "catalogs.items.delete", assetId: catalogId, write: true, body }));
    const replay = metaReplay(context);
    if (replay) return { body: replay };
    return { body: await deleteCatalogItems(context.auth.client, { organizationId: context.auth.apiClient.organization_id, catalogId, retailerIds, apiClientId: context.auth.apiClient.id }), status: 202 };
  });
}
