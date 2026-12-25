import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { clientPanelGuide, comparePanels, panelMarks, panelNews, panelPages } from "@/lib/panel-map/model";
import { maxPanel, recordPanelRelease } from "@/lib/panel-map/releases";
import { maxActions, maxAllows, maxReads, parseMaxOperation } from "@/lib/max-internal";
import { panelNavigation } from "@/lib/ui/panel-navigation";
import { createHash } from "node:crypto";

type Row = Record<string, unknown>;
function database(rows: Row[], failure?: { code: string; message: string }) {
  return { from: () => ({
    insert: async (row: Row) => { if (!failure) rows.push({ id: rows.length + 1, ...row }); return { error: failure ?? null }; },
    select: () => ({ order: () => ({ limit: (n: number) => {
      const data = rows.slice(-n).reverse();
      return Object.assign(Promise.resolve({ data, error: null }), { maybeSingle: async () => ({ data: data[0] ?? null, error: null }) });
    } }) }),
  }) } as never;
}
afterEach(() => vi.unstubAllEnvs());

describe("mapa do painel", () => {
  it("nasce antes de cada build e conhece todos os menus", () => {
    const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts;
    expect(scripts.prebuild).toBe("node scripts/max-panel-inventory.mjs");
    const pages = panelPages();
    const missing = Object.keys(panelNavigation).filter(p => /^\/(admin|dashboard)/.test(p) && !pages[p]);
    expect(missing).toEqual([]);
    expect(pages["/admin/presenca-ias"].title).toBe("Presença nas IAs");
  });
  it("diz o que entrou, saiu, mudou de nome e foi alterado", () => {
    const page = (label: string, stamp = "a") => ({ label, stamp });
    expect(comparePanels({ "/a": page("A"), "/b": page("B"), "/c": page("C"), "/d": page("D") },
      { "/a": page("A"), "/b": page("Novo B"), "/c": page("C", "z"), "/e": page("E") })).toEqual({
      added: [{ path: "/e", label: "E" }], removed: [{ path: "/d", label: "D" }],
      renamed: [{ path: "/b", label: "Novo B", before: "B" }], edited: [{ path: "/c", label: "C" }],
    });
  });
  it("mantém as novidades em ordem e apontando para telas que existem", () => {
    const pages = panelPages();
    for (const item of panelNews) {
      expect(pages[item.path], item.path).toBeTruthy();
      expect(item.client === undefined || item.path.startsWith("/dashboard"), item.title).toBe(true);
    }
    expect(panelNews.map(n => n.date)).toEqual(panelNews.map(n => n.date).sort().reverse());
  });
});

describe("clone Eliane", () => {
  it("recebe só o painel do cliente, dentro do espaço da voz", () => {
    const guide = clientPanelGuide();
    expect(guide.length).toBeLessThanOrEqual(3900);
    expect(guide).toContain("Google Ads (/dashboard/trafego/google-ads)");
    expect(guide).toContain("Publicações (/dashboard/redes-sociais/publicacoes)");
    expect(guide).toContain("- Agenda:");
    expect(guide).not.toMatch(/\/admin|Presença nas IAs|registro\(s\)|commit|deploy|supabase|uazapi|src\//i);
  });
  it("não lê mais auditoria nem totais internos no texto", () => {
    const sync = readFileSync("src/lib/whatsapp/eliane-ecosystem-sync.ts", "utf8");
    expect(sync).toContain("const content = clientPanelGuide();");
    expect(sync).not.toContain("maintenance_audit_logs");
    expect(readFileSync("src/lib/whatsapp/eliane-agent.ts", "utf8")).not.toContain("src/app/admin");
  });
});

describe("publicações", () => {
  it("guarda cada versão uma vez e compara com a anterior", async () => {
    const rows: Row[] = [];
    await recordPanelRelease(database(rows));
    expect(rows).toHaveLength(0);
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "aaaaaaa1");
    await recordPanelRelease(database(rows));
    await recordPanelRelease(database(rows));
    expect(rows).toHaveLength(1);
    const older = panelMarks();
    delete older["/admin/presenca-ias"];
    rows[0].pages = older;
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "bbbbbbb2");
    await recordPanelRelease(database(rows));
    expect(rows[1]).toMatchObject({ previous_id: 1, changes: { added: [{ path: "/admin/presenca-ias" }], removed: [] } });
  });
  it("aceita leitura simultânea, mas não esconde falha", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "aaaaaaa1");
    await expect(recordPanelRelease(database([], { code: "23505", message: "x" }))).resolves.toBeUndefined();
    await expect(recordPanelRelease(database([], { code: "42P01", message: "x" }))).rejects.toThrow("panel_releases");
  });
});

describe("Max", () => {
  const parse = (body: object) => { const text = JSON.stringify(body); return parseMaxOperation(text, createHash("sha256").update(text).digest("base64url")); };
  it("descobre as leituras permitidas pelo próprio mapa", async () => {
    const map = await maxPanel(database([]), "panel_map", { operations_enabled: true, full_access: true }) as { reads: object; pages: object };
    expect(map.reads).toEqual(maxReads);
    const custom = await maxPanel(database([]), "panel_map", { operations_enabled: true, allowed_actions: ["panel_map"] }) as { reads: object };
    expect(Object.keys(custom.reads)).toEqual(["panel_news"]);
    expect(maxAllows({ operations_enabled: true, allowed_actions: [] }, "panel_map")).toBe(false);
  });
  it("só publica leituras, e todas são aceitas na porta assinada", () => {
    for (const action of Object.keys(maxReads)) {
      expect(parse({ action }), action).toBeTruthy();
      expect(action).not.toMatch(/save|edit|grant|confirm|create|publish/);
      expect(maxActions[action === "panel_news" ? "panel_map" : action]).toBeTruthy();
    }
    expect(parse({ action: "panel_map", organizationId: "10000000-1111-4111-8111-111111111111" })).toBeNull();
  });
});
