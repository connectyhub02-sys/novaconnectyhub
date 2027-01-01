import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

/** What the browser recorded, in the format WhatsApp plays as a voice message. */
export async function toVoiceNote(bytes: Uint8Array) {
  const folder = await mkdtemp(join(tmpdir(), "voice-note-"));
  try {
    const from = join(folder, "recorded"), to = join(folder, "note.ogg");
    await writeFile(from, bytes);
    await promisify(execFile)("ffmpeg", ["-v", "error", "-y", "-i", from, "-t", "600", "-vn", "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "32k", to], { timeout: 60_000 });
    return await readFile(to);
  } catch { throw new Error("Não foi possível preparar este áudio. Grave de novo."); }
  finally { await rm(folder, { recursive: true, force: true }); }
}
