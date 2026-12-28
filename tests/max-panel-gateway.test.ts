import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const office = "11111111-1111-4111-8111-111111111111", unit = "22222222-2222-4222-8222-222222222222", customer = "33333333-3333-4333-8333-333333333333";
vi.mock("@/lib/admin/operation-units", () => ({ listOperationUnits: async () => [{ id: office }, { id: unit }] }));
const seen = vi.hoisted(() => ({ calls: [] as { who: unknown; url: string; body: unknown; origin: string | null }[], reply: (() => Response.json({ ok: true })) as () => Response }));
vi.mock("@/lib/max-panel/handlers", async () => {
  const { actingAdmin } = await import("@/lib/supabase/acting-admin");
  const handler = async (r: Request) => {
    const text = await r.text().catch(() => "");
    seen.calls.push({ who: actingAdmin(), url: r.url, body: text.startsWith("{") ? JSON.parse(text) : text, origin: r.headers.get("origin") });
    return seen.reply();
  };
  return { panelHandlers: new Proxy({}, { get: () => async () => ({ GET: handler, POST: handler, PATCH: handler, DELETE: handler }) }) };
});
import contracts from "@/lib/max-panel/contracts.json";
import { panelActions } from "@/lib/max-panel/catalog";
import { applyEdits, findRoute, maxPanelGateway } from "@/lib/max-panel/gateway";
import { guides } from "@/lib/max-panel/guides";
import { compact, decide, withoutSecrets } from "@/lib/max-panel/policy";
import { actingAdmin } from "@/lib/supabase/acting-admin";

