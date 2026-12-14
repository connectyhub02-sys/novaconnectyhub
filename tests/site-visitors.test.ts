import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { buildSiteVisitorTouch } from "@/lib/tracking/site-visitors";
import { describeJourneyStep, describeVisitorOrigin } from "@/lib/tracking/site-visitors-view";

const base = { organizationId: "00000000-0000-4000-8000-000000000001", visitorId: "vis-1" };

describe("site visitor files (cold leads)", () => {
  it("records a landing without contact, with origin and approximate place", () => {
    const touch = buildSiteVisitorTouch({ ...base, eventType: "page_view", payload: {
      page_path: "/loja/x", referrer: "https://www.google.com/", city: "Rio de Janeiro", region: "RJ", country: "BR",
      first_touch: { utm_source: "instagram", utm_medium: "bio" }, device_type: "mobile",
    } });
    expect(touch).toMatchObject({ visitor_cookie_id: "vis-1", page_path: "/loja/x", city: "Rio de Janeiro", utm_source: "instagram", push_granted: false, location_shared: false, cart_activity: false, lead_id: null });
  });
  it("marks push, GPS and cart as warmer signals", () => {
    expect(buildSiteVisitorTouch({ ...base, eventType: "push_permission_status", payload: { permission: "granted" } }).push_granted).toBe(true);
    expect(buildSiteVisitorTouch({ ...base, eventType: "push_subscription_status", payload: { status: "saved" } }).push_granted).toBe(true);
    expect(buildSiteVisitorTouch({ ...base, eventType: "gps_location_granted", payload: { precise_location: { latitude: -22.9, longitude: -43.2 } } }).location_shared).toBe(true);
    expect(buildSiteVisitorTouch({ ...base, eventType: "page_view", payload: { page_path: "/loja/x/carrinho" } }).cart_activity).toBe(true);
    expect(buildSiteVisitorTouch({ ...base, eventType: "push_permission_status", payload: { permission: "denied" } }).push_granted).toBe(false);
  });
  it("describes the path and origin in plain words", () => {
    expect(describeJourneyStep({ occurred_at: "2026-12-14T10:00:00Z", event_type: "page_view", title: null, payload: { page_path: "/loja/x" } }))
      .toEqual({ at: "2026-12-14T10:00:00Z", title: "Abriu uma página", detail: "/loja/x" });
    expect(describeJourneyStep({ occurred_at: "x", event_type: "heartbeat", title: null, payload: {} })).toBeNull();
    expect(describeVisitorOrigin({ utm_source: null, utm_medium: null, referrer: "https://l.instagram.com/" })).toBe("Instagram");
    expect(describeVisitorOrigin({ utm_source: null, utm_medium: null, referrer: null })).toBe("Acesso direto");
    expect(describeVisitorOrigin({ utm_source: "meta_ads", utm_medium: "cpc", referrer: null })).toBe("meta_ads / cpc");
  });
});
