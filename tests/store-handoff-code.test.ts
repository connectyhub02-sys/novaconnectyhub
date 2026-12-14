import { describe, expect, it, vi } from "vitest";
import { appendStoreHandoffCode, createStoreHandoffCode, readStoreHandoffCode, stripStoreHandoffCode } from "@/lib/push/store-handoff-code";

vi.mock("server-only", () => ({}));
const { isPrivateIp, lookupIpLocation } = await import("@/lib/tracking/ip-geo");
const { resolveLeadTechnicalTracking } = await import("@/lib/client-os/lead-technical-profile");

describe("store WhatsApp handoff code", () => {
  it("travels in the message and is removed before the agent reads it", () => {
    const code = createStoreHandoffCode(() => 0);
    expect(code).toBe("AAAAAA");
    const text = appendStoreHandoffCode("Olá! Vim pela loja Macedo.", "K7P2QX");
    expect(text).toBe("Olá! Vim pela loja Macedo. (atendimento K7P2QX)");
    expect(readStoreHandoffCode(text)).toBe("K7P2QX");
    expect(stripStoreHandoffCode(text)).toBe("Olá! Vim pela loja Macedo.");
    expect(appendStoreHandoffCode(text, "ZZZZZ2")).toBe("Olá! Vim pela loja Macedo. (atendimento ZZZZZ2)");
  });

  it("ignores look-alike text written by people", () => {
    expect(readStoreHandoffCode("meu atendimento K7P2QX foi ótimo")).toBeNull();
    expect(readStoreHandoffCode("(atendimento K7P2Q0)")).toBeNull();
    expect(readStoreHandoffCode(null)).toBeNull();
  });
});

describe("visitor location", () => {
  it("never looks up private addresses and works without the IP database", () => {
    expect(isPrivateIp("192.168.0.4")).toBe(true);
    expect(isPrivateIp("177.10.20.30")).toBe(false);
    expect(lookupIpLocation("177.10.20.30")).toBeNull();
  });

  it("shows the exact location the person shared", () => {
    const technical = resolveLeadTechnicalTracking({ precise_location: { latitude: -23.5, longitude: -46.6, accuracy_m: 12, captured_at: "2026-12-14T15:00:00Z" } }, []);
    expect(technical.preciseLocation).toEqual({ latitude: -23.5, longitude: -46.6, accuracy: 12, capturedAt: "2026-12-14T15:00:00Z" });
    expect(resolveLeadTechnicalTracking({}, [{ event_type: "gps_permission_status", occurred_at: "2026-12-14T15:00:00Z", payload: { precise_location: { latitude: 0, longitude: 0 } } }]).preciseLocation).toBeNull();
  });
});
