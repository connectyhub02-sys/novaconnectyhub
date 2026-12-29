import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
const send = vi.hoisted(() => vi.fn());
const account = vi.hoisted(() => ({ signedUp: null as string | null, intent: "platform" }));
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({ fetchWhatsappOutbound: send }));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://provider.test" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ hashCredentialValue: (v: string) => `h:${v}`, decryptCredentialValue: (v: string) => v }));
vi.mock("@/lib/sales-catalog/mercado-pago", () => ({ getAppBaseUrl: () => "https://painel.test" }));
vi.mock("@/lib/account/signup-completion", () => ({
  ensureTrialForCompletedSignup: vi.fn(async () => null),
  formatBrazilPhone: (v: string) => `+${v}`,
  getAccountCompletionStatusForUser: async () => ({ signupCompletedAt: account.signedUp }),
  loadSignupWhatsappTransport: async () => ({ instance: { phone_number: "551188887777" } }),
  markSignupCompleteIfReady: async () => ({ isComplete: true, fullName: "MARIA da silva" }),
  normalizeBrazilPhone: (v: string | null) => { const d = String(v ?? "").replace(/\D/g, ""); const n = d.length === 10 || d.length === 11 ? `55${d}` : d; return /^55\d{10,11}$/.test(n) ? n : null; },
  syncVerifiedPhoneWhatsappAvatar: async () => null,
}));
import { claimWhatsappRelease, readReleaseCode, readWhatsappRelease, sendReleaseMessages, startWhatsappRelease } from "../src/lib/account/whatsapp-release";

type Row = Record<string, unknown>;
/** Tiny in-memory tables: only the filters this flow uses. */
function database() {
  const tables: Record<string, Row[]> = { account_phone_verification_codes: [], profiles: [{ id: "ana", phone_normalized: null, phone_verified_at: null }], conversation_messages: [] };
  const from = (name: string) => {
    let rows = tables[name].slice(), patch: Row | null = null, single = false;
    const filter = (test: (row: Row) => boolean) => { rows = rows.filter(test); return q; };
    const q: Record<string, unknown> = {
      select: () => q, order: () => { rows.reverse(); return q; }, returns: () => q, limit: (n: number) => { rows = rows.slice(0, n); return q; },
      eq: (k: string, v: unknown) => filter(r => r[k] === v), neq: (k: string, v: unknown) => filter(r => r[k] !== v),
      in: (k: string, v: unknown[]) => filter(r => v.includes(r[k])), is: (k: string, v: unknown) => filter(r => (r[k] ?? null) === v),
      not: (k: string) => filter(r => (r[k] ?? null) !== null), gte: (k: string, v: string) => filter(r => String(r[k] ?? "") >= v),
      update: (v: Row) => { patch = v; return q; },
      insert: (v: Row) => { const row = { id: `id-${tables[name].length + 1}`, status: "pending", created_at: new Date().toISOString(), ...v }; tables[name].push(row); rows = [row]; return q; },
      single: () => { single = true; return q; }, maybeSingle: () => { single = true; return q; },
      then: (ok: (v: unknown) => unknown) => { if (patch) rows.forEach(r => Object.assign(r, patch)); return Promise.resolve({ data: single ? rows[0] ?? null : rows, count: rows.length, error: null }).then(ok); },
    };
    return q;
  };
  const rpc = vi.fn(async () => ({ data: null, error: null }));
  const client = { from, rpc, auth: { admin: { getUserById: async () => ({ data: { user: { user_metadata: { signup_intent: account.intent } } } }) } } } as unknown as SupabaseClient;
  return { tables, client, rpc };
}
const person = "5547999998888";
beforeEach(() => { account.signedUp = null; account.intent = "platform"; send.mockReset(); send.mockResolvedValue(new Response("{}")); });

