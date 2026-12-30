import * as attendanceChannels from "@/lib/client-os/attendance-channels";
import { describe, expect, it } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { historyDatabase } from "./helpers/history-database";
import * as phoneCompanies from "@/lib/intelligence/phone-companies";
import * as attendant from "@/lib/meta/social-attendant";
import * as names from "@/lib/whatsapp/lead-names";
import * as technical from "@/lib/client-os/lead-technical-profile";
import type { ClientLeadCrmWorkspace } from "@/lib/client-os/leads-crm";

const crm = serverModuleHarness<{
  getLeadCrmWorkspaceForCompanies(input: Record<string, unknown>): Promise<ClientLeadCrmWorkspace>;
  getAdminLeadCrmWorkspace(input: Record<string, unknown>): Promise<ClientLeadCrmWorkspace>;
}>("src/lib/client-os/leads-crm.ts", {
  "./attendance-channels": attendanceChannels,
  "./lead-technical-profile": technical,
  "@/lib/intelligence/phone-companies": phoneCompanies,
  "@/lib/whatsapp/lead-names": names,
  "@/lib/whatsapp/lead-avatar-sync": { readLeadProfileImageUrl: () => null },
  "@/lib/meta/social-attendant": attendant,
  "@/lib/meta/social-scope": { internalAgentMetadata: { connectyhub_internal: true, agent_kind: "whatsapp" } },
  "@/lib/whatsapp/instance-profile-image": { readWhatsappInstanceProfileImageUrl: (metadata: { photo?: string } | null) => metadata?.photo ?? null },
  "@/lib/whatsapp/conversation-panel-scope": { platformWhatsappOrganizationSlug: "connectyhub-platform-whatsapp" },
}, ["getLeadCrmWorkspaceForCompanies"]);
const company = (n: number) => ({ id: `org-${n}`, name: `Empresa ${n}`, planCode: "internal", status: "active" });
const lead = (n: number) => ({
  id: `lead-${n}`, organization_id: `org-${n}`, channel: "meta_lead_ads", source: "meta_lead_ads",
  display_name: `Teste CRM ConnectyHub ${n}`, status: "new", metadata: { email: `test${n}@example.com`, outreach_authorized: false },
  created_at: new Date(2026, 0, 1, 0, n).toISOString(), updated_at: new Date(2026, 0, 1, 0, n).toISOString(),
});

describe("Meta instant forms in CRM", () => {
  it("shows form leads without conversations, respecting tenant and channel boundaries", async () => {
    const db = historyDatabase({ leads: [lead(1), lead(2), { ...lead(1), id: "api-lead", channel: "whatsapp", source: "api" }] });
    const result = await crm.getLeadCrmWorkspaceForCompanies({ client: db.client, companies: [company(1)], syncAvatars: false });
    expect(result.warnings).toBeUndefined();
    expect(result.leads.map(item => item.id)).toEqual(["lead-1"]);
    expect(result.leads[0].email).toBe("test1@example.com");
    expect(result.leads[0].name).toBe("Teste CRM ConnectyHub 1");
    expect(result.leads[0].conversation.id).toBeNull();
    expect(db.calls).not.toContain("conversation_messages");
  });

  it("bounds admin tenant filters and applies sorting and limit across every batch", async () => {
    const companies = Array.from({ length: 500 }, (_, n) => company(n));
    const db = historyDatabase({ leads: Array.from({ length: 501 }, (_, n) => lead(n)) });
    const result = await crm.getLeadCrmWorkspaceForCompanies({ client: db.client, companies, leadLimit: 3, syncAvatars: false });
    expect(result.warnings).toBeUndefined();
    expect(result.leads.map(item => item.id)).toEqual(["lead-499", "lead-498", "lead-497"]);
    expect(result.companies).toHaveLength(500);
    expect(db.inFilters.filter(filter => filter.column === "organization_id").every(filter => filter.size <= 50)).toBe(true);
  });

  it("reports form retrieval failure instead of silently claiming an empty CRM", async () => {
    const db = historyDatabase({}, "leads");
    const result = await crm.getLeadCrmWorkspaceForCompanies({ client: db.client, companies: [company(1)], syncAvatars: false });
    expect(result.warnings?.[0]).toContain("formularios Meta");
  });

  it("includes the platform's operation even beyond the 500 most recent companies", async () => {
    const organizations = Array.from({ length: 501 }, (_, n) => ({
      ...company(n), slug: n === 0 ? "connectyhub-platform-whatsapp" : `customer-${n}`,
      plan_code: n === 0 ? "internal" : "scale", created_at: new Date(2026, 0, 1, 0, n).toISOString(),
    }));
    const db = historyDatabase({ organizations, leads: [lead(0)] });
    const result = await crm.getAdminLeadCrmWorkspace({ client: db.client, syncAvatars: false });
    expect(result.warnings).toBeUndefined();
    expect(result.companies).toHaveLength(501);
    expect(result.leads.map(item => item.id)).toEqual(["lead-0"]);
  });
});

