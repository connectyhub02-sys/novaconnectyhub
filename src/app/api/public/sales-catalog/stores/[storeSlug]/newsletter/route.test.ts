import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { newsletterConsentText, newsletterConsentVersion } from "@/lib/sales-catalog/newsletter-consent";

type Row = Record<string, unknown> & { metadata?: Record<string, unknown> };
const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]> }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    // Same rule as touch_site_visitor in the database: a visitor tied to a lead is hot.
    async rpc(_name: string, { p }: { p: Row }) {
      const rows = (db.tables.site_visitors ??= []);
      const row = rows.find((v) => v.organization_id === p.organization_id && v.visitor_cookie_id === p.visitor_cookie_id);
      const next = { organization_id: p.organization_id, visitor_cookie_id: p.visitor_cookie_id, lead_id: p.lead_id, temperature: p.lead_id ? "quente" : "frio" };
      if (row) Object.assign(row, next); else rows.push(next);
      return { data: null, error: null };
    },
    from(table: string) {
      const rows = (db.tables[table] ??= []);
      const filters: Array<(row: Row) => boolean> = [];
      let action: { kind: "select" | "insert" | "update"; value?: Row } = { kind: "select" };
      const value = (row: Row, column: string) => column.startsWith("metadata->>") ? row.metadata?.[column.slice(11)] : row[column];
      const run = () => {
        if (action.kind === "insert") {
          const row = { id: `lead-${rows.length + 1}`, ...action.value };
          rows.push(row);
          return [row];
        }
        const found = rows.filter((row) => filters.every((matches) => matches(row)));
        if (action.kind === "update") found.forEach((row) => Object.assign(row, action.value));
        return found;
      };
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: (c: string, v: unknown) => (filters.push((row) => value(row, c) === v), query),
        is: (c: string, v: unknown) => (filters.push((row) => (value(row, c) ?? null) === v), query),
        not: (c: string) => (filters.push((row) => value(row, c) != null), query),
        in: (c: string, v: unknown[]) => (filters.push((row) => v.includes(value(row, c))), query),
        or: (text: string) => (filters.push((row) => text.includes(`"${row.identity_value}"`)), query),
        insert: (v: Row) => ((action = { kind: "insert", value: v }), query),
        update: (v: Row) => ((action = { kind: "update", value: v }), query),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        single: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(resolve),
      };
      return query;
    },
  }),
}));
vi.mock("@/lib/sales-catalog/public-commerce-access", () => ({ publicCommerceBlockResponse: async () => null }));
vi.mock("@/lib/tracking/lead-context", () => ({
  resolveLeadTrackingContext: async (_: unknown, input: { leadId?: string | null }) => ({ leadId: input.leadId ?? null, leadPhone: null, conversationId: null }),
}));

import { POST } from "./route";

// Each call comes from its own address, so the per-minute limit of the route does not interfere.
let sender = 0;
const send = (body: Record<string, unknown>, slug = "loja-a", visitor?: string, extraCookie = "") => POST(
  new NextRequest(`http://localhost/api/public/sales-catalog/stores/${slug}/newsletter`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", host: "localhost", "x-forwarded-for": `10.0.0.${++sender}`, ...(visitor ? { cookie: `connecty_visitor_id=${visitor}; connecty_session_id=ses-${visitor}${extraCookie}` } : {}) },
    body: JSON.stringify(body),
  }),
  { params: Promise.resolve({ storeSlug: slug }) },
);
const newsletter = (row: Row) => row.metadata?.storefront_newsletter as Record<string, unknown>;

