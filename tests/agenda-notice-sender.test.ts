import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { commerceDatabase } from "./helpers/commerce-database";
import * as messages from "../src/lib/automations/lead-contact-message";

const sender = serverModuleHarness<typeof import("../src/lib/whatsapp/conversation-sender")>("src/lib/whatsapp/conversation-sender.ts");

/** A panel booking for a contact whose conversation no agent has served. */
function panelBooking(options: { chosen?: string | null; lines?: string[]; owner?: string | null }) {
  const phone = "5511999999999";
  const db = commerceDatabase({
    leads: [{ id: "lead", organization_id: "org", phone_number: phone, status: "active", metadata: {} }],
    conversations: [{ id: "chat", organization_id: "org", lead_id: "lead", channel: "whatsapp", whatsapp_instance_id: options.owner ?? null, last_message_at: "2026-10-11" }],
    agent_runs: [], conversation_messages: [],
    customer_agenda_bookings: [{ id: "booking", organization_id: "org", lead_id: "lead", resource_id: "resource", agent_id: null, conversation_id: "chat", status: "booked", version: 1, confirmed_at: "x", starts_at: new Date(Date.now() + 3600000).toISOString() }],
    customer_agenda_resources: [{ id: "resource", organization_id: "org" }],
    customer_agenda_settings: [{ organization_id: "org", enabled: true, whatsapp_enabled: true, booking_agent_id: options.chosen ?? null }],
    agent_registry: ["ana", "bia"].map(id => ({ id, organization_id: "org", name: id })),
    whatsapp_instances: (options.lines ?? ["ana"]).map(id => ({ id: `${id}-phone`, organization_id: "org", status: "connected", instance_token_encrypted: "x", metadata: { agent_id: id } })),
    customer_agenda_notices: [{ id: "notice", organization_id: "org", booking_id: "booking", booking_version: 1, recipient_phone: phone, audience: "lead", kind: "reminder", status: "pending", attempts: 0, due_at: new Date(Date.now() - 60000).toISOString(), message_text: "Seu horário está marcado." }],
  });
  const outbound = vi.fn(async (...args: unknown[]) => { void args; return new Response('{"id":"ok"}'); });
  const service = serverModuleHarness<typeof import("../src/lib/automations/agenda-notifications")>("src/lib/automations/agenda-notifications.ts", {
    "node:crypto": { randomUUID }, "./lead-contact-preferences": { prepareLeadContact: async () => "https://fixture.invalid/p" }, "./lead-contact-message": messages,
    "@/lib/agents/responsible-human": { normalizeBrazilianWhatsappPhone: (v: string) => v, readAgentResponsibleHumans: () => [] },
    "@/lib/whatsapp/conversation-sender": sender,
    "@/lib/whatsapp/uazapi-credentials": { loadUazapiCredentials: async () => ({ baseUrl: "https://provider.invalid" }) },
    "@/lib/security/credentials-crypto": { decryptCredentialValue: () => "test" }, "@/lib/billing/contract-access": { getContractAccess: async () => ({ allowed: true }) },
  }, [], { fetch: outbound });
  const client = { ...db.client, rpc: async () => { db.tables.customer_agenda_notices[0].status = "sending"; return { data: true, error: null }; } };
  return { notice: db.tables.customer_agenda_notices[0], messages: db.tables.conversation_messages, outbound, run: () => service.dispatchAgendaNotifications(client as never) };
}

describe("who sends the notice of a panel booking", () => {
  it("uses the only connected WhatsApp when nobody serves the conversation", async () => {
    const f = panelBooking({});
    await f.run();
    expect(f.notice).toMatchObject({ status: "sent", reason: null });
    expect(f.outbound).toHaveBeenCalled();
    expect(f.messages[0]).toMatchObject({ whatsapp_instance_id: "ana-phone" });
  });
  it("uses the agent chosen in the agenda when there are several", async () => {
    const f = panelBooking({ chosen: "bia", lines: ["ana", "bia"] });
    await f.run();
    expect(f.messages[0]).toMatchObject({ whatsapp_instance_id: "bia-phone" });
  });
  it("sends nothing when it would have to guess between two agents", async () => {
    const f = panelBooking({ lines: ["ana", "bia"] });
    await f.run();
    expect(f.notice.reason).toBe("missing_responsible_agent");
    expect(f.outbound).not.toHaveBeenCalled();
  });
  it("does not replace the disconnected WhatsApp that serves the conversation", async () => {
    const f = panelBooking({ owner: "old-phone" });
    await f.run();
    expect(f.notice.status).not.toBe("sent");
    expect(f.outbound).not.toHaveBeenCalled();
  });
});