describe("the client writes first and the code releases the account", () => {
  it("releases the right account and welcomes once, without creating a company", async () => {
    const db = database(), started = await startWhatsappRelease(db.client, { userId: "ana", phone: "(47) 99999-8888" });
    expect(started.message).toContain(started.code); expect(started.number).toBe("5511988887777");
    expect(JSON.stringify(db.tables)).not.toContain(started.code.slice(3) + '"}'); expect(send).not.toHaveBeenCalled();
    expect(await readWhatsappRelease(db.client, { userId: "ana", id: started.id })).toMatchObject({ state: "waiting" });
    // WhatsApp reports this mobile without the ninth digit.
    const claim = await claimWhatsappRelease(db.client, { text: started.message, phone: "554799998888" });
    expect(claim?.released).toEqual({ userId: "ana", phone: person, firstName: "Maria", welcome: true, path: "/dashboard/comecar" });
    expect(db.tables.profiles[0]).toMatchObject({ phone_normalized: person }); expect(db.tables.profiles[0].phone_verified_at).toBeTruthy();
    expect(db.rpc).not.toHaveBeenCalled();
    expect(await readWhatsappRelease(db.client, { userId: "ana", id: started.id })).toMatchObject({ state: "released" });
    const repeated = await claimWhatsappRelease(db.client, { text: started.message, phone: person });
    expect(repeated?.released).toBeUndefined(); expect(repeated?.note).toContain("já foi liberada");
  });

  it("accepts an older message of the same person and adopts the number that wrote", async () => {
    const db = database(), first = await startWhatsappRelease(db.client, { userId: "ana", phone: person });
    const second = await startWhatsappRelease(db.client, { userId: "ana", phone: person });
    const claim = await claimWhatsappRelease(db.client, { text: first.message, phone: "5521977776666" });
    expect(claim?.released?.phone).toBe("5521977776666");
    expect(await readWhatsappRelease(db.client, { userId: "ana", id: second.id })).toMatchObject({ state: "released" });
  });

  it("never releases with a wrong, expired or foreign-number code, and tells the agent why", async () => {
    const db = database();
    expect(await claimWhatsappRelease(db.client, { text: "Oi, vi que vocês estão chegando na CHEGARAM", phone: person })).toBeNull();
    expect((await claimWhatsappRelease(db.client, { text: "código CH-ABCDEF", phone: person }))?.note).toContain("não existe");
    const started = await startWhatsappRelease(db.client, { userId: "ana", phone: person });
    expect((await claimWhatsappRelease(db.client, { text: started.message, phone: null }))?.note).toContain("não foi liberada");
    db.tables.profiles.push({ id: "bia", phone_normalized: "554799998888", phone_verified_at: "2026-01-01" });
    expect((await claimWhatsappRelease(db.client, { text: started.message, phone: person }))?.note).toContain("outro cadastro");
    expect(await readWhatsappRelease(db.client, { userId: "ana", id: started.id })).toMatchObject({ state: "failed" });
    await expect(startWhatsappRelease(db.client, { userId: "ana", phone: person })).rejects.toThrow("outro cadastro");
    const old = await startWhatsappRelease(db.client, { userId: "ana", phone: "5521977776666" });
    db.tables.account_phone_verification_codes.at(-1)!.expires_at = "2026-01-01T00:00:00Z";
    expect((await claimWhatsappRelease(db.client, { text: old.message, phone: "5521977776666" }))?.note).toContain("venceu");
    expect(db.tables.profiles[0].phone_verified_at).toBeNull();
  });

  it("keeps the confirmed number until the new one writes, and does not welcome again", async () => {
    const db = database(); account.signedUp = "2026-01-01"; Object.assign(db.tables.profiles[0], { phone_normalized: person, phone_verified_at: "2026-01-01" });
    const started = await startWhatsappRelease(db.client, { userId: "ana", phone: "5521977776666" });
    expect(db.tables.profiles[0].phone_normalized).toBe(person);
    expect((await claimWhatsappRelease(db.client, { text: started.message, phone: "5521977776666" }))?.released).toMatchObject({ welcome: false, path: "/dashboard/minha-conta" });
  });

  it("prepares only the service workspace for who came for consultations", async () => {
    const db = database(); account.intent = "intelligence_service";
    const started = await startWhatsappRelease(db.client, { userId: "ana", phone: person });
    expect((await claimWhatsappRelease(db.client, { text: started.message, phone: person }))?.released?.path).toBe("/dashboard/consultas?tab=creditos");
    expect(db.rpc).toHaveBeenCalledWith("ensure_intelligence_workspace", { p_user: "ana" });
  });

  it("sends the short notice, then the photo with the way back, even if the first one is lost", async () => {
    const db = database(), wait = vi.fn(async () => undefined);
    send.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    await sendReleaseMessages(db.client, { account: { userId: "ana", phone: person, firstName: "Maria", welcome: true, path: "/dashboard/comecar" }, organizationId: "org", conversationId: "c", leadId: "l", tokenEncrypted: "t", instanceId: "i" }, wait);
    const bodies = send.mock.calls.map(call => JSON.parse(call[1].body));
    expect(bodies[0].text).toBe("Oi, Maria! Tudo bem? Só um momentinho, já estou liberando a sua conta.");
    expect(bodies[1]).toMatchObject({ number: person, type: "button", file: "https://painel.test/brand/conta-liberada.jpg", choices: ["Voltar ao painel|https://painel.test/dashboard/comecar"] });
    expect(db.tables.conversation_messages).toHaveLength(1);
  });

  it("reads the code in any case", () => { expect(readReleaseCode("código ch-ab2cde.")).toBe("AB2CDE"); });
});
