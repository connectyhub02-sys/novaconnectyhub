import { GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { guardMetaOperation, metaRoute } from "@/lib/connectyhub-api/meta-guard";
import { catalogBatchStatus } from "@/lib/meta/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ catalogId: string; batchId: string }> };

export function GET(request: Request, ctx: Context) {
  return metaRoute(async (track) => {
    const { catalogId, batchId } = await ctx.params;
    if (!/^[0-9a-f-]{36}$/i.test(batchId)) throw new GatewayHttpError(404, "batch_not_found", "Lote não encontrado.");
    const context = track(await guardMetaOperation(request, { family: "catalog", scope: "meta:read", operation: "catalogs.batches.get", assetId: catalogId, write: false }));
    return { body: await catalogBatchStatus(context.auth.client, { organizationId: context.auth.apiClient.organization_id, batchId, catalogId }) };
  });
}
