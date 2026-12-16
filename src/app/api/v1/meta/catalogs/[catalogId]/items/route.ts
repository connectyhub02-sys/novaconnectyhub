import { guardMetaOperation, metaInput, metaReplay, metaRoute, readMetaJson } from "@/lib/connectyhub-api/meta-guard";
import { upsertCatalogItems } from "@/lib/meta/catalog";
import { parseCatalogItems } from "@/lib/meta/catalog-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ catalogId: string }> };

/** Creates or updates up to 1,000 products by retailer id; Meta applies the batch asynchronously. */
export function POST(request: Request, ctx: Context) {
  return metaRoute(async (track) => {
    const { catalogId } = await ctx.params;
    const body = await readMetaJson(request, 2_000_000);
    const items = metaInput(() => parseCatalogItems(body.items));
    const context = track(await guardMetaOperation(request, { family: "catalog", scope: "meta:catalog:write", operation: "catalogs.items.upsert", assetId: catalogId, write: true, body }));
    const replay = metaReplay(context);
    if (replay) return { body: replay };
    return { body: await upsertCatalogItems(context.auth.client, { organizationId: context.auth.apiClient.organization_id, catalogId, items, apiClientId: context.auth.apiClient.id }), status: 202 };
  });
}
