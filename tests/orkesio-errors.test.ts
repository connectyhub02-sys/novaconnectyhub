import { describe, expect, it } from "vitest";
import { describeOrkesioRestriction, parseOrkesioError } from "@/lib/orkesio/errors";

describe("erros do Orkesio", () => {
  it("lê o código e repete só o que é temporário", () => {
    const limited = parseOrkesioError(429, { error: "rate_limited", message: "devagar" }, "3");
    expect(limited.code).toBe("rate_limited");
    expect(limited.retryable).toBe(true);
    expect(limited.retryAfterSeconds).toBe(3);
    expect(parseOrkesioError(503, { error: "unavailable" }, null).retryable).toBe(true);
  });

  it("nunca repete restrição do WhatsApp", () => {
    for (const code of ["account_restricted", "new_chat_limit", "reachout_timelock"]) {
      const e = parseOrkesioError(code === "account_restricted" ? 403 : 500, { error: code, message: "x", provider_code: 463 }, null);
      expect(e.retryable).toBe(false);
      expect(e.isRestriction).toBe(true);
    }
  });

  it("deduz o código pelo status quando falta", () => {
    expect(parseOrkesioError(404, "Not Found", null).code).toBe("not_found");
    expect(parseOrkesioError(401, null, null).code).toBe("unauthorized");
  });

  it("explica a restrição em português", () => {
    expect(describeOrkesioRestriction("new_chat_limit")).toContain("limitou novas conversas");
  });
});
