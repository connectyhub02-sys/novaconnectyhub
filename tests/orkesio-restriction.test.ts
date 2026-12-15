import { describe, expect, it } from "vitest";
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
