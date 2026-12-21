import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { loadInboxContext, readInboxPost, readInboxPosts } from "@/lib/meta/inbox-content";
import { safeSocialUrl } from "@/lib/meta/inbox-model";
import { uploadClientMetaOrganicMedia } from "@/lib/meta/organic-publishing";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error && e.message.length < 400 ? e.message : "Galeria indisponível." }, e instanceof AnalyticsAccessError ? e.status : 400);
const pageSize = 60;
type Row = { id: string; title: string | null; created_at: string; metadata: Record<string, unknown> | null };

/**
 * Ad gallery: the whole company library (uploads, AI images, imported posts) and the posts of its Instagram and
 * Facebook, carousels included. Choosing a post copies its files into the library, so every flow uses library ids.
 */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    const params = new URL(request.url).searchParams;
    const source = params.get("source") ?? "library";
    if (source === "instagram" || source === "facebook") {
      const ctx = await loadInboxContext(client, organizationId);
      const after = (params.get("after") ?? "").slice(0, 400);
      try {
        const { posts, after: next } = await readInboxPosts(ctx, source, after);
        return json({ posts: posts.filter(p => p.media.length).map(p => ({ id: p.id, caption: p.caption.slice(0, 160), timestamp: p.timestamp, media: p.media.slice(0, 10) })), after: next });
      } catch {
        return json({ posts: [], after: null, notice: source === "instagram" ? "Conecte o Instagram da empresa em Contas conectadas para ver as publicações." : "Conecte a Página do Facebook em Contas conectadas para ver as publicações." });
      }
    }
    const page = Math.max(0, Math.min(Number(params.get("page")) || 0, 200));
    const [rows, retention] = await Promise.all([
      client.from("content_pipeline_items").select("id,title,created_at,metadata").eq("scope", "organization").eq("organization_id", organizationId)
        .eq("content_type", "meta_organic_media").contains("metadata", { meta_organic_media: true })
        .order("created_at", { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1),
      client.from("social_media_retention").select("media_id").eq("organization_id", organizationId).neq("state", "available"),
    ]);
    if (rows.error || retention.error) throw Error("Não foi possível carregar a biblioteca.");
    const gone = new Set((retention.data ?? []).map(r => String(r.media_id)));
    const media = ((rows.data ?? []) as Row[]).filter(r => !r.metadata?.storage_removed_at && !gone.has(r.id)).map(r => ({
      id: r.id, fileName: String(r.metadata?.file_name ?? r.title ?? "mídia"), contentType: String(r.metadata?.content_type ?? "image/jpeg"),
      storageUrl: String(r.metadata?.storage_url ?? ""), source: typeof r.metadata?.source_network === "string" ? r.metadata.source_network : null, createdAt: r.created_at,
    })).filter(m => m.storageUrl.startsWith("https://"));
    return json({ media, more: (rows.data ?? []).length === pageSize });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
    const { client, organizationId, workspace } = await requireAdsManager(request);
    const body = await request.json().catch(() => null) as { network?: unknown; postId?: unknown } | null;
    const network = body?.network === "instagram" || body?.network === "facebook" ? body.network : null;
    const postId = typeof body?.postId === "string" ? body.postId : "";
    if (!network || !/^\d+(?:_\d+)?$/.test(postId)) throw Error("Escolha uma publicação da empresa.");
    // Already imported: reuse the library copies instead of storing the same files again.
    const existing = await client.from("content_pipeline_items").select("id,metadata").eq("organization_id", organizationId).eq("scope", "organization")
      .eq("content_type", "meta_organic_media").contains("metadata", { source_network: network, source_post_id: postId }).order("created_at", { ascending: true });
    if (existing.error) throw Error("Não foi possível conferir a biblioteca.");
    const ctx = await loadInboxContext(client, organizationId);
    const post = await readInboxPost(ctx, network, postId);
    const files = post.media.slice(0, 10);
    const ids: string[] = [];
    for (const [index, item] of files.entries()) {
      const found = (existing.data ?? []).find(r => (r.metadata as Record<string, unknown>)?.source_index === index && !(r.metadata as Record<string, unknown>)?.storage_removed_at);
      if (found) { ids.push(String(found.id)); continue; }
      const url = safeSocialUrl(item.url, true);
      if (!url) continue;
      const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(60000) });
      const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!response.ok || !["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(type) || Number(response.headers.get("content-length")) > 100 * 1024 * 1024) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      const media = await uploadClientMetaOrganicMedia({
        client, userId: workspace.user.id, organizationId, bytes, contentType: type, keepFile: true,
        fileName: `${network}-${postId}-${index + 1}.${type === "video/mp4" ? "mp4" : "jpg"}`, source: { network, postId, index },
      });
      ids.push(media.id);
    }
    if (!ids.length) throw Error("A Meta não liberou os arquivos desta publicação. Tente outra ou envie do computador.");
    const saved = await client.from("content_pipeline_items").select("id,title,created_at,metadata").in("id", ids).eq("organization_id", organizationId);
    if (saved.error) throw Error("Não foi possível ler a biblioteca.");
    const byId = new Map(((saved.data ?? []) as Row[]).map(r => [r.id, r]));
    return json({ media: ids.map(id => byId.get(id)).filter((r): r is Row => Boolean(r)).map(r => ({
      id: r.id, fileName: String(r.metadata?.file_name ?? r.title), contentType: String(r.metadata?.content_type ?? "image/jpeg"),
      storageUrl: String(r.metadata?.storage_url ?? ""), source: network, createdAt: r.created_at,
    })) });
  } catch (e) {
    return failure(e);
  }
}
