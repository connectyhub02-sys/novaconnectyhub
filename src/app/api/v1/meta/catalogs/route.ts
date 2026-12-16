import { guardMetaOperation, metaRoute } from "@/lib/connectyhub-api/meta-guard";
import { listLinkedCatalogs } from "@/lib/meta/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Catalogs the company linked for the API. */
export function GET(request: Request) {
  return metaRoute(async (track) => {
    const context = track(await guardMetaOperation(request, { family: "catalog", scope: "meta:read", operation: "catalogs.list", write: false }));
    return { body: { data: await listLinkedCatalogs(context.auth.client, context.auth.apiClient.organization_id) } };
  });
}