type Row = Record<string, unknown>;
const rows: Row[] = [];
/** Enough of the database for this table: filters by equality and by date. */
const client = { from: () => {
  let patch: Row | null = null, fields: Row = {}, after = "";
  const match = () => rows.filter(r => Object.entries(fields).every(([k, v]) => r[k] === v) && (!after || String(r.created_at) > after));
  const chain: Row = {
    insert: async (r: Row) => { rows.push({ created_at: new Date().toISOString(), ...r }); return { error: null }; },
    update: (p: Row) => { patch = p; return chain; }, select: () => chain, order: () => chain, limit: () => chain,
    eq: (k: string, v: unknown) => { fields = { ...fields, [k]: v }; return chain; }, gt: (_: string, v: string) => { after = v; return chain; },
    maybeSingle: async () => { const [r] = match(); if (r && patch) Object.assign(r, patch); return { data: r ?? null, error: null }; },
    then: (done: (v: unknown) => void) => { const found = match(); if (patch) found.forEach(r => Object.assign(r, patch)); done({ data: found, count: found.length, error: null }); },
  };
  return chain;
} } as never;
const ask = (input: Row) => maxPanelGateway(client, input, "dono", "aparelho") as Promise<Row>;
beforeEach(() => { rows.length = 0; seen.calls.length = 0; seen.reply = () => Response.json({ ok: true }); vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://painel.test"); });

describe("o que o Max pode no painel", () => {
  it("pergunta antes de gastar, apagar ou mexer em campanha no ar", () => {
    const g = "/api/dashboard/google-ads", m = "/api/dashboard/meta-campaign-control", l = "/api/dashboard/voice-pilot";
    for (const [route, action, body] of [[g, "publish", {}], [g, "budget", {}], [g, "remove", {}], [g, "status", { status: "ENABLED" }], [g, "ai_generate", {}], [g, "add_keywords", {}],
      [m, "activate", {}], [m, "budget", {}], ["/api/dashboard/meta-campaigns", "activate", {}], ["/api/dashboard/meta-ads-planning", "boost", {}],
      ["/api/dashboard/agenda", "cancel", {}], ["/api/dashboard/agenda", "book", {}], [l, "recording-delete", {}], [l, "receiver", { control: "outbound", value: true }], [l, "receiver", { policy: {} }],
      ["/api/dashboard/voice-agents", "start_call", {}], ["/api/admin/billing/credits", "", {}], ["/api/admin/billing/refunds", "", {}], ["/api/admin/whatsapp/internal", "send_test", {}], ["/api/admin/whatsapp/internal", "archive_agent", {}]] as [string, string, Row][])
      expect(decide(route, "POST", action, body), `${route} ${action}`).toBe("confirm");
    expect(decide("/api/dashboard/companies", "DELETE", "", {})).toBe("confirm");
    expect(decide("/api/dashboard/tela-nova", "POST", "qualquer", {})).toBe("confirm");
  });
  it("faz na hora o que não gasta e para o que está gastando", () => {
    expect(decide("/api/dashboard/google-ads", "POST", "status", { status: "PAUSED" })).toBe("free");
    expect(decide("/api/dashboard/meta-campaign-control", "POST", "pause")).toBe("free");
    expect(decide("/api/dashboard/voice-pilot", "POST", "receiver", { control: "outbound", value: false })).toBe("free");
    expect(decide("/api/dashboard/voice-pilot", "POST", "receiver", { control: "muted", value: false })).toBe("confirm");
    expect(decide("/api/dashboard/voice-pilot", "POST", "receiver", {})).toBe("read");
    expect(decide("/api/admin/whatsapp/internal", "PATCH", "", { agentPrompt: "x" })).toBe("free");
    expect(decide("/api/admin/whatsapp/internal", "PATCH", "", { channelConfig: {} })).toBe("confirm");
  });
  it("prepara o envio de um vídeo sem perguntar, mas publicar pergunta, e o código não fica no histórico", async () => {
    seen.reply = () => Response.json({ id: "envio", token: "codigo-de-uso-unico" });
    const r = await ask({ action: "panel_change", path: "/api/dashboard/social/phone-upload", input: { shell: "admin", companyId: "$company" } });
    expect(r).toMatchObject({ state: "done", answer: { id: "envio", token: "codigo-de-uso-unico" } });
    expect(seen.calls[0].body).toMatchObject({ companyId: office });
    expect(JSON.stringify(rows)).not.toContain("codigo-de-uso-unico");
    expect(decide("/api/dashboard/social/publishing", "POST", "republish", { mode: "now" })).toBe("confirm");
  });
  it("entende a empresa em uso também nas leituras", async () => {
    await ask({ action: "panel_open", path: "/api/dashboard/social/performance", params: { shell: "admin", companyId: "$company" } });
    expect(new URL(seen.calls[0].url).searchParams.get("companyId")).toBe(office);
  });
  it("nunca chega em senhas, chaves, cartões e acessos", () => {
    for (const r of ["/api/admin/credentials", "/api/admin/users/access-link", "/api/admin/users/assisted-access", "/api/dashboard/account/security", "/api/dashboard/billing/payment-methods",
      "/api/dashboard/integrations/credentials", "/api/dashboard/integrations/meta/connect", "/api/admin/infrastructure/[project]/migrations", "/api/admin/billing/mercado-pago/connect"]) {
      expect(Object.keys(contracts)).toContain(r);
      expect(decide(r, "GET", ""), r).toBe("blocked");
      expect(decide(r, "POST", ""), r).toBe("blocked");
    }
    expect(decide("/api/admin/whatsapp/internal", "POST", "copy_migration_credential")).toBe("blocked");
    expect(decide("/api/dashboard/sales-catalog", "POST", "save_mercado_pago_webhook_secret")).toBe("blocked");
    expect(decide("/api/admin/users", "DELETE", "")).toBe("blocked");
  });
  it("esconde chaves nas respostas e mantém o que ele precisa para agir", () => {
    const out = withoutSecrets({ instance_token_encrypted: "abc", access_token: "x", token: "comentario", list: ["AIza" + "a".repeat(35)], url: "https://a.b/c?token=segredo&x=1", tokenReady: true }) as Row;
    expect(out).toEqual({ instance_token_encrypted: "[protegido]", access_token: "[protegido]", token: "comentario", list: ["[protegido]"], url: "https://a.b/c?token=…&x=1", tokenReady: true });
  });
  it("encolhe respostas grandes dizendo o que ficou de fora", () => {
    const small = JSON.stringify(compact({ rows: Array.from({ length: 500 }, (_, i) => ({ id: i, text: "a".repeat(300) })) }));
    expect(small.length).toBeLessThanOrEqual(14000);
    expect(small).toContain("itens)");
  });
});

describe("a porta", () => {
  it("lê como o dono, sem deixar a identidade aberta depois", async () => {
    const out = await ask({ action: "panel_open", path: "/api/dashboard/agenda", params: { from: "2026-12-28" } });
    expect(out.answer).toEqual({ ok: true });
    expect(seen.calls[0]).toMatchObject({ who: { userId: "dono", unitId: office }, url: "https://painel.test/api/dashboard/agenda?from=2026-12-28", origin: "https://painel.test" });
    expect(actingAdmin()).toBeNull();
    expect(rows).toHaveLength(0);
  });
  it("aplica o que é livre e guarda o recibo", async () => {
    const out = await ask({ action: "panel_change", path: "/api/dashboard/agenda", input: { action: "block", resourceId: "r", requestKey: "$uuid" } });
    expect(out).toMatchObject({ state: "done", applied: true });
    expect((seen.calls[0].body as Row).requestKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(rows[0]).toMatchObject({ level: "free", state: "done" });
  });
  it("espera o sim, executa uma vez só e respeita o não", async () => {
    const order = { action: "panel_change", path: "/api/dashboard/google-ads", input: { action: "budget", id: "1", daily: 50, confirmedDaily: 50 } };
    const first = await ask(order);
    expect(first.state).toBe("waiting"); expect(seen.calls).toHaveLength(0);
    expect(await ask({ action: "panel_confirm", receiptId: first.receiptId })).toMatchObject({ state: "done" });
    expect(await ask({ action: "panel_confirm", receiptId: first.receiptId })).toHaveProperty("error");
    expect(seen.calls).toHaveLength(1);
    const second = await ask(order);
    await ask({ action: "panel_cancel", receiptId: second.receiptId });
    expect(await ask({ action: "panel_confirm", receiptId: second.receiptId })).toHaveProperty("error");
    const old = await ask(order);
    rows.at(-1)!.created_at = new Date(Date.now() - 6 * 60000).toISOString();
    expect(await ask({ action: "panel_confirm", receiptId: old.receiptId })).toHaveProperty("error");
    expect(seen.calls).toHaveLength(1);
  });
  it("não confunde recusa com dúvida", async () => {
    const order = { action: "panel_change", path: "/api/dashboard/agenda", input: { action: "set_enabled", enabled: true } };
    seen.reply = () => Response.json({ error: "Confira o horário." }, { status: 400 });
    expect(await ask(order)).toMatchObject({ state: "refused", applied: false, error: "Confira o horário." });
    seen.reply = () => Response.json({ error: "Meta não respondeu", uncertain: true }, { status: 400 });
    expect(await ask(order)).toMatchObject({ state: "uncertain", applied: false });
  });
  it("recusa empresa de cliente, senha no pedido, leitura que muda e rota inventada", async () => {
    for (const input of [
      { action: "panel_open", path: "/api/dashboard/agenda", params: { companyId: customer } },
      { action: "panel_open", path: "/api/dashboard/agenda", unitId: customer },
      { action: "panel_change", path: "/api/admin/billing/platform-settings", method: "PATCH", input: { api_key: "x" } },
      { action: "panel_open", path: "/api/dashboard/agenda", method: "POST", input: { action: "set_enabled", enabled: true } },
      { action: "panel_open", path: "/api/internal/max/context" },
      { action: "panel_open", path: "/api/admin/credentials" },
      { action: "panel_open", path: "/api/dashboard/../admin/credentials" },
    ]) expect(await ask(input), JSON.stringify(input)).toHaveProperty("error");
    expect(seen.calls).toHaveLength(0);
  });
  it("para depois de muitas mudanças em uma hora", async () => {
    for (let i = 0; i < 120; i++) rows.push({ device: "aparelho", created_at: new Date().toISOString() });
    expect(await ask({ action: "panel_change", path: "/api/dashboard/agenda", input: { action: "set_enabled", enabled: false } })).toHaveProperty("error");
  });
  it("muda só o trecho pedido das instruções", () => {
    const text = "Você é a Eliane. Fale com calma e responda sobre a plataforma. Preço só com tabela.";
    expect(applyEdits(text, [{ find: "com calma", replace: "com alegria $&" }]).next).toContain("Fale com alegria $& e responda");
    expect(applyEdits(text, [{ find: "", replace: "Novo aviso." }]).next).toMatch(/tabela\.\n\nNovo aviso\.$/);
    expect(() => applyEdits(text, [{ find: "e", replace: "x" }])).toThrow("mais de uma vez");
    expect(() => applyEdits(text, [{ find: "inexistente", replace: "x" }])).toThrow("Não achei");
    expect(() => applyEdits(text, [{ find: text, replace: "" }])).toThrow("vazias");
  });
});

describe("o catálogo de ações", () => {
  it("acha a tela pelo assunto e só cita rotas que existem", () => {
    for (const g of guides) for (const r of g.routes) expect(Object.keys(contracts), r).toContain(r);
    expect(panelActions("agenda")).toMatchObject({ area: "Agenda" });
    expect(panelActions("instruções da clone Eliane")).toMatchObject({ area: "Clone Eliane" });
    expect(panelActions("ligações")).toMatchObject({ area: "Ligações" });
    expect(JSON.stringify(panelActions("google ads"))).toContain("pede confirmação");
    for (const q of ["agenda", "meta ads", "google ads", "ligações", "eliane", "loja", "planos", "automações"]) expect(JSON.stringify(panelActions(q)).length, q).toBeLessThan(16000);
    expect(JSON.stringify(panelActions("/api/admin/credentials"))).toContain("só na tela".replace("s", "S").toLowerCase());
  });
  it("prefere a rota própria ao identificador", () => {
    expect(findRoute(`/api/admin/agents/${unit}/prompt`)).toMatchObject({ route: "/api/admin/agents/[agentId]/prompt", params: { agentId: unit } });
    expect(findRoute("/api/dashboard/voice/qualquer/coisa")).toBeNull();
  });
  it("as ações dos guias existem na lista automática", () => {
    const has = (route: string, action: string) => (contracts as unknown as Record<string, Record<string, { actions?: Row }>>)[route]?.POST?.actions?.[action];
    for (const a of ["set_enabled", "create_resource", "block", "availability"]) expect(has("/api/dashboard/agenda", a), a).toBeDefined();
    for (const a of ["status", "budget", "publish", "draft_save", "ai_quote"]) expect(has("/api/dashboard/google-ads", a), a).toBeDefined();
  });
});
