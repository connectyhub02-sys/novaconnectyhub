import { NextResponse, type NextRequest } from "next/server";
import { completeMaxFile, maxFilePartBytes, openMaxFile, startMaxFile, writeMaxFilePart } from "@/lib/max-panel/files";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { boundedBytes } from "@/lib/social/media";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const maxDuration = 120;
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
/** The code comes from a signed request of Max and opens this single file. Receiving it changes nothing in the panel. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return json({ error: "Origem não autorizada." }, 403);
  const query = request.nextUrl.searchParams, part = query.get("action") === "part";
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: part ? "max-file-part" : "max-file", maxPayloadBytes: part ? maxFilePartBytes : 32000, rateLimit: { limit: 120, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    if (!request.body) throw Error("Requisição vazia.");
    const client = createServiceClient(), token = request.headers.get("x-upload-code");
    if (part) return json(await writeMaxFilePart(client, token, query.get("id"), Number(query.get("part")), await boundedBytes(request.body, maxFilePartBytes)));
    const body = JSON.parse((await boundedBytes(request.body, 32000)).toString()) as Record<string, unknown>;
    if (body.action === "open") return json(await openMaxFile(client, token));
    if (body.action === "start") return json(await startMaxFile(client, token, body));
    if (body.action === "complete") return json(await completeMaxFile(client, token, body.id));
    throw Error("Ação inválida.");
  } catch (e) { return json({ error: e instanceof Error && e.message.length < 300 ? e.message : "Não foi possível receber o arquivo." }, 422); }
}
