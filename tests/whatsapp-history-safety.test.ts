import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AsyncLocalStorage } from "node:async_hooks";
import { historicalWhatsappPayload, whatsappInboundBlockReason } from "../src/lib/whatsapp/inbound-freshness";
import * as guard from "../src/lib/whatsapp/agent-execution-guard";
import { createActivitySetup, applyActivitySetup } from "../src/lib/whatsapp/activity-setup";
import { commerceDatabase } from "./helpers/commerce-database";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as behavior from "../src/lib/whatsapp/agent-behavior";

describe("history must never initiate an automatic reply", () => {
  const now = Date.parse("2026-12-03T19:00:00Z");
  it.each(["loading", "complete", "completed"])("rejects the real messages batch envelope (%s), even with a recent timestamp", status => {
    expect(whatsappInboundBlockReason({ now, eventType: "messages", occurredAt: new Date(now).toISOString(),
      payload: { EventType: "messages", batchHistoryStatus: status, batchTotal: 100, batchNumber: 2 } })).toBe("history_sync");
  });
  it("rejects old, missing, future and pre-connection timestamps; accepts a live delivery", () => {
    expect(whatsappInboundBlockReason({ now, occurredAt: "2026-10-07T15:31:05Z" })).toBe("old_message");
    expect(whatsappInboundBlockReason({ now })).toBe("invalid_message_time");
    expect(whatsappInboundBlockReason({ now, occurredAt: new Date(now + 120_000).toISOString() })).toBe("invalid_message_time");
    expect(whatsappInboundBlockReason({ now, occurredAt: new Date(now - 30_000).toISOString(), instanceCreatedAt: new Date(now - 10_000).toISOString() })).toBe("before_instance_created");
    expect(whatsappInboundBlockReason({ now, occurredAt: new Date(now - 30_000).toISOString() })).toBeNull();
    expect(historicalWhatsappPayload({ data: { isHistory: true } })).toBe(true);
    expect(historicalWhatsappPayload({}, "reconnect_catchup")).toBe(true);
  });
  it("blocks already-queued history using the persisted webhook, without sending", async () => {
    const db = commerceDatabase({
      conversation_messages: [{ organization_id: "org", whatsapp_instance_id: "instance", provider_message_id: "message", direction: "inbound", occurred_at: new Date().toISOString() }],
      whatsapp_webhook_events: [{ id: "event", organization_id: "org", event_type: "messages", payload: { batchHistoryStatus: "loading" } }],
    });
    await expect(guard.assertWhatsappRunIsLive(db.client as unknown as SupabaseClient, {
      organizationId: "org", instanceId: "instance", providerMessageId: "message", webhookEventId: "event", eventType: "messages",
    })).rejects.toMatchObject({ reason: "history_sync" });
  });
  it("preserves an intentional AI schedule only for a message that was fresh on arrival", async () => {
    const yesterday = new Date(Date.now() - 24 * 3600_000).toISOString();
    const db = commerceDatabase({
      conversation_messages: [{ organization_id: "org", whatsapp_instance_id: "instance", provider_message_id: "message", direction: "inbound", occurred_at: yesterday, created_at: yesterday }],
      whatsapp_webhook_events: [{ id: "event", organization_id: "org", event_type: "messages", received_at: yesterday, payload: {} }],
    });
    const input = { organizationId: "org", instanceId: "instance", providerMessageId: "message", webhookEventId: "event", eventType: "messages", scheduled: true };
    await expect(guard.assertWhatsappRunIsLive(db.client as unknown as SupabaseClient, input)).resolves.toBeUndefined();
    await expect(guard.assertWhatsappRunIsLive(db.client as unknown as SupabaseClient, { ...input, scheduled: false })).rejects.toMatchObject({ reason: "old_message" });
    db.tables.whatsapp_webhook_events[0].payload = { batchHistoryStatus: "loading" };
    await expect(guard.assertWhatsappRunIsLive(db.client as unknown as SupabaseClient, input)).rejects.toMatchObject({ reason: "history_sync" });
    db.tables.whatsapp_webhook_events[0].payload = {};
    db.tables.whatsapp_webhook_events[0].received_at = new Date().toISOString();
    await expect(guard.assertWhatsappRunIsLive(db.client as unknown as SupabaseClient, input)).rejects.toMatchObject({ reason: "old_message" });
  });
  it("enqueues a fresh message only while enabled, and never enqueues imported history or old calls", async () => {
    const db = commerceDatabase({
      whatsapp_instances: [{ id: "instance", metadata: { agent_id: "agent", behavior_config: { agentEnabled: true } } }],
      agent_registry: [{ id: "agent", organization_id: "org", scope: "organization", metadata: { client_created: true, agent_kind: "whatsapp" } }],
    });
    const api = serverModuleHarness<{ enqueueWhatsappAgentRun: (client: unknown, input: unknown) => Promise<unknown> }>("src/lib/whatsapp/webhook-ingest.ts", {
      "./agent-behavior": behavior,
      "./human-intervention": { isConversationPausedForHuman: async () => false },
    });
    const input = { organizationId: "org", whatsappInstanceId: "instance", conversationId: "conversation", phoneNumber: "5511987650000",
      providerChatId: "5511987650000@s.whatsapp.net", isGroupChat: false, eventType: "messages", senderPayload: { message: { messageTimestamp: Date.now() } } };
    for (const eventType of ["messages", "calls", "reconnect_catchup"]) {
      expect(await api.enqueueWhatsappAgentRun(db.client, { ...input, eventType,
        senderPayload: { ...input.senderPayload, batchHistoryStatus: "loading" } })).toBeNull();
    }
    expect(await api.enqueueWhatsappAgentRun(db.client, { ...input, senderPayload: { message: { messageTimestamp: 1791387065000 } } })).toBeNull();
    db.tables.whatsapp_instances[0].metadata = { agent_id: "agent", behavior_config: { agentEnabled: false } };
    expect(await api.enqueueWhatsappAgentRun(db.client, input)).toBeNull();
    expect(db.tables.agent_runs ?? []).toHaveLength(0);
    db.tables.whatsapp_instances[0].metadata = { agent_id: "agent", behavior_config: { agentEnabled: true } };
    expect(await api.enqueueWhatsappAgentRun(db.client, input)).toMatchObject({ id: expect.any(String) });
    expect(db.tables.agent_runs).toHaveLength(1);
  });
});

