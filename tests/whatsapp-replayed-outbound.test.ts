import { describe, expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";

type Ingest = { insertConversationMessage: (client: unknown, input: unknown) => Promise<{ id: string }> };
const ingest = serverModuleHarness<Ingest>("src/lib/whatsapp/webhook-ingest.ts", {
  "@/lib/security/payment-audit": { sanitizePaymentAuditPayload: (value: unknown) => value },
}, ["insertConversationMessage"], {});

function run(saved: string[], direction: "inbound" | "outbound", data: Record<string, unknown>) {
  const insert = vi.fn(() => ({ select: () => ({ single: async () => ({ data: { id: "new-row" }, error: null }) }) }));
  const filters: Record<string, unknown> = {};
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { filters[key] = value; return query; },
    maybeSingle: async () => ({ data: saved.includes(String(filters.provider_message_id)) ? { id: "sent-row" } : null, error: null }),
    insert,
  };
  const result = ingest.insertConversationMessage({ from: () => query }, {
    organizationId: "org", conversationId: "conversation", leadId: "lead", whatsappInstanceId: "instance", payload: { data },
    message: { providerMessageId: "3EB06AE0", providerChatId: "5511915834033@s.whatsapp.net", direction, messageType: "text", textContent: "Aviso", occurredAt: "2026-12-20T15:58:33Z" },
  });
  return { result, insert, filters };
}

describe("outbound history replayed after a reconnect", () => {
  const sent = "5511910188233:3EB06AE0";
  it.each([{ id: sent, messageid: "3EB06AE0" }, { messageid: "3EB06AE0", owner: "5511910188233" }])("keeps the message already saved when it was sent", async (data) => {
    const { result, insert, filters } = run([sent], "outbound", { ...data, chatid: "x@s.whatsapp.net", fromMe: true });
    expect(await result).toEqual({ id: "sent-row" });
    expect(insert).not.toHaveBeenCalled();
    expect(filters).toMatchObject({ organization_id: "org", whatsapp_instance_id: "instance" });
  });
  it("saves a message sent from the phone, which was never saved before", async () => {
    const { result, insert } = run([], "outbound", { id: sent, messageid: "3EB06AE0", chatid: "x@s.whatsapp.net", fromMe: true });
    expect(await result).toEqual({ id: "new-row" });
    expect(insert).toHaveBeenCalledOnce();
  });
  it("does not change how received messages are saved", async () => {
    const { result, filters } = run([sent], "inbound", { id: sent, messageid: "3EB06AE0", chatid: "x@s.whatsapp.net", fromMe: false });
    expect(await result).toEqual({ id: "new-row" });
    expect(filters).toEqual({});
  });
});
