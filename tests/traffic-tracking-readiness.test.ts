import { describe, expect, it } from "vitest";
import { hasConversionTrackingId } from "@/lib/traffic/tracking-readiness";
import type { TrafficTrackingSnapshot } from "@/lib/traffic/admin-traffic";

const tracking: TrafficTrackingSnapshot = {
  googleAdsCustomerId: "5753432299", googleAnalyticsMeasurementId: "G-EXAMPLE",
  googleSearchConsoleSiteUrl: "https://www.example.com/", googleAdsConversionId: null,
  metaAdAccountId: "123", facebookPageId: "456", instagramBusinessId: "789", metaPixelId: null,
};

describe("conversion identifiers", () => {
  it("does not mistake connected accounts, analytics or search properties for conversion tracking", () => {
    expect(hasConversionTrackingId(tracking, "google")).toBe(false);
    expect(hasConversionTrackingId(tracking, "meta")).toBe(false);
  });
  it("requires the conversion identifier for the selected provider", () => {
    expect(hasConversionTrackingId({ ...tracking, metaPixelId: "123" }, "google")).toBe(false);
    expect(hasConversionTrackingId({ ...tracking, googleAdsConversionId: "AW-123" }, "google")).toBe(true);
    expect(hasConversionTrackingId({ ...tracking, metaPixelId: "123" }, "meta")).toBe(true);
    expect(hasConversionTrackingId({ ...tracking, googleAdsConversionId: " " }, "google")).toBe(false);
  });
});
