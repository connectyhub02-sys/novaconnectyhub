import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/push/store-push", () => ({ leadAcceptsStorePush: vi.fn(), pushToStoreLead: vi.fn() }));
vi.mock("@/lib/automations/dispatch", () => ({ loadAutomationPolicy: vi.fn() }));

const { composePushFollowUp, pushCapableJourney, pushFirstJourney, pushFallbackReasons } = await import("@/lib/automations/push-follow-up");

const base = { organizationId: "org", whatsappInstanceId: "i", conversationId: "c", leadId: "lead-1234-5678", agentId: "a", agentRunId: "r" };

describe("push follow-up", () => {
  it("only carries nudges, never an unpaid order or an open conversation", () => {
    expect(pushCapableJourney({ ...base, browseProductId: "p" })).toBe(true);
    expect(pushCapableJourney({ ...base, returnId: "r" })).toBe(true);
    expect(pushCapableJourney({ ...base, reactivation: true })).toBe(true);
    expect(pushCapableJourney({ ...base, salesCatalogOrderId: "o", salesCatalogFollowUpKind: "abandoned_order" })).toBe(false);
    expect(pushCapableJourney({ ...base })).toBe(false);
    expect(pushFirstJourney({ ...base, browseProductId: "p" })).toBe(true);
    expect(pushFirstJourney({ ...base, returnId: "r" })).toBe(false);
    expect(pushFallbackReasons.has("whatsapp_disconnected")).toBe(true);
    expect(pushFallbackReasons.has("lead_opted_out")).toBe(false);
  });

  it("writes a short store-branded notice that opens the right page", () => {
    const store = { storeName: "Pizzaria Macedo&Dias", storeSlug: "macedo-dias", firstName: "Magno", logoUrl: null };
    const cart = composePushFollowUp({ ...store, event: { ...base, browseProductId: "p1", browseKind: "cart" }, productTitle: "Pizza Salgada", productId: "p1" });
    expect(cart.title).toBe("Pizzaria Macedo&Dias");
    expect(cart.body).toBe("Magno, seu pedido ficou esperando: Pizza Salgada. Quer finalizar agora?");
    expect(cart.url).toBe("/loja/macedo-dias/carrinho?utm_source=push&utm_medium=follow_up");

    const repeat = composePushFollowUp({ ...store, event: { ...base, returnId: "r" }, productTitle: "Pizza Salgada", productId: "p1" });
    expect(repeat.body).toBe("Magno, que tal repetir Pizza Salgada hoje? É só tocar para pedir.");
    expect(repeat.url).toBe("/loja/macedo-dias/produto/p1?utm_source=push&utm_medium=follow_up");

    const nameless = composePushFollowUp({ ...store, firstName: null, event: { ...base, reactivation: true }, productTitle: null, productId: null });
    expect(nameless.body).toBe("estamos com saudade! Passa aqui para ver as novidades da Pizzaria Macedo&Dias.");
    expect(nameless.body).not.toMatch(/R\$|desconto|%/);
  });
});
