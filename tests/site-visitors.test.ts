import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { buildSiteVisitorTouch, detectSiteVisitorRobot } from "@/lib/tracking/site-visitors";
import { isDatacenterNetwork } from "@/lib/tracking/ip-geo";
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
    expect(describeVisitorOrigin({ utm_source: "whatsapp", utm_medium: "Grupo Clientes", referrer: null })).toBe("WhatsApp · Grupo Clientes");
    expect(describeVisitorOrigin({ utm_source: "whatsapp", utm_medium: "conversa", referrer: null })).toBe("WhatsApp");
    expect(describeVisitorOrigin({ utm_source: "meta_ads", utm_medium: "cpc", referrer: null })).toBe("meta_ads / cpc");
  });
  it("counts store page views and only real cart interest", () => {
    expect(buildSiteVisitorTouch({ ...base, eventType: "public_page_view", payload: {} }).page_view).toBe(true);
    expect(buildSiteVisitorTouch({ ...base, eventType: "commerce.product_viewed", payload: {} }).page_view).toBe(false);
    expect(buildSiteVisitorTouch({ ...base, eventType: "commerce.cart_snapshot_updated", payload: { cart_lines: 0 } }).cart_activity).toBe(false);
    expect(buildSiteVisitorTouch({ ...base, eventType: "commerce.cart_snapshot_updated", payload: { cart_lines: 2 } }).cart_activity).toBe(true);
  });
  it("sets robots apart without flagging real people", () => {
    const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36";
    expect(detectSiteVisitorRobot({ user_agent: chrome }, { asn: 132203, organization: "Tencent Building, Kejizhongyi Avenue", datacenter: isDatacenterNetwork("Tencent Building, Kejizhongyi Avenue") })).toMatch(/nuvem/);
    expect(detectSiteVisitorRobot({ user_agent: "facebookexternalhit/1.1" }, null)).toBeTruthy();
    expect(detectSiteVisitorRobot({ user_agent: chrome, automated_browser: true }, null)).toBeTruthy();
    expect(detectSiteVisitorRobot({ user_agent: chrome }, { asn: 28573, organization: "Claro NXT Telecomunicacoes Ltda", datacenter: isDatacenterNetwork("Claro NXT Telecomunicacoes Ltda") })).toBeNull();
    expect(detectSiteVisitorRobot({ user_agent: "Mozilla/5.0 (Linux; Android 13; CUBOT P80) Chrome/143.0 Mobile" }, null)).toBeNull();
    expect(detectSiteVisitorRobot({}, null)).toBeNull();
    expect(buildSiteVisitorTouch({ ...base, eventType: "page_view", payload: { user_agent: "Googlebot/2.1" } }).is_bot).toBe(true);
  });
});
