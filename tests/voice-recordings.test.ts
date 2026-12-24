import { afterEach, beforeEach, expect, it, vi } from "vitest";
process.env.CREDENTIAL_ENCRYPTION_KEY = "chave-de-teste";
vi.mock("server-only", () => ({}));
const s = vi.hoisted(() => ({ files: new Map<string, Uint8Array>(), scope: vi.fn(), manages: vi.fn() }));
vi.mock("@/lib/storage/r2", () => ({
  loadR2Config: async () => ({ ok: true, config: {} }),
  putR2Object: async (_c: unknown, key: string, body: Uint8Array) => { s.files.set(key, body); return { ok: true }; },
  deleteR2Object: async (_c: unknown, key: string) => { s.files.delete(key); return { ok: true }; },
}));
vi.mock("@/lib/storage/r2-multipart", () => ({ r2Request: async (_c: unknown, key: string) => s.files.has(key) ? new Response(new Uint8Array(s.files.get(key)!)) : new Response(null, { status: 404 }) }));
vi.mock("@/lib/elevenlabs/credentials", () => ({ loadElevenLabsCredentials: async () => ({ apiKey: "k" }) }));
vi.mock("@/lib/gemini/credentials", () => ({ loadGeminiCredentials: async () => ({ apiKey: "k", model: "m" }) }));
vi.mock("@/lib/billing/gemini-metering", () => ({ meterGeminiGenerationUsage: async () => ({}) }));
vi.mock("@/lib/voice-pilot/access", () => ({ pilotScope: s.scope, managesVoice: s.manages }));
import { GET } from "@/app/api/dashboard/voice-pilot/recording/route";
import { callMemory, processRecordings, readTranscript, removeRecording } from "@/lib/voice-pilot/recordings";
import { incomingGreeting, outgoingGreeting, saidRecordingNotice, spokenAgent } from "@/lib/voice-pilot/spoken-agent";
import { peaks } from "@/lib/voice-pilot/peaks";
import { commerceDatabase } from "./helpers/commerce-database";

const now = Date.parse("2026-12-23T22:00:00Z"), ago = (minutes: number) => new Date(now - minutes * 60000).toISOString();
const id = "a130e16c-f705-46ee-8818-21f9718aa9ac";
const row = (over: object = {}) => ({ id, organization_id: "a", line_id: "l", lead_id: "p", provider_conversation_id: "conv", status: "pending", object_key: null, transcript: null, summary: null, tries: 0, created_at: ago(5), expires_at: ago(-90 * 1440), ...over });
const open = (over: object = {}) => commerceDatabase({
  voice_call_recordings: [row(over)],
  intelligence_events: [{ id, source_type: "voice_sdr", summary: "Ligação recebida · 1 min", payload: {} }],
}) as never as { client: never; tables: Record<string, Array<Record<string, unknown>>> };
let remote: { status: string; deleted: number; notice: string };
beforeEach(() => {
  s.files.clear();
  remote = { status: "done", deleted: 0, notice: "Tudo ótimo! Essa ligação está sendo gravada." };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { method?: string }) => {
    if (url.includes("generativelanguage")) return Response.json({ candidates: [{ content: { parts: [{ text: "Quer o plano Pro e vai pagar amanhã." }] } }] });
    if (init?.method === "DELETE") { remote.deleted++; return new Response(null, { status: 204 }); }
    if (url.endsWith("/audio")) return new Response("voz da pessoa");
    return Response.json({ status: remote.status, metadata: { start_time_unix_secs: now / 1000 - 280, call_duration_secs: 90 }, transcript: [{ role: "agent", message: remote.notice, time_in_call_secs: 0 }, { role: "user", message: "Quero o Pro", time_in_call_secs: 4 }] });
  }));
});
afterEach(() => vi.unstubAllGlobals());