describe("company with more than one agent", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();
  const line = (id: string, agent: string, phone: string) => ({ id, organization_id: "org-1", status: "connected", phone_number: phone, display_name: id, metadata: { agent_id: agent }, updated_at: at(0) });
  const agent = (id: string, name: string, minute: number) => ({ id, organization_id: "org-1", scope: "organization", name, persona_name: name, metadata: { client_created: true, agent_kind: "whatsapp" }, updated_at: at(minute) });
  const chat = (id: string, instance: string, minute: number) => ({ id: `chat-${id}`, organization_id: "org-1", lead_id: id, whatsapp_instance_id: instance, channel: "whatsapp", provider: "uazapi", provider_chat_id: `${id}@s.whatsapp.net`, status: "open", metadata: {}, created_at: at(minute), updated_at: at(minute), last_message_at: at(minute) });
  const person = (id: string, minute: number) => ({ id, organization_id: "org-1", channel: "whatsapp", source: "whatsapp", display_name: id, status: "active", metadata: {}, created_at: at(minute), updated_at: at(minute) });
  const busy = Array.from({ length: 90 }, (_, n) => ({ id: `busy-${n}`, minute: 100 + n }));
  const quiet = Array.from({ length: 6 }, (_, n) => ({ id: `quiet-${n}`, minute: n }));
  const database = () => historyDatabase({
    agent_registry: [agent("a", "Ana", 9), agent("b", "Bruno", 1)],
    whatsapp_instances: [line("line-a", "a", "5511900000001"), line("line-b", "b", "5511900000002")],
    conversations: [...busy.map(x => chat(x.id, "line-a", x.minute)), ...quiet.map(x => chat(x.id, "line-b", x.minute))],
    leads: [...busy, ...quiet].map(x => person(x.id, x.minute)),
  });

  it("keeps the quiet agent's conversations when the other one fills the list", async () => {
    const result = await crm.getLeadCrmWorkspaceForCompanies({ client: database().client, companies: [company(1)], leadLimit: 80, includeEvents: false, syncAvatars: false });
    expect(result.warnings).toBeUndefined();
    expect(result.leads).toHaveLength(80);
    expect(result.leads.filter(item => item.id.startsWith("quiet"))).toHaveLength(6);
    expect(result.leads[0].id).toBe("busy-89");
  });

  it("names the agent of each conversation, not the company's latest one", async () => {
    const result = await crm.getLeadCrmWorkspaceForCompanies({ client: database().client, companies: [company(1)], leadLimit: 80, includeEvents: false, syncAvatars: false });
    const named = Object.fromEntries(result.leads.map(item => [item.id, item.agentName]));
    expect(named["busy-89"]).toBe("Ana");
    expect(named["quiet-0"]).toBe("Bruno");
  });
});

describe("who answers Instagram and Messenger", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();
  const channels = (on: boolean) => ({ version: 1, channels: { instagram_direct: { enabled: on, mode: "private", autoReply: true }, facebook_messenger: { enabled: on, mode: "private", autoReply: true } } });
  const world = (platform: boolean, on = true, status = "needs_review") => {
    const base = platform ? { organization_id: null, scope: "platform" } : { organization_id: "org-1", scope: "organization" };
    const kind = platform ? { connectyhub_internal: true, agent_kind: "whatsapp" } : { client_created: true, agent_kind: "whatsapp" };
    const line = (id: string, agent: string, photo: string) => ({ id, organization_id: "org-1", status: "connected", phone_number: id, display_name: id, metadata: { agent_id: agent, photo }, updated_at: at(0) });
    return historyDatabase({
      agent_registry: [
        { ...base, id: "magno", name: "Magno", persona_name: "Magno", status: "draft", metadata: { ...kind, multichannel_config: channels(false) }, updated_at: at(9) },
        { ...base, id: "eliane", name: "Eliane", persona_name: "Eliane", status, metadata: { ...kind, multichannel_config: channels(on) }, updated_at: at(1) },
      ],
      whatsapp_instances: [line("5511900000001", "magno", "magno.jpg"), line("5511900000002", "eliane", "eliane.jpg")],
      conversations: [{ id: "ig", organization_id: "org-1", lead_id: "ig-lead", whatsapp_instance_id: null, channel: "instagram_direct", provider: "meta", provider_chat_id: "instagram_direct:1:2", status: "open", metadata: {}, created_at: at(5), updated_at: at(5), last_message_at: at(5) }],
      leads: [{ id: "ig-lead", organization_id: "org-1", channel: "instagram_direct", source: "instagram", display_name: "Ana", status: "active", metadata: {}, created_at: at(5), updated_at: at(5) }],
    });
  };
  const load = async (db: ReturnType<typeof historyDatabase>, slug = "loja") => {
    const result = await crm.getLeadCrmWorkspaceForCompanies({ client: db.client, companies: [{ ...company(1), slug }], includeEvents: false, syncAvatars: false });
    expect(result.warnings).toBeUndefined();
    return result.leads[0].leadFile.conversations[0];
  };

  it("belongs to the agent with the account on, even before the first reply", async () => {
    expect(await load(world(false))).toMatchObject({ agentId: "eliane", agentName: "Eliane", agentAvatarUrl: "eliane.jpg" });
  });

  it("does the same for the head office's platform agents", async () => {
    expect(await load(world(true), "connectyhub-platform-whatsapp")).toMatchObject({ agentId: "eliane", agentName: "Eliane" });
  });

  it("names nobody when no agent has the account on or that agent is paused", async () => {
    expect((await load(world(false, false))).agentName).toBeNull();
    expect((await load(world(false, true, "paused"))).agentName).toBeNull();
  });
});
