import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { findBlocked, samePhone } from "@/lib/orkesio/lead-block";

describe("blocked contact", () => {
  it("matches Brazilian numbers with and without the ninth digit, never another number", () => {
    expect(samePhone("554799991234@s.whatsapp.net", "+55 (47) 9 9999-1234")).toBe(true);
    expect(samePhone("5547999991234", "5547999991235")).toBe(false); expect(samePhone("", "")).toBe(false);
  });
  it("trusts WhatsApp's list; the private code only confirms what was noted here", () => {
    expect(findBlocked(["5547999991234@s.whatsapp.net"], "5547999991234", null, false)).toEqual({ found: "5547999991234@s.whatsapp.net", blocked: true });
    expect(findBlocked(["123@lid"], "5547999991234", null, false).blocked).toBe(false);
    expect(findBlocked(["123@lid"], "5547999991234", null, true)).toEqual({ found: null, blocked: true });
    expect(findBlocked(["123@lid"], null, "123@lid", false).found).toBe("123@lid");
    expect(findBlocked([], "5547999991234", null, true).blocked).toBe(false);
  });
});