describe("explicit activation and immediate stopping", () => {
  it("starts activity setups off and preserves an existing explicit activation during edits", () => {
    const fresh = createActivitySetup("corretor-imoveis", "Teste");
    expect(fresh.behavior.agentEnabled).toBe(false);
    const edited = applyActivitySetup({ config: fresh.config, agentName: "Teste", behavior: { ...fresh.behavior, agentEnabled: true } });
    expect(edited.behavior.agentEnabled).toBe(true);
  });
  it.each(["agent", "instance", "cancel", "disconnect"])("checks current state before the next real transport call: %s", async stop => {
    const db = commerceDatabase({
      agent_registry: [{ id: "agent", organization_id: "org", status: "online", metadata: { whatsapp_behavior_config: { agentEnabled: true } } }],
      whatsapp_instances: [{ id: "instance", organization_id: "org", status: "connected", metadata: { behavior_config: { agentEnabled: true } } }],
      agent_runs: [{ id: "run", agent_id: "agent", organization_id: "org", run_status: "running" }],
    });
    const fetch = vi.fn(async () => new Response('{"ok":true}'));
    const runtime = serverModuleHarness<{
      outboundBillingScope: AsyncLocalStorage<unknown>;
      callUazapi: (credentials: object, path: string, options: object) => Promise<unknown>;
    }>("src/lib/whatsapp/agent-runtime.ts", {
      "node:async_hooks": { AsyncLocalStorage }, "./agent-execution-guard": guard,
      "@/lib/billing/contract-access": { assertContractAccess: async () => undefined },
    }, ["outboundBillingScope", "callUazapi"], { fetch, setTimeout, clearTimeout, AbortController });
    const check = () => guard.assertWhatsappExecutionEnabled(db.client as unknown as SupabaseClient, {
      organizationId: "org", agentId: "agent", instanceId: "instance", runId: "run", platformAgent: false,
    });
    const send = () => runtime.callUazapi({ baseUrl: "https://fixture.invalid" }, "/send/text", { method: "POST", body: { number: "5511999990000", text: "fixture" } });
    await runtime.outboundBillingScope.run({ organizationId: "org", client: db.client, instanceId: "instance", assertAttendance: check }, async () => {
      await send();
      if (stop === "agent") db.tables.agent_registry[0].metadata = { whatsapp_behavior_config: { agentEnabled: false } };
      if (stop === "instance") db.tables.whatsapp_instances[0].metadata = { agent_id: "agent", behavior_config: { agentEnabled: false } };
      if (stop === "cancel") db.tables.agent_runs[0].run_status = "cancelled";
      if (stop === "disconnect") db.tables.whatsapp_instances[0].status = "disconnected";
      await expect(send()).rejects.toBeInstanceOf(guard.AgentExecutionBlocked);
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
