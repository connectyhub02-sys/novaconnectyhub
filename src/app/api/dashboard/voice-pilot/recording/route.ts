import { managesVoice, pilotScope } from "@/lib/voice-pilot/access";
import { openRecording } from "@/lib/voice-pilot/recordings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const plain = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

// Áudio da ligação: só para quem administra a empresa dona dela. Nunca há link público.
export async function GET(request: Request) {
  const scope = await pilotScope();
  if (!scope) return plain(404);
  const id = new URL(request.url).searchParams.get("call") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return plain(400);
  if (!(await managesVoice(scope))) return plain(403);
  const { data } = await scope.db.from("voice_call_recordings").select("object_key").match({ id, organization_id: scope.org, status: "ready" }).maybeSingle();
  if (!data?.object_key) return plain(404);
  const audio = await openRecording(scope.db, data.object_key).catch(() => null);
  if (!audio) return plain(503);
  const headers: Record<string, string> = { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store", "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff" };
  // O player pede trechos para poder avançar e voltar.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!range) return new Response(new Uint8Array(audio), { headers: { ...headers, "Content-Length": String(audio.length) } });
  const start = Number(range[1]), end = Math.min(audio.length - 1, range[2] ? Number(range[2]) : audio.length - 1);
  if (start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": "bytes */" + audio.length } });
  return new Response(new Uint8Array(audio.subarray(start, end + 1)), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${audio.length}`, "Content-Length": String(end - start + 1) } });
}
