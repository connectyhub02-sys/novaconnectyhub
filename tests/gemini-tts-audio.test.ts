import { describe, expect, it } from "vitest";
import { geminiTtsPcm, isTranscriptOnlyGeminiTts } from "../src/lib/gemini/tts-audio";

function wav(pcm: Buffer, rate = 24000, channels = 1, bits = 16) {
  const h = Buffer.alloc(44);
  h.write("RIFF"); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * channels * bits / 8, 28); h.writeUInt16LE(channels * bits / 8, 32); h.writeUInt16LE(bits, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

describe("Gemini TTS audio across generations", () => {
  const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0]);
  it("keeps raw PCM from 2.5/3.1 voices", () => {
    expect(geminiTtsPcm("audio/l16; rate=24000; channels=1", pcm).equals(pcm)).toBe(true);
  });
  it("unwraps the WAV returned by 3.8 voices so only one header is added later", () => {
    expect(geminiTtsPcm("audio/wav", wav(pcm)).equals(pcm)).toBe(true);
    expect(geminiTtsPcm(null, wav(pcm)).equals(pcm)).toBe(true);
  });
  it("refuses other rates and codecs instead of producing corrupt audio", () => {
    expect(() => geminiTtsPcm("audio/wav", wav(pcm, 16000))).toThrow();
    expect(() => geminiTtsPcm("audio/l16; rate=16000", pcm)).toThrow();
  });
  it("sends only the transcript to 3.8 voices, which read instructions aloud", () => {
    expect(isTranscriptOnlyGeminiTts("gemini-3.8-flash-tts")).toBe(true);
    expect(isTranscriptOnlyGeminiTts("gemini-3.8-flash-lite-tts")).toBe(true);
    expect(isTranscriptOnlyGeminiTts("gemini-3.1-flash-tts-preview")).toBe(false);
    expect(isTranscriptOnlyGeminiTts("models/gemini-2.5-pro-preview-tts")).toBe(false);
  });
});
