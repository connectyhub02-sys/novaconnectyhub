import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/whatsapp/webhook-ingest", () => ({ ensureDirectLeadConversation: vi.fn(async () => ({ lead: { id: "novo" }, conversation: { id: "chat" } })) }));
import { ensureDirectLeadConversation } from "@/lib/whatsapp/webhook-ingest";
import { guidedCallStatus, orderGuidedCall } from "@/lib/voice-pilot/guided-call";
import { guidedPrompt } from "@/lib/voice-pilot/guided-call-prompt";
import { decide } from "@/lib/max-panel/policy";

const now = Date.parse("2026-12-26T15:00:00Z");
const control = { enabled: true, receive: true, outbound: true, callbacks: true, muted: false, authorized_phone: null, remaining: 1, max_seconds: 600, expires_at: "2026-12-01T00:00:00Z", session_id: null, heartbeat_at: "2026-12-26T14:59:50Z", worker_status: "ready", policy: null };
type Rows = { line?: object[]; control?: object | null; lead?: object | null; chat?: object | null; pending?: object[]; request?: object | null; event?: object | null; recording?: object | null };
function database(rows: Rows) {
  const inserted: Record<string, unknown>[] = [];
  const client = { from(table: string) {
    let write = "", columns = "";
    const answer = () => {
      if (table === "voice_line_controls") return columns === "line_id" ? rows.line ?? [{ line_id: "linha" }] : rows.control === undefined ? control : rows.control;
      if (table === "leads") return rows.lead ?? null;
      if (table === "conversations") return rows.chat ?? null;
      if (table === "voice_sdr_events") return rows.event ?? null;
      if (table === "voice_call_recordings") return rows.recording ?? null;
      return write === "insert" ? { id: "pedido" } : columns === "id" ? rows.pending ?? [] : rows.request ?? null;
    };
    const q: Record<string, unknown> = new Proxy({}, { get: (_t, key) => key === "then" ? (done: (v: unknown) => void) => done({ data: answer(), error: null })
      : (...a: unknown[]) => { if (key === "insert") { write = "insert"; inserted.push(a[0] as Record<string, unknown>); } if (key === "select" && !write) columns = String(a[0]); return q; } });
    return q;
  } };
  return { client: client as never, inserted };
}
const order = { org: "sede", user: "dono", phone: "(47) 99999-1234", guidance: "O Magno pediu para confirmar a reunião de amanhã." };

describe("ligação com recado", () => {
  it("deixa uma tentativa pronta, com o recado e quem pediu", async () => {
    const { client, inserted } = database({ lead: { id: "lead", phone_number: "5547999991234", display_name: "Ana", status: "open", metadata: {} }, chat: { id: "chat" } });
    expect(await orderGuidedCall(client, order, now)).toMatchObject({ call: "pedido", state: "calling", ending: "1234" });
    expect(inserted).toEqual([expect.objectContaining({ status: "confirmed", guidance: order.guidance, ordered_by: "dono", phone: "5547999991234", lead_id: "lead" })]);
  });
  it("cria o contato de um número novo", async () => {
    const { client, inserted } = database({});
    await orderGuidedCall(client, { ...order, name: "Ana" }, now);
    expect(ensureDirectLeadConversation).toHaveBeenCalledWith(client, expect.objectContaining({ phone: "5547999991234", displayName: "Ana" }));
    expect(inserted[0]).toMatchObject({ lead_id: "novo", conversation_id: "chat" });
  });
  it("não disca quando não deve", async () => {
    const lead = { id: "lead", phone_number: "5547999991234", status: "open", metadata: { whatsapp_opt_out: true } };
    await expect(orderGuidedCall(database({ lead }).client, order, now)).rejects.toThrow("não ser procurado");
    await expect(orderGuidedCall(database({}).client, { ...order, phone: "+1 415 555 0100" }, now)).rejects.toThrow("inválido");
    await expect(orderGuidedCall(database({ control: { ...control, session_id: "x" } }).client, order, now)).rejects.toThrow("outra ligação");
    await expect(orderGuidedCall(database({ control: { ...control, heartbeat_at: "2026-12-26T14:00:00Z" } }).client, order, now)).rejects.toThrow("fora do ar");
    await expect(orderGuidedCall(database({ line: [] }).client, order, now)).rejects.toThrow("Nenhum número");
    await expect(orderGuidedCall(database({ pending: [{ id: "a" }], lead: { ...lead, metadata: {} }, chat: { id: "chat" } }).client, order, now)).rejects.toThrow("Já há uma ligação");
  });
  it("conta a verdade sobre o que aconteceu", async () => {
    const request = { id: "p", status: "confirmed", confirmed_at: "2026-12-26T14:59:30Z", event_id: null, guidance: "x", phone: "5547999991234" };
    expect((await guidedCallStatus(database({ request }).client, "sede", "p", now)).state).toBe("calling");
    expect((await guidedCallStatus(database({ request }).client, "sede", "p", now + 120_000)).state).toBe("not_made");
    expect(await guidedCallStatus(database({ request: { ...request, event_id: "e" }, event: { result: "Atendida", seconds: 40 }, recording: { status: "ready", summary: "Combinado." } }).client, "sede", "p", now)).toMatchObject({ state: "ended", summary: "Combinado." });
  });
  it("não finge que a pessoa pediu, e o Max liga sem segunda confirmação", () => {
    expect(guidedPrompt(order.guidance, "")).toContain("a pessoa não pediu");
    expect(decide("/api/dashboard/voice-pilot", "POST", "order", {})).toBe("free");
    expect(decide("/api/dashboard/voice-pilot", "POST", "order-status", {})).toBe("read");
    expect(decide("/api/dashboard/voice-pilot", "POST", "receiver", { control: "outbound", value: true })).toBe("confirm");
  });
});
