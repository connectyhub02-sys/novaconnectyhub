import type { TrafficTrackingSnapshot } from "./admin-traffic";

// Account, property and page identifiers do not configure conversion tracking.
// This checks saved identifiers only; it does not prove that a tag fired.
export function hasConversionTrackingId(tracking: TrafficTrackingSnapshot, platform: "meta" | "google") {
  return Boolean((platform === "meta" ? tracking.metaPixelId : tracking.googleAdsConversionId)?.trim());
}
