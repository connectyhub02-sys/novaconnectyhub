import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { detectRestriction, readActiveRestriction } from "@/lib/orkesio/restriction";

describe("restrição do WhatsApp", () => {
  it("reconhece restrição na resposta do envio", () => {
    expect(detectRestriction(403, { error: "account_restricted", message: "x" })).toEqual({ code: "account_restricted", until: null });
    expect(detectRestriction(500, { error: "send_failed", provider_code: 463 })?.code).toBe("reachout_timelock");
    expect(detectRestriction(400, { error: "invalid_request" })).toBeNull();
    expect(detectRestriction(500, "texto")).toBeNull();
  });

  it("restrição vale até o prazo, ou 24 h sem prazo", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(readActiveRestriction({ orkesio_restriction: { code: "new_chat_limit", until: "2026-12-15T13:00:00Z", at: "2026-12-15T11:00:00Z" } }, now)).not.toBeNull();
    expect(readActiveRestriction({ orkesio_restriction: { code: "new_chat_limit", until: "2026-12-15T11:59:00Z", at: "2026-12-15T11:00:00Z" } }, now)).toBeNull();
    expect(readActiveRestriction({ orkesio_restriction: { code: "account_restricted", until: null, at: "2026-12-14T13:00:00Z" } }, now)).not.toBeNull();
    expect(readActiveRestriction({ orkesio_restriction: { code: "account_restricted", until: null, at: "2026-12-14T11:00:00Z" } }, now)).toBeNull();
    expect(readActiveRestriction({}, now)).toBeNull();
  });
});

describe("número sem WhatsApp", () => {
  const client = (spoke: boolean) => {
    return { from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const m of ["select", "eq", "not", "like", "limit"]) chain[m] = () => chain;
      chain.maybeSingle = async () => ({ data: table === "whatsapp_instances" ? { organization_id: null, metadata: {} } : spoke ? { id: "x" } : null });
      return chain;
    } } as never;
  };

  it("pergunta ao WhatsApp só para quem nunca escreveu e libera em caso de dúvida", async () => {
    const { isNewContactWithoutWhatsapp } = await import("@/lib/orkesio/restriction");
    const fetchMock = vi.fn(async () => Response.json([{ query: "5511911112222", isInWhatsapp: false }]));
    vi.stubGlobal("fetch", fetchMock);
    expect(await isNewContactWithoutWhatsapp(client(false), { instanceId: "i1", target: "5511911112222", checkUrl: "https://p/chat/check", headers: { token: "t" } })).toBe(true);
    expect(await isNewContactWithoutWhatsapp(client(false), { instanceId: "i1", target: "5511911112222", checkUrl: "https://p/chat/check", headers: { token: "t" } })).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(async () => new Response("erro", { status: 500 }));
    expect(await isNewContactWithoutWhatsapp(client(false), { instanceId: "i2", target: "5511933334444", checkUrl: "https://p/chat/check", headers: {} })).toBe(false);
    expect(await isNewContactWithoutWhatsapp(client(false), { instanceId: "i2", target: "120363@g.us", checkUrl: "https://p/chat/check", headers: {} })).toBe(false);
    vi.unstubAllGlobals();
  });
});
