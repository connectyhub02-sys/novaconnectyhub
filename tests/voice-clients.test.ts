import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const billing = vi.hoisted(() => ({ meter: vi.fn(), rate: 96 }));
vi.mock("@/lib/billing/metered-usage", () => ({ meterUsageEvent: billing.meter, resolveActiveBillingRates: async () => [{ unit: "minute", connectyPricePerUnit: billing.rate, minimumChargeCredits: 5 }] }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
import { callVoice, standardVoices } from "@/lib/voice-pilot/call-voice";
import { meterVoiceCalls, voiceCredit } from "@/lib/voice-pilot/billing";
import { callName, callRules, incomingGreeting, outgoingGreeting, spokenAgent } from "@/lib/voice-pilot/spoken-agent";
import { linePlan } from "../scripts/voice-pilot/lines";
import { commerceDatabase } from "./helpers/commerce-database";

beforeEach(() => { billing.meter.mockReset().mockImplementation(async (_db, input) => ({ usageEventId: "u-" + input.requestId, chargeCredits: input.connectyChargeCreditsOverride })); });
const row = (id: string, enabled: boolean, session_id: string | null = null) => ({ organization_id: "org-" + id, line_id: id, enabled, session_id });

it("abre um motor por número ligado, sem repetir, respeitando o limite do servidor", () => {
  const rows = [row("a", true), row("b", true), row("c", false), row("d", true)];
  expect(linePlan(rows, new Set(["a"]), new Set(), 2)).toMatchObject({ stop: [], start: [{ line_id: "b" }], over: 1 });
  expect(linePlan(rows, new Set(["a", "b", "d"]), new Set(), 6).start).toEqual([]);
  expect(linePlan(rows, new Set(), new Set(["b"]), 6).start.map((r) => r.line_id)).toEqual(["a", "d"]);
});
it("fecha a linha desligada, menos quando há uma pessoa falando", () => {
  expect(linePlan([row("a", false), row("b", false, "s")], new Set(["a", "b"]), new Set(), 6).stop).toEqual(["a"]);
});
it("voz clonada só fala pela empresa dona e com autorização", async () => {
  const voice = (over: object) => ({ organization_id: "a", provider_voice_id: "clone", consent_status: "accepted", status: "ready", ...over });
  const db = (rows: Array<Record<string, unknown>>) => (commerceDatabase({ customer_voices: rows }) as never as { client: never }).client;
  expect(await callVoice(db([voice({})]), "a", "clone")).toEqual({ id: "clone", kind: "clone" });
  expect(await callVoice(db([voice({})]), "b", "clone")).toEqual({ id: null, kind: "blocked" });
  expect(await callVoice(db([voice({ consent_status: "revoked" })]), "a", "clone")).toEqual({ id: null, kind: "blocked" });
  expect(await callVoice(db([]), "a", "gemini:charon")).toEqual({ id: standardVoices.male, kind: "standard" });
  expect(await callVoice(db([]), "a", "gemini:kore")).toEqual({ id: standardVoices.female, kind: "standard" });
  expect(await callVoice(db([]), "a", null)).toEqual({ id: null, kind: "missing" });
});
const base = (balance: number, plan = "pro") => ({
  organizations: [{ id: "a", plan_code: plan, billing_organization_id: null }],
  credit_wallets: [{ organization_id: "a", balance_credits: balance, reserved_credits: 0 }],
});
it("sem saldo para um minuto a voz não atende, e a linha da ConnectyHub não depende de saldo", async () => {
  const check = (balance: number, plan?: string) => voiceCredit((commerceDatabase(base(balance, plan)) as never as { client: never }).client, "a");
  expect(await check(95)).toMatchObject({ enough: false, price: 96 });
  expect(await check(192)).toMatchObject({ enough: true, seconds: 120, free: false });
  expect(await check(0, "internal")).toMatchObject({ enough: true, free: true });
});
it("cobra só o tempo falado, uma vez por ligação, e não cobra ligação sem conversa", async () => {
  const now = Date.now(), at = new Date(now - 60000).toISOString();
  const call = (id: string, over: object) => ({ id, organization_id: "a", line_id: "l", lead_id: null, kind: "incoming", result: "Conversa atendida", seconds: 90, metered_at: null, charged_credits: null, created_at: at, ...over });
  const { client, tables } = commerceDatabase({ ...base(9999), voice_sdr_events: [call("falou", {}), call("muda", { result: "Sem áudio de resposta" }), call("antiga", { metered_at: at }), call("tocando", { seconds: null, result: "Atendendo" })] }) as never as { client: never; tables: Record<string, Array<Record<string, unknown>>> };
  await meterVoiceCalls(client, now);
  await meterVoiceCalls(client, now);
  expect(billing.meter).toHaveBeenCalledTimes(1);
  expect(billing.meter.mock.calls[0][1]).toMatchObject({ organizationId: "a", requestId: "voice-call:falou", connectyChargeCreditsOverride: 144, minutes: 1.5 });
  const charged = Object.fromEntries(tables.voice_sdr_events.map((e) => [e.id, e.charged_credits]));
  expect(charged).toEqual({ falou: 144, muda: 0, antiga: null, tocando: null });
});
it("cumprimenta pelo nome confiável e não se apresenta para quem ligou", () => {
  expect(incomingGreeting(callName("Magno Macedo"))).toBe("Oi, Magno! Tudo bem?");
  expect(incomingGreeting(callName("🔥🔥"))).toBe("Oi! Tudo bem?");
  expect(outgoingGreeting({ persona: "Bia", company: "Loja A" }, "Magno", "Pode falar?")).toBe("Oi, Magno! Aqui é Bia, da Loja A. Pode falar?");
});
it("cada empresa fala com a própria identidade e a IA pode desligar", () => {
  const prompt = callRules({ persona: "Bia", company: "Loja A" }) + " Oi {{nome}}";
  expect(prompt).not.toMatch(/Eliane|ConnectyHub/);
  const agent = spokenAgent({ name: "n", voiceId: "v", cloned: false, maxSeconds: 300, prompt }).conversation_config;
  expect(agent.agent.prompt.built_in_tools.end_call.params.system_tool_type).toBe("end_call");
  expect(agent.agent.prompt.prompt).toContain("Oi nome");
  expect(agent.agent.prompt.prompt.match(/\{\{/g)).toHaveLength(1);
});
