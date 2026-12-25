import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { newsletterConsentText, newsletterConsentVersion } from "@/lib/sales-catalog/newsletter-consent";

type Row = Record<string, unknown> & { metadata?: Record<string, unknown> };
const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]> }));

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from(table: string) {
      const rows = (db.tables[table] ??= []);
      const filters: Array<[string, unknown]> = [];
      let action: { kind: "select" | "insert" | "update"; value?: Row } = { kind: "select" };
      const value = (row: Row, column: string) => column.startsWith("metadata->>") ? row.metadata?.[column.slice(11)] : row[column];
      const run = () => {
        if (action.kind === "insert") {
          const row = { id: `lead-${rows.length + 1}`, ...action.value };
          rows.push(row);
          return [row];
        }
        const found = rows.filter((row) => filters.every(([c, v]) => value(row, c) === v));
        if (action.kind === "update") found.forEach((row) => Object.assign(row, action.value));
        return found;
      };
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: (c: string, v: unknown) => (filters.push([c, v]), query),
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
  resolveLeadTrackingContext: async () => ({ leadId: null, leadPhone: null, conversationId: null }),
}));

import { POST } from "./route";

const send = (body: Record<string, unknown>, slug = "loja-a") => POST(
  new NextRequest(`http://localhost/api/public/sales-catalog/stores/${slug}/newsletter`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", host: "localhost" },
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
});
