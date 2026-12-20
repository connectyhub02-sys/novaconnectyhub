/**
 * Gemini TTS output differs by generation (checked against the API on 20/12/2026):
 * - 2.5 and 3.1 return raw mono 16-bit PCM at 24 kHz (`audio/l16; rate=24000`);
 * - 3.8 returns a complete WAV file (`audio/wav`, RIFF header) with the same PCM.
 * Callers keep one path: always reduce to PCM, then wrap a single WAV header.
 */
export const geminiTtsSampleRate = 24000;

/** 3.8+ TTS reads every word of the text, so instructions must not be sent with the transcript. */
export function isTranscriptOnlyGeminiTts(modelId: string) {
  return !/^gemini-(?:2\.5|3\.1)-/.test(modelId.trim().replace(/^models\//, ""));
}

export function geminiTtsPcm(mimeType: string | null | undefined, bytes: Uint8Array): Buffer {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const mime = (mimeType ?? "").toLowerCase().replace(/\s/g, "");
  const isWav = mime.startsWith("audio/wav") || mime.startsWith("audio/x-wav")
    || (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE");
  if (!isWav) {
    if (mime && !/^audio\/l16;(?:codec=pcm;)?rate=24000(?:;channels=1)?$/.test(mime)) throw new Error("Formato de voz inesperado.");
    return buffer;
  }
  let offset = 12;
  let format: { channels: number; rate: number; bits: number; codec: number } | null = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === "fmt " && size >= 16 && start + 16 <= buffer.length) {
      format = { codec: buffer.readUInt16LE(start), channels: buffer.readUInt16LE(start + 2), rate: buffer.readUInt32LE(start + 4), bits: buffer.readUInt16LE(start + 14) };
    } else if (id === "data") {
      if (!format || format.codec !== 1 || format.channels !== 1 || format.rate !== geminiTtsSampleRate || format.bits !== 16) {
        throw new Error("Formato de voz inesperado.");
      }
      // Streaming-style WAVs may carry a placeholder size; read to the end then.
      const end = size > 0 && start + size <= buffer.length ? start + size : buffer.length;
      const pcm = buffer.subarray(start, end - ((end - start) % 2));
      if (!pcm.length) throw new Error("Áudio incompleto.");
      return pcm;
    }
    offset = start + size + (size % 2);
  }
  throw new Error("Áudio incompleto.");
}