describe("newsletter da loja", () => {
  beforeEach(() => {
    db.tables = { organizations: [{ id: "org-a", name: "Loja A", slug: "loja-a" }, { id: "org-b", name: "Loja B", slug: "loja-b" }] };
  });

  it("salva só com e-mail e registra a autorização mostrada", async () => {
    const response = await send({ email: " Ana@Exemplo.com ", consentVersion: newsletterConsentVersion, placement: "footer" });
    expect(response.status).toBe(200);
    expect(db.tables.leads).toHaveLength(1);
    expect(db.tables.leads[0]).toMatchObject({ organization_id: "org-a", channel: "storefront", metadata: { email: "ana@exemplo.com" } });
    expect(newsletter(db.tables.leads[0]).consent).toMatchObject({ channel: "email", purpose: "marketing", email: "ana@exemplo.com", text: newsletterConsentText, placement: "footer" });
  });

  it("não duplica o contato e não mistura lojas", async () => {
    const body = { email: "ana@exemplo.com", consentVersion: newsletterConsentVersion, placement: "footer" };
    await send(body);
    await send(body);
    expect(db.tables.leads).toHaveLength(1);
    await send(body, "loja-b");
    expect(db.tables.leads.map((l) => l.organization_id)).toEqual(["org-a", "org-b"]);
  });

  it("não inventa autorização quando a página não mostrou o texto", async () => {
    await send({ email: "ana@exemplo.com" });
    expect(newsletter(db.tables.leads[0]).consent).toBeNull();
  });

  it("preserva a autorização anterior do mesmo e-mail", async () => {
    await send({ email: "ana@exemplo.com", consentVersion: newsletterConsentVersion, placement: "footer" });
    await send({ email: "ana@exemplo.com" });
    expect(newsletter(db.tables.leads[0]).consent).toMatchObject({ email: "ana@exemplo.com" });
  });

  it("recusa e-mail inválido", async () => {
    expect((await send({ email: "ana" })).status).toBe(422);
    expect(db.tables.leads ?? []).toHaveLength(0);
  });

  const coldVisitor = (id: string) => (db.tables.site_visitors ??= []).push({ organization_id: "org-a", visitor_cookie_id: id, lead_id: null, temperature: "frio" });
  const visitor = (id: string) => db.tables.site_visitors.find((row) => row.visitor_cookie_id === id);
  const identity = (id: string) => (db.tables.lead_web_identities ?? []).find((row) => row.identity_value === id);

  it("transforma o visitante frio em lead quente com o mesmo histórico", async () => {
    coldVisitor("v1");
    db.tables.lead_web_identities = [{ id: "i1", organization_id: "org-a", identity_type: "visitor_cookie", identity_value: "v1", lead_id: null }];
    db.tables.commerce_sessions = [{ organization_id: "org-a", visitor_cookie_id: "v1", lead_id: null }];
    await send({ email: "ana@exemplo.com" }, "loja-a", "v1");
    const leadId = db.tables.leads[0].id;
    expect(visitor("v1")).toMatchObject({ lead_id: leadId, temperature: "quente" });
    expect(identity("v1")).toMatchObject({ lead_id: leadId });
    expect(db.tables.commerce_sessions[0].lead_id).toBe(leadId);
    expect(db.tables.leads[0].metadata?.lead_temperature).toBe("hot");
    expect(db.tables.intelligence_events[0]).toMatchObject({ source_id: "v1", payload: { lead_id: leadId, visitor_cookie_id: "v1" } });
  });

  it("não entrega a outro navegador o contato de quem já usa o e-mail", async () => {
    await send({ email: "ana@exemplo.com" }, "loja-a", "v1");
    coldVisitor("v2");
    const response = await send({ email: "ana@exemplo.com" }, "loja-a", "v2");
    expect(db.tables.leads).toHaveLength(1);
    expect(visitor("v2")).toMatchObject({ lead_id: db.tables.leads[0].id, temperature: "quente" });
    expect(identity("v2")).toBeUndefined();
    expect(await response.json()).not.toHaveProperty("leadId");
  });

  it("reaproveita o lead do navegador e guarda o e-mail anterior", async () => {
    await send({ email: "ana@exemplo.com" }, "loja-a", "v1");
    await send({ email: "ana.nova@exemplo.com" }, "loja-a", "v1");
    expect(db.tables.leads).toHaveLength(1);
    expect(db.tables.leads[0].metadata).toMatchObject({ email: "ana.nova@exemplo.com", previous_emails: ["ana@exemplo.com"] });
  });

  it("respeita quem desligou o rastreamento", async () => {
    await send({ email: "ana@exemplo.com" }, "loja-a", "v1", "; connecty_tracking_disabled=true");
    expect(db.tables.leads).toHaveLength(1);
    expect(db.tables.site_visitors ?? []).toHaveLength(0);
    expect(identity("v1")).toBeUndefined();
  });
});
