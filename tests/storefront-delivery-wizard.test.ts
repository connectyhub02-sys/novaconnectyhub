import { describe, expect, it } from "vitest";
import { buildStoreDeliveryBody, describeStoreDelivery, StoreDeliveryError, WIZARD_ZONE_ID } from "@/lib/storefront-pro/delivery-wizard";
import { defaultSalesCatalogShippingRules, type ClientSalesCatalogShippingSettings } from "@/lib/sales-catalog/shared";
import { quoteLocalDelivery } from "@/lib/sales-catalog/local-delivery";
import type { OrganizationLocation } from "@/lib/company-locations/shared";

const location = (overrides: Partial<OrganizationLocation> = {}): OrganizationLocation => ({
  id: "11111111-1111-4111-8111-111111111111", organizationId: "org", label: "Sede", serviceMode: "public_storefront",
  address: "Rua A, 10", cep: "89000000", city: "Blumenau", region: "SC", mapsUrl: null, latitude: -26.9, longitude: -49.07,
  isPrimary: true, notes: null, updatedAt: null, ...overrides,
});

const settings = (overrides: Partial<ClientSalesCatalogShippingSettings> = {}): ClientSalesCatalogShippingSettings => ({
  id: "s", companyId: "org", configured: true, shippingEnabled: false, localDeliveryEnabled: false, localPickup: false,
  originCep: null, defaultHandlingDays: null, rules: defaultSalesCatalogShippingRules, localDeliveryZones: [], createdAt: null, updatedAt: null, ...overrides,
});

const local = { area: "cidade" as const, cities: ["Blumenau"], neighborhoods: [], radiusKm: null, price: "8", orderMinimum: null, freeDeliveryThreshold: null, minDays: 0, maxDays: 1 };

describe("passo a passo de entrega da loja", () => {
  it("entrega só local, na cidade inteira, e a cotação aceita qualquer bairro da cidade", () => {
    const body = buildStoreDeliveryBody({ mode: "regiao", pickup: true, local }, null, [location()]);
    expect(body.shippingEnabled).toBe(false);
    expect(body.localDeliveryEnabled).toBe(true);
    expect(body.localPickup).toBe(true);
    expect(body.localDeliveryZones[0]).toMatchObject({ id: WIZARD_ZONE_ID, shape: "neighborhoods", neighborhoods: [], cities: ["Blumenau"], price: "8" });
    const quote = quoteLocalDelivery({ zones: body.localDeliveryZones, subtotal: 50, address: "Rua das Flores, 100, Velha, Blumenau - SC", authority: "address" });
    expect(quote.amount).toBe(8);
    const outside = quoteLocalDelivery({ zones: body.localDeliveryZones, subtotal: 50, address: "Rua X, 1, Centro, Gaspar - SC", authority: "address" });
    expect(outside.amount).toBeNull();
  });

  it("vende para o Brasil inteiro com um valor só e para alguns estados", () => {
    const all = buildStoreDeliveryBody({ mode: "brasil", pickup: false, national: { scope: "todo", ufs: [], price: "25", minDays: 3, maxDays: 8, freeShippingThreshold: "300" } }, null, [location()]);
    expect(all.rules.filter((rule) => rule.active)).toHaveLength(27);
    expect(all.rules[0]).toMatchObject({ price: "25", minDays: 3, maxDays: 8, freeShippingThreshold: "300" });
    const some = buildStoreDeliveryBody({ mode: "brasil", pickup: false, national: { scope: "estados", ufs: ["SC", "pr"], price: "15", minDays: 2, maxDays: 5, freeShippingThreshold: null } }, null, [location()]);
    expect(some.rules.filter((rule) => rule.active).map((rule) => rule.uf).sort()).toEqual(["PR", "SC"]);
  });

  it("vende local e Brasil ao mesmo tempo, mantendo zonas e estados que já existiam no Catálogo", () => {
    const other = { id: "z1", name: "Centro", active: true, shape: "neighborhoods" as const, baseAddress: null, baseLatitude: null, baseLongitude: null, radiusKm: null, polygon: [], neighborhoods: ["Centro"], cities: [], price: "5", minDays: 0, maxDays: 0, freeDeliveryThreshold: null, orderMinimum: null, notes: null };
    const current = settings({ localDeliveryEnabled: true, localDeliveryZones: [other], shippingEnabled: true, rules: defaultSalesCatalogShippingRules.map((rule) => rule.uf === "SP" ? { ...rule, active: true, price: "40", minDays: 4, maxDays: 9, cepStart: "01000000", cepEnd: "05999999" } : rule) });
    const body = buildStoreDeliveryBody({ mode: "ambos", pickup: false, local: { ...local, area: "raio", radiusKm: 10 }, national: { scope: "manter", ufs: [], price: "", minDays: 0, maxDays: 0, freeShippingThreshold: null } }, current, [location()]);
    expect(body.localDeliveryZones.map((zone) => zone.id)).toEqual([WIZARD_ZONE_ID, "z1"]);
    expect(body.localDeliveryZones[0]).toMatchObject({ shape: "radius", radiusKm: 10, baseLatitude: -26.9, baseLongitude: -49.07 });
    expect(body.rules.find((rule) => rule.uf === "SP")).toMatchObject({ active: true, price: "40", cepStart: "01000000" });
  });

  it("não entrega: desliga frete e entrega local sem apagar o que estava cadastrado", () => {
    const body = buildStoreDeliveryBody({ mode: "nenhum", pickup: false }, settings({ shippingEnabled: true }), [location()]);
    expect(body.shippingEnabled).toBe(false);
    expect(body.localDeliveryEnabled).toBe(false);
  });

  it("pede o que falta com mensagens claras", () => {
    expect(() => buildStoreDeliveryBody({ mode: "regiao", pickup: false, local: { ...local, area: "raio", radiusKm: 5 } }, null, [location({ latitude: null, longitude: null })])).toThrow(StoreDeliveryError);
    expect(() => buildStoreDeliveryBody({ mode: "regiao", pickup: false, local: { ...local, price: "" } }, null, [location()])).toThrow("taxa de entrega");
    expect(() => buildStoreDeliveryBody({ mode: "regiao", pickup: false, local }, null, [])).toThrow("endereço da empresa");
    const noAddress = buildStoreDeliveryBody({ mode: "regiao", pickup: false, local, location: { none: true } }, null, []);
    expect(noAddress.companyLocations[0]).toMatchObject({ serviceMode: "no_fixed_location" });
  });

  it("descreve a configuração atual para pré-preencher", () => {
    const info = describeStoreDelivery(settings({ shippingEnabled: true, rules: defaultSalesCatalogShippingRules.map((rule) => ({ ...rule, active: true, price: "20", minDays: 2, maxDays: 6 })) }), [location()]);
    expect(info).toMatchObject({ mode: "brasil", allStates: true, nationalPrice: "20", customNational: false, hasCoordinates: true, locationCity: "Blumenau" });
  });
});
