import { createHash } from "node:crypto";
import { GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { guardMetaOperation, metaReplay, metaRoute } from "@/lib/connectyhub-api/meta-guard";
import { publishingMediaLimit, uploadPublishingMedia } from "@/lib/connectyhub-api/meta-publishing-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uploads an image or MP4 (multipart field "file", up to 100 MB) to use in POST /publishing/posts. */
export function POST(request: Request) {
  return metaRoute(async (track) => {
    if (Number(request.headers.get("content-length")) > publishingMediaLimit + 1024 * 1024) throw new GatewayHttpError(413, "payload_too_large", "Envie até 100 MB por arquivo.");
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new GatewayHttpError(400, "invalid_request", "Envie o campo file (imagem ou vídeo MP4).");
    if (file.size > publishingMediaLimit) throw new GatewayHttpError(413, "payload_too_large", "Envie até 100 MB por arquivo.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const digest = createHash("sha256").update(bytes).digest("hex");
    const context = track(await guardMetaOperation(request, { family: "publishing", scope: "meta:publish", operation: "publishing.media.upload", write: true, body: { file: digest, name: file.name, type: file.type } }));
    const replay = metaReplay(context);
    if (replay) return { body: replay };
    return { body: await uploadPublishingMedia(context, { name: file.name, type: file.type, bytes }), status: 201 };
  });
}
