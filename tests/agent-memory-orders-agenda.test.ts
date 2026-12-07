import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { formatAgendaLeadMemory } from "../src/lib/automations/agenda-agent";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";

const call = runtimeHarness();
const runtime = {
  describeRuntimeOrderEstimate: (order: Record<string, unknown>, operations?: unknown, now?: number) => call<string>("describeRuntimeOrderEstimate", order, operations, now),
  buildSalesCatalogOrderLines: (orders: Array<Record<string, unknown>>, options?: { operations?: unknown; now?: number }) => call<string[]>("buildSalesCatalogOrderLines", orders, options),
};

const paidOrder = {
  id: "11111111-2222-3333-4444-555555555555", status: "confirmed", paymentStatus: "confirmed", fulfillmentStatus: "pending",
  total: "110,00", paymentMethod: "pix", shippingMethod: "Entrega local", items: [{ quantity: 1, title: "Pizza grande", attributes: [] }],
  createdAt: "2026-12-07T22:00:00.000Z", paidAt: "2026-12-07T22:05:00.000Z", updatedAt: "2026-12-07T22:05:00.000Z",
  shippingQuote: { name: "Entrega local", amount: 0, pickup: false, minDays: 0, maxDays: 0 },
};
const operations = { enabled: true, preparationMinutes: { min: 30, max: 40 }, deliveryMinutes: { min: 10, max: 20 } };

describe("agent memory of paid orders", () => {
  it("estimates a local delivery from the store's preparation and delivery times, in Brasília time", () => {
    const estimate = runtime.describeRuntimeOrderEstimate(paidOrder, operations, Date.parse("2026-12-07T22:10:00.000Z"));
    expect(estimate).toBe("chegada prevista entre 19:45 e 20:05");
  });

  it("uses freight days when the quote has them", () => {
    const order = { ...paidOrder, shippingQuote: { name: "Frete", amount: 70, pickup: false, minDays: 5, maxDays: 10 } };
    expect(runtime.describeRuntimeOrderEstimate(order, operations)).toBe("previsao de entrega 5 a 10 dias apos o pagamento (ate 17/12)");
  });

  it("promises nothing for unpaid orders or stores without times", () => {
    expect(runtime.describeRuntimeOrderEstimate({ ...paidOrder, paymentStatus: "pending" }, operations)).toBe("");
    expect(runtime.describeRuntimeOrderEstimate(paidOrder, {})).toBe("entrega sem prazo cadastrado pela loja");
  });

  it("shows purchase and payment dates, the estimate and the owner notice", () => {
    const text = runtime.buildSalesCatalogOrderLines([{ ...paidOrder, responsibleNotifiedAt: "2026-12-07T22:06:00.000Z" }], { operations, now: Date.parse("2026-12-07T22:10:00.000Z") }).join("\n");
    expect(text).toContain("feito 07/12/2026, 19:00");
    expect(text).toContain("pago 07/12/2026, 19:05");
    expect(text).toContain("chegada prevista entre 19:45 e 20:05");
    expect(text).toContain("responsavel avisado 07/12/2026, 19:06");
  });

  it("says when the owner notice is not recorded and when older orders exist", () => {
    const orders = Array.from({ length: 7 }, (_, index) => ({ ...paidOrder, id: `${index}0000000-0000-0000-0000-000000000000` }));
    const text = runtime.buildSalesCatalogOrderLines(orders, { operations }).join("\n");
    expect(text).toContain("responsavel ainda sem aviso registrado");
    expect(text).toContain("pedidos mais antigos");
  });
});

describe("agent memory of appointments", () => {
  const resources = [{ id: "visit", name: "Corretora", service_name: "Visita ao imóvel" }];
  it("lists past, cancelled and upcoming bookings in local time, newest first", () => {
    const memory = formatAgendaLeadMemory([
      { resource_id: "visit", starts_at: "2026-12-01T17:00:00.000Z", status: "completed" },
      { resource_id: "visit", starts_at: "2026-12-10T13:00:00.000Z", status: "booked", confirmed_at: "2026-12-07T10:00:00.000Z" },
      { resource_id: "visit", starts_at: "2026-12-04T12:00:00.000Z", status: "cancelled" },
    ], resources, "America/Sao_Paulo", Date.parse("2026-12-07T12:00:00.000Z"));
    expect(memory.indexOf("10/12/2026")).toBeLessThan(memory.indexOf("04/12/2026"));
    expect(memory).toContain("10:00: Visita ao imóvel (agendado, presença confirmada pelo lead)");
    expect(memory).toContain("09:00: Visita ao imóvel (cancelado)");
    expect(memory).toContain("14:00: Visita ao imóvel (realizado)");
  });

  it("marks a booking whose time has passed and stays empty without bookings", () => {
    expect(formatAgendaLeadMemory([{ resource_id: "visit", starts_at: "2026-12-05T13:00:00.000Z", status: "booked" }], resources, "America/Sao_Paulo", Date.parse("2026-12-07T12:00:00.000Z"))).toContain("horário já passou");
    expect(formatAgendaLeadMemory([], resources, "America/Sao_Paulo")).toBe("");
  });
});
