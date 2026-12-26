import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: vi.fn(async (id: string) => ({ billing_organization_id: id, allowed: true })) }));
import { creditFindings, findSupportPerson, friendlyUse, runSupportTool, supportToolInstructionLines, type SupportSession } from "@/lib/support/client-support";
import { hidePasswordCode, passwordLink } from "@/lib/support/password-link";
import { redactProviderSecrets } from "@/lib/whatsapp/webhook-ingest";
import { decide } from "@/lib/max-panel/policy";

type Row = Record<string, unknown>;
/** Each table answers with what the test gave it; what is written is kept. */
function fake(tables: Record<string, unknown>, writes: [string, Row][] = []) {
  const from = (table: string) => {
    const result = { data: tables[table] ?? null, error: null }, chain: Record<string, unknown> = {};
    for (const k of ["select", "eq", "neq", "gte", "gt", "is", "not", "match", "order", "limit", "returns", "update"]) chain[k] = () => chain;
    chain.insert = (row: Row) => { writes.push([table, row]); if (tables[table] === undefined) result.data = { id: "case-1" }; return chain; };
    chain.single = chain.maybeSingle = async () => ({ ...result, data: Array.isArray(result.data) ? result.data[0] ?? null : result.data });
    chain.then = (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok);
    return chain;
  };
  return { client: { from, auth: { admin: { generateLink: vi.fn(async () => ({ data: { properties: { hashed_token: "tok_1234567890abcdefghij" } }, error: null })) } } } as never, writes };
}
const person = { id: "p1", email: "cliente@exemplo.test", full_name: "Ana Souza", phone_verified_at: "2026-12-01", is_platform_admin: false };
const session = (client: never, over: Partial<SupportSession> = {}): SupportSession => ({ client, person, leadId: "l1", conversationId: "c1", runId: "r1", sendText: vi.fn(async () => ({})), assertCurrent: vi.fn(async () => ({})), ...over });
const member = { organization_members: [{ role: "owner", organization: { id: "o1", name: "Loja da Ana", status: "active", plan_code: "pro" } }] };
afterEach(() => vi.clearAllMocks());

describe("credit diagnosis", () => {
  const use = (id: string, credits: number, status = "completed") => ({ id, feature_code: "chat_completion", status, connecty_charge_credits: credits, billing_mode: "customer_billable", occurred_at: "2026-12-24" });
  const debit = (id: string, credits: number) => ({ transaction_type: "debit", amount_credits: -credits, usage_event_id: id, description: null, created_at: "2026-12-24" });
  it("does not call high use a mistake", () => expect(creditFindings([use("a", 5000)], [debit("a", 5000)])).toEqual([]));
  it("points out what the records prove", () => {
    const found = creditFindings([use("a", 5), use("b", 7, "failed"), use("c", 3)], [debit("a", 5), debit("a", 5), debit("b", 7), debit("c", 30)]);
    expect(found).toHaveLength(3); expect(found.join(" ")).toMatch(/mais de uma vez.*falharam.*valor diferente/);
  });
  it("names the uses in plain words", () => { expect(friendlyUse("external_ai_generation")).toContain("API"); expect(friendlyUse("chat_completion")).toContain("WhatsApp"); });
});

describe("limits of the clone Eliane", () => {
  it("opens no account to a number that is not of one", async () => {
    const { client, writes } = fake(member);
    expect(await runSupportTool(session(client, { person: null }), "consultar_conta_do_cliente", { assunto: "creditos" })).toMatchObject({ ok: false });
    expect(await runSupportTool(session(client, { person: null }), "enviar_link_nova_senha", { confirmado: true })).toMatchObject({ ok: false });
    expect(writes).toEqual([]);
  });
  it("trusts no number shared by two accounts", async () => expect(await findSupportPerson(fake({ profiles: [person, person] }).client, "+5511999990000")).toBeNull());
  it("sends the link only to a confirmed number, after a yes, and never returns it", async () => {
    const { client, writes } = fake({ support_actions: [] }), s = session(client);
    expect(await runSupportTool(s, "enviar_link_nova_senha", {})).toMatchObject({ ok: false });
    const result = await runSupportTool(s, "enviar_link_nova_senha", { confirmado: true });
    expect(result.ok).toBe(true); expect(JSON.stringify([result, writes])).not.toContain("tok_");
    expect(vi.mocked(s.sendText).mock.calls[0][0]).toContain("/nova-senha?c=tok_1234567890abcdefghij");
    for (const over of [{ phone_verified_at: null }, { is_platform_admin: true }]) expect(await runSupportTool(session(client, { person: { ...person, ...over } }), "enviar_link_nova_senha", { confirmado: true })).toMatchObject({ ok: false });
  });
  it("stops after three links in an hour", async () => expect(await runSupportTool(session(fake({ support_actions: [{}, {}, {}] }).client), "enviar_link_nova_senha", { confirmado: true })).toMatchObject({ ok: false }));
  it("passes the case to Max with the numbers read now and tells him", async () => {
    const { client, writes } = fake({ ...member, credit_wallets: { balance_credits: 90, reserved_credits: 10 }, usage_events: [], credit_transactions: [], max_internal_identity: { id: "max" } });
    expect(await runSupportTool(session(client), "passar_caso_ao_supervisor", { assunto: "creditos", resumo: "Os créditos sumiram ontem" })).toMatchObject({ ok: true });
    const byTable = Object.fromEntries(writes);
    expect(byTable.support_cases).toMatchObject({ organization_id: "o1", subject: "creditos", evidence: { saldo_disponivel: 80 } });
    expect(byTable.max_agenda_orders).toMatchObject({ device: "max", action: "add" });
  });
  it("has no tool that gives credits", () => expect(supportToolInstructionLines.join(" ")).toContain("nunca concede"));
});

describe("password link", () => {
  it("never stays in a stored message", () => {
    const text = `Link:\n${passwordLink("https://x.test", "abc-DEF_123")}\n\nEle vale`;
    expect(hidePasswordCode(text)).toBe("Link:\nhttps://x.test/nova-senha?c=[protegido]\n\nEle vale");
    expect(JSON.stringify(redactProviderSecrets({ message: { content: [text] } }))).not.toContain("abc-DEF_123");
  });
});
it("lets Max follow a case alone, but a lesson waits for the owner", () => {
  expect(decide("/api/admin/suporte", "POST", "update", { state: "resolved" })).toBe("free");
  expect(decide("/api/admin/suporte", "POST", "update", { state: "resolved", lesson: "x" })).toBe("confirm");
});
