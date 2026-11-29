import { describe, expect, it, vi } from "vitest";
import { summarizeOfficialConnections } from "../src/lib/meta/whatsapp-connection-summary";
import { serverModuleHarness } from "./helpers/server-module-harness";

const connected = { status: "connected", coexistence: true, webhook_subscribed: true, display_phone: "+55 11 0000-1234", verified_name: "Empresa de teste" };

describe("official WhatsApp connection cards", () => {
  it("distinguishes coexistence from ordinary Cloud API", () => {
    expect(summarizeOfficialConnections([connected])).toMatchObject({ status: "Conectada · Coexistência", tone: "ok" });
    expect(summarizeOfficialConnections([{ ...connected, coexistence: false }])).toMatchObject({ status: "Conectada · Cloud API", tone: "ok" });
  });
  it("does not confuse query failure, no connection and disconnected history", () => {
    expect(summarizeOfficialConnections(null)).toMatchObject({ status: "Consulta indisponível", tone: "attention" });
    expect(summarizeOfficialConnections([]).status).toBe("Não conectada");
    expect(summarizeOfficialConnections([{ ...connected, status: "disconnected" }])).toEqual({ status: "Não conectada", tone: "idle", account: null });
  });
  it("keeps a connected number visible when webhook setup is pending", () => {
    expect(summarizeOfficialConnections([{ ...connected, webhook_subscribed: false }])).toMatchObject({ status: "Conectada · Coexistência · Configuração pendente", tone: "attention" });
  });
  it("summarizes multiple active numbers without counting disconnected history", () => {
    expect(summarizeOfficialConnections([connected, { ...connected, coexistence: false }, { ...connected, status: "disconnected" }])).toEqual({
      status: "2 números conectados · Coexistência e Cloud API", tone: "ok", account: "1 em coexistência · 1 na Cloud API",
    });
  });
});

const { officialConnectionSummaries } = serverModuleHarness<typeof import("../src/lib/meta/whatsapp-connection-overview")>("src/lib/meta/whatsapp-connection-overview.ts", {
  "./whatsapp-connection-summary": { summarizeOfficialConnections },
});
it("scopes database reads and summaries to the authorized organizations, without credentials", async () => {
  const filter = vi.fn().mockResolvedValue({ data: [{ ...connected, organization_id: "own" }, { ...connected, organization_id: "other" }], error: null });
  const select = vi.fn<(columns: string) => { in: typeof filter }>(() => ({ in: filter }));
  const from = vi.fn(() => ({ select }));
  const result = await officialConnectionSummaries({ from } as never, ["own", "empty", "own"]);
  expect(filter).toHaveBeenCalledWith("organization_id", ["own", "empty"]);
  expect(select.mock.calls[0]?.[0]).not.toMatch(/token|permissions|\*/);
  expect(Object.keys(result)).toEqual(["own", "empty"]);
  expect(result.own.status).toBe("Conectada · Coexistência");
  expect(result.empty.status).toBe("Não conectada");
});
it("does not query an unscoped table when the user has no company", async () => {
  const from = vi.fn();
  expect(await officialConnectionSummaries({ from } as never, [])).toEqual({});
  expect(from).not.toHaveBeenCalled();
});
it("shows unavailable for database failures instead of claiming disconnection", async () => {
  const from = () => ({ select: () => ({ in: async () => ({ data: null, error: { code: "42P01" } }) }) });
  expect((await officialConnectionSummaries({ from } as never, ["own"])).own.status).toBe("Consulta indisponível");
});