it("guarda o áudio criptografado, com conversa e resumo, e apaga a cópia do serviço de voz", async () => {
  const { client, tables } = open();
  await processRecordings(client, now);
  const saved = tables.voice_call_recordings[0];
  expect(saved).toMatchObject({ status: "ready", summary: "Quer o plano Pro e vai pagar amanhã.", transcript: [{ who: "agent", text: "Tudo ótimo! Essa ligação está sendo gravada.", at: 0 }, { who: "contact", text: "Quero o Pro", at: 4 }] });
  expect(Buffer.from([...s.files.values()][0]).toString()).not.toContain("voz da pessoa");
  expect(remote.deleted).toBe(1);
  expect(tables.intelligence_events[0].summary).toBe("Ligação recebida · 1 min · Quer o plano Pro e vai pagar amanhã.");
  expect((await callMemory(client, "a", "p", now)).join("\n")).toContain("vai pagar amanhã");
  expect(await callMemory(client, "b", "p", now)).toEqual([]);
  await processRecordings(client, now);
  expect(remote.deleted).toBe(1);
});
it.each([["recusada", { status: "refused" }], ["contato apagado", { lead_id: null }]])("%s: nada fica guardado aqui nem no serviço de voz", async (_name, over) => {
  const { client, tables } = open(over);
  await processRecordings(client, now);
  expect(tables.voice_call_recordings[0]).toMatchObject({ status: "discarded", transcript: null });
  expect(s.files.size).toBe(0);
  expect(remote.deleted).toBe(1);
});
it("quem desligou antes do aviso não fica gravado", async () => {
  const { client, tables } = open();
  remote.notice = "Oi, Magno! Tudo bem?";
  await processRecordings(client, now);
  await processRecordings(client, now);
  expect(tables.voice_call_recordings[0]).toMatchObject({ status: "discarded", transcript: null });
  expect([s.files.size, remote.deleted]).toEqual([0, 1]);
});
it("ligação em andamento espera, e falha repetida desiste sem travar", async () => {
  const { client, tables } = open();
  remote.status = "in-progress";
  await processRecordings(client, now);
  expect(tables.voice_call_recordings[0]).toMatchObject({ status: "pending", tries: 0 });
  remote.status = "processing";
  for (let i = 0; i < 15; i++) await processRecordings(client, now);
  expect(tables.voice_call_recordings[0].status).toBe("failed");
});
it.each([["vencida", { expires_at: ago(1) }], ["contato apagado", { lead_id: null }]])("gravação pronta e %s sai do armazenamento", async (_name, over) => {
  const { client, tables } = open({ status: "ready", object_key: "k", summary: "s", transcript: [], ...over });
  s.files.set("k", new Uint8Array(1));
  await processRecordings(client, now);
  expect(s.files.size).toBe(0);
  expect(tables.voice_call_recordings[0]).toMatchObject({ status: "expired", object_key: null, summary: null, transcript: null });
});
it("só quem administra a empresa dona ouve, inteiro ou por trecho", async () => {
  const { client } = open();
  await processRecordings(client, now);
  const get = (range?: string) => GET(new Request("https://x.test/r?call=" + id, { headers: range ? { range } : {} }));
  s.scope.mockResolvedValue({ db: client, org: "a" });
  s.manages.mockResolvedValue(false);
  expect((await get()).status).toBe(403);
  s.manages.mockResolvedValue(true);
  const whole = await get();
  expect(whole.headers.get("cache-control")).toContain("no-store");
  expect(await whole.text()).toBe("voz da pessoa");
  const part = await get("bytes=4-5");
  expect([part.status, await part.text()]).toEqual([206, "da"]);
  s.scope.mockResolvedValue({ db: client, org: "b" });
  expect((await get()).status).toBe(404);
  s.scope.mockResolvedValue({ db: client, org: "a" });
  await removeRecording(client, id, "discarded");
  expect((await get()).status).toBe(404);
});
it("cumprimenta primeiro: o aviso só vem depois que a pessoa responde", () => {
  expect(incomingGreeting("Magno")).toBe("Oi, Magno! Tudo bem?");
  expect(outgoingGreeting({ persona: "Bia", company: "Loja A" }, "Magno")).not.toMatch(/grava/i);
  expect(saidRecordingNotice(["Tudo ótimo! Magno, só pra te avisar: para sua segurança, essa ligação está sendo gravada."])).toBe(true);
  expect(saidRecordingNotice(["Oi, Magno! Tudo bem?", "Na gravadora?"])).toBe(false);
  const agent = (recorded: boolean) => JSON.parse(JSON.stringify(spokenAgent({ name: "n", voiceId: "v", cloned: false, maxSeconds: 60, prompt: "p", recorded })));
  expect(agent(false).conversation_config.agent.prompt.prompt).not.toContain("AVISO DE GRAVAÇÃO");
  expect(agent(true).conversation_config.agent.prompt.prompt).toContain("AVISO DE GRAVAÇÃO");
  expect(agent(false).platform_settings.privacy).toMatchObject({ record_voice: false, delete_audio: true });
  const tools = (recorded: boolean) => agent(recorded).conversation_config.agent.prompt.tools.map((tool: { name: string }) => tool.name);
  expect(tools(false)).toEqual(["end_call"]);
  expect(agent(true).platform_settings.privacy).toMatchObject({ record_voice: true, retention_days: 1 });
  expect(tools(true)).toEqual(["end_call", "nao_gravar"]);
});
it("o aviso interno de fim de tempo não aparece como fala do contato", () => {
  expect(readTranscript([{ role: "user", message: "[Aviso do sistema, não é a pessoa falando] O tempo" }, { role: "user", message: "..." }, { role: "agent", message: null }])).toEqual([]);
});
it("as ondas mostram onde há fala e onde há silêncio", () => {
  const samples = new Float32Array(400).fill(0.5, 0, 200);
  expect(peaks(samples, 4)).toEqual([1, 1, 0, 0]);
  expect(peaks(new Float32Array(0), 2)).toEqual([0, 0]);
});
