import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const sent: Array<{ id?: string; name: string; data: unknown }> = [];
vi.mock("@/lib/inngest/client", () => ({ inngest: { send: async (event: { id?: string; name: string; data: unknown }) => { sent.push(event); } } }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: (value: string) => value }));

import { handleOrkesioWebhook } from "@/lib/orkesio/webhook-handler";
import { signStandardWebhook } from "@/lib/orkesio/webhook-signature";

const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
const instanceId = "11111111-1111-4111-8111-111111111111";

function fakeClient() {
  const seen = new Set<string>();
  const updates: Array<{ table: string; values: Record<string, unknown> }> = [];
  const rows: Record<string, unknown> = {
    orkesio_webhooks: { whatsapp_instance_id: instanceId, organization_id: "org", secret_encrypted: secret, signature_failures: 0 },
    whatsapp_instances: { id: instanceId, organization_id: "org", provider_instance_id: "r0269625d29bfbd", metadata: {} },
    conversation_messages: null,
  };
  const client = {
    updates,
    from(table: string) {
      const q = {
        select: () => q, eq: () => q, limit: () => q,
        maybeSingle: async () => ({ data: rows[table] ?? null }),
        update: (values: Record<string, unknown>) => { updates.push({ table, values }); return q; },
      };
      return q;
    },
    rpc: async (_name: string, args: { p_event_id: string }) => {
      const isNew = !seen.has(args.p_event_id);
      seen.add(args.p_event_id);
      return { data: isNew };
    },
  };
  return client;
}

function signed(body: object) {
  const raw = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const id = (body as { id: string }).id;
  return { raw, headers: new Headers({ "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": signStandardWebhook(secret, id, timestamp, raw) }) };
}

const inbox = { id: "r0269625d29bfbd", name: "loja", phone: "5511888888888", channel: "whatsapp_web" };

describe("rota do webhook Orkesio", () => {
  beforeEach(() => { sent.length = 0; });

  it("aceita evento assinado, agenda a conferência e ignora repetição", async () => {
    const client = fakeClient();
    const { raw, headers } = signed({ id: "evt_1", type: "message.received", created_at: new Date().toISOString(), inbox, data: { message: { id: "3EB0", chat_id: "5511999999999@s.whatsapp.net", direction: "in" } } });
    const first = await handleOrkesioWebhook(client as never, { instanceId, rawBody: raw, headers });
    expect(first.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ name: "connectyhub/orkesio.message.check", data: { messageId: "3EB0", phone: "5511999999999" } });
    const again = await handleOrkesioWebhook(client as never, { instanceId, rawBody: raw, headers });
    expect(again.body).toMatchObject({ duplicate: true });
    expect(sent).toHaveLength(1);
  });

  it("recusa assinatura falsa e evento de outro número", async () => {
    const client = fakeClient();
    const { raw } = signed({ id: "evt_2", type: "message.received", inbox, data: {} });
    const bad = await handleOrkesioWebhook(client as never, { instanceId, rawBody: raw, headers: new Headers({ "webhook-id": "evt_2", "webhook-timestamp": String(Math.floor(Date.now() / 1000)), "webhook-signature": "v1,AAAA" }) });
    expect(bad.status).toBe(401);
    const other = signed({ id: "evt_3", type: "inbox.status", inbox: { ...inbox, id: "routro" }, data: { status: "connected" } });
    expect((await handleOrkesioWebhook(client as never, { instanceId, rawBody: other.raw, headers: other.headers })).status).toBe(401);
  });

  it("guarda o motivo de banimento no número", async () => {
    const client = fakeClient();
    const { raw, headers } = signed({ id: "evt_4", type: "inbox.status", created_at: "2026-12-15T10:00:00Z", inbox, data: { status: "disconnected", reason: "banned", banned_until: "2026-12-20T00:00:00Z" } });
    expect((await handleOrkesioWebhook(client as never, { instanceId, rawBody: raw, headers })).status).toBe(200);
    const saved = client.updates.find((u) => u.table === "whatsapp_instances");
    expect(saved?.values).toMatchObject({ metadata: { orkesio_inbox_status: { reason: "banned", bannedUntil: "2026-12-20T00:00:00Z" } } });
  });
});
