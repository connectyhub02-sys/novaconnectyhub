import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildWhatsAppConversionEvent,
  parseWhatsAppConversion,
  pickAttributedClick,
  readAdReferral,
  whatsappPhoneHash,
} from "@/lib/meta/whatsapp-conversion-policy";
import { catalogDeleteBatch, catalogUpsertBatch, normalizeMetaCatalogProduct, parseCatalogItems, parseRetailerIds } from "@/lib/meta/catalog-policy";

const now = Date.parse("2026-12-16T12:00:00Z");
const nowSeconds = now / 1000;

describe("WhatsApp conversion events", () => {
  it("accepts a purchase with value and currency and defaults the time to now", () => {
    expect(parseWhatsAppConversion({ event_name: "Purchase", event_id: "order-42", custom_data: { value: 99.999, currency: "brl", order_id: "42" } }, now))
      .toEqual({ eventName: "Purchase", eventId: "order-42", eventTime: nowSeconds, customData: { value: 100, currency: "BRL", order_id: "42" } });
  });

  it("rejects unknown events, purchases without value, future and old events", () => {
    expect(() => parseWhatsAppConversion({ event_name: "Lead", event_id: "a" }, now)).toThrow("event_name");
    expect(() => parseWhatsAppConversion({ event_name: "Purchase", event_id: "a" }, now)).toThrow("Purchase exige");
    expect(() => parseWhatsAppConversion({ event_name: "QualifiedLead", event_id: "a", event_time: nowSeconds + 3600 }, now)).toThrow("event_time");
    expect(() => parseWhatsAppConversion({ event_name: "QualifiedLead", event_id: "a", event_time: nowSeconds - 8 * 86400 }, now)).toThrow("event_time");
    expect(() => parseWhatsAppConversion({ event_name: "QualifiedLead", event_id: "has space" }, now)).toThrow("event_id");
    expect(() => parseWhatsAppConversion({ event_name: "AddToCart", event_id: "a", custom_data: { value: 10 } }, now)).toThrow("juntos");
  });

  it("hashes digits only, with the country code", () => {
    expect(whatsappPhoneHash("+55 (11) 99999-0000")).toBe(createHash("sha256").update("5511999990000").digest("hex"));
    expect(() => whatsappPhoneHash("123")).toThrow();
  });

  it("attributes to the latest click before the event inside seven days", () => {
    const clicks = [
      { ctwa_clid: "old", clicked_at: new Date(now - 8 * 86400_000).toISOString() },
      { ctwa_clid: "good", clicked_at: new Date(now - 2 * 86400_000).toISOString() },
      { ctwa_clid: "older-good", clicked_at: new Date(now - 3 * 86400_000).toISOString() },
      { ctwa_clid: "after", clicked_at: new Date(now + 60_000).toISOString() },
    ];
    expect(pickAttributedClick(clicks, nowSeconds)?.ctwa_clid).toBe("good");
    expect(pickAttributedClick([clicks[0], clicks[3]], nowSeconds)).toBeNull();
  });

  it("reads the Click-to-WhatsApp referral and ignores messages without a click id", () => {
    expect(readAdReferral({ referral: { ctwa_clid: " abc ", source_id: "120", source_type: "ad", source_url: "https://fb.me/x", headline: "Promo" } }))
      .toEqual({ ctwa_clid: "abc", source_id: "120", source_type: "ad", source_url: "https://fb.me/x", headline: "Promo" });
    expect(readAdReferral({ referral: { source_id: "120" } })).toBeNull();
    expect(readAdReferral({})).toBeNull();
  });

  it("builds the click path with the WABA and the click id, never the phone", () => {
    const event = buildWhatsAppConversionEvent({ event_name: "Purchase", event_time: 1, waba_id: "111", phone_number_id: "222", ctwa_clid: "clid", phone_hash: "h".repeat(64), custom_data: { value: 10, currency: "BRL", order_id: "42" } });
    expect(event).toEqual({
      event_name: "Purchase", event_time: 1, action_source: "business_messaging", messaging_channel: "whatsapp",
      user_data: { whatsapp_business_account_id: "111", ctwa_clid: "clid" }, custom_data: { value: 10, currency: "BRL" },
    });
  });

  it("falls back to the hashed phone with the sending number when there was no click", () => {
    const event = buildWhatsAppConversionEvent({ event_name: "QualifiedLead", event_time: 1, waba_id: "111", phone_number_id: "222", ctwa_clid: null, phone_hash: "a".repeat(64), custom_data: {} });
    expect(event.user_data).toEqual({ whatsapp_business_account_id: "111", ph: ["a".repeat(64)], whatsapp_phone_number_id: "222" });
    expect(event).not.toHaveProperty("custom_data");
    expect(() => buildWhatsAppConversionEvent({ event_name: "QualifiedLead", event_time: 1, waba_id: "1", phone_number_id: "2", ctwa_clid: null, phone_hash: null, custom_data: {} })).toThrow();
  });
});

describe("Meta catalog items", () => {
  const item = { id: "sku-1", title: "Camiseta", description: "Algodão", price: 59.9, link: "https://loja.example/camiseta", image_link: "https://loja.example/camiseta.jpg" };

  it("fills defaults and builds an upsert batch in feed price format", () => {
    const [parsed] = parseCatalogItems([{ ...item, sale_price: 49.9, brand: "Marca" }]);
    expect(parsed).toMatchObject({ availability: "in stock", condition: "new", currency: "BRL" });
    expect(catalogUpsertBatch([parsed])).toEqual({
      item_type: "PRODUCT_ITEM", allow_upsert: true,
      requests: [{ method: "UPDATE", data: { id: "sku-1", title: "Camiseta", description: "Algodão", availability: "in stock", condition: "new", price: "59.90 BRL", link: "https://loja.example/camiseta", image_link: "https://loja.example/camiseta.jpg", brand: "Marca", sale_price: "49.90 BRL" } }],
    });
  });

  it("rejects insecure links, bad prices, duplicates and oversized batches", () => {
    expect(() => parseCatalogItems([{ ...item, link: "http://loja.example" }])).toThrow("https");
    expect(() => parseCatalogItems([{ ...item, price: 0 }])).toThrow("price");
    expect(() => parseCatalogItems([{ ...item, sale_price: 70 }])).toThrow("sale_price");
    expect(() => parseCatalogItems([item, item])).toThrow("mais de uma vez");
    expect(() => parseCatalogItems([])).toThrow("items");
    expect(() => parseCatalogItems(Array.from({ length: 1001 }, (_, i) => ({ ...item, id: `s${i}` })))).toThrow("items");
    expect(() => parseCatalogItems([{ ...item, availability: "sim" }])).toThrow("availability");
  });

  it("deletes by unique retailer ids", () => {
    expect(catalogDeleteBatch(parseRetailerIds(["a", "a", "b"]))).toEqual({ item_type: "PRODUCT_ITEM", requests: [{ method: "DELETE", data: { id: "a" } }, { method: "DELETE", data: { id: "b" } }] });
    expect(() => parseRetailerIds(["ok", "não"])).toThrow("ids[1]");
  });

  it("returns Meta products in the public shape keyed by retailer id", () => {
    expect(normalizeMetaCatalogProduct({ id: "900", retailer_id: "sku-1", name: "Camiseta", price: "R$59,90", url: "https://x", image_url: "https://y", visibility: "published" }))
      .toMatchObject({ meta_id: "900", id: "sku-1", title: "Camiseta", price: "R$59,90", link: "https://x", image_link: "https://y", visibility: "published" });
  });
});
