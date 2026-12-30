import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { companyConnections, type ConnectionRows } from "@/lib/max-panel/connections";
import { attendedBy } from "@/lib/max-panel/attendance";
import { decide } from "@/lib/max-panel/policy";
const empty = (): ConnectionRows => ({ numbers: [], official: [], integrations: [], services: [], links: [], agenda: [], bing: [], social: [], payments: [], pixels: [] });
const pick = (rows: ConnectionRows, id: string) => companyConnections("a", rows).find(i => i.id === id);

describe("connected accounts for Max", () => {
  it("shows the whole catalogue, also what was never set up", () => {
    const all = companyConnections("a", empty());
    expect(all.every(i => i.state === "nunca configurada")).toBe(true);
    for (const id of ["whatsapp", "meta", "bing", "asaas", "google_drive", "youtube", "adsense"]) expect(all.map(i => i.id)).toContain(id);
    // Only our own operation links a Google calendar, so it is not offered as missing.
    expect(all.map(i => i.id)).not.toContain("google_agenda");
  });
  it("keeps companies apart and tells apart authorized from chosen", () => {
    const rows = empty();
    rows.bing = [{ organization_id: "b", status: "connected" }];
    rows.integrations = [{ organization_id: "a", provider_id: "google-growth", status: "connected", metadata: { search_console_site_url: "https://a.com/", access_token: "segredo" } }];
    rows.numbers = [{ organization_id: "a", status: "archived" }];
    expect(pick(rows, "bing")?.state).toBe("nunca configurada");
    expect(pick(rows, "whatsapp")?.state).toBe("nunca configurada");
    expect(pick(rows, "google_search")).toMatchObject({ state: "conectada", account: "https://a.com/" });
    expect(pick(rows, "google_ads")?.state).toBe("aguardando");
    expect(JSON.stringify(companyConnections("a", rows))).not.toContain("segredo");
  });
});

describe("attendance for Max", () => {
  it("tells who is answering, and an expired takeover is the agent again", () => {
    const now = Date.parse("2026-12-26T12:00:00Z");
    expect(attendedBy(null, now)).toBe("agente");
    expect(attendedBy({ human_intervention: { active: true, paused_until: "2026-12-26T13:00:00Z" } }, now)).toBe("pessoa");
    expect(attendedBy({ human_intervention: { active: true, paused_until: "2026-12-26T11:00:00Z" } }, now)).toBe("agente");
  });
  it("moves its own inbox freely, asks for a client's and before any message", () => {
    expect(decide("/api/dashboard/conversations/handoff", "POST", "pause", { panelScope: "platform_internal" })).toBe("free");
    expect(decide("/api/dashboard/conversations/handoff", "POST", "pause", {})).toBe("confirm");
    expect(decide("/api/dashboard/conversations/reply", "POST", "", { panelScope: "platform_internal" })).toBe("confirm");
    expect(decide("/api/dashboard/whatsapp-business", "POST", "block", { leadId: "a" })).toBe("free");
    expect(decide("/api/dashboard/whatsapp-business", "POST", "profile", {})).toBe("confirm");
  });
});
