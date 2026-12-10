import { brazilianStates, defaultSalesCatalogShippingRules, type ClientSalesCatalogShippingSettings, type SalesCatalogLocalDeliveryZone, type SalesCatalogShippingRule } from "@/lib/sales-catalog/shared";
import { deliveryMoneyCents } from "@/lib/sales-catalog/local-delivery";
import type { OrganizationLocation } from "@/lib/company-locations/shared";

// Passo a passo "Ativar loja": a empresa diz onde vende e a loja grava no mesmo frete
// do Catálogo (Entrega e Frete). Uma zona própria do assistente; o resto fica como está.

export const WIZARD_ZONE_ID = "loja-assistente";

export type StoreDeliveryMode = "regiao" | "brasil" | "ambos" | "nenhum";

export type StoreDeliveryLocal = {
  /** manter: deixa as zonas que já existem no Catálogo. */
  area: "cidade" | "bairros" | "raio" | "manter";
  cities: string[];
  neighborhoods: string[];
  radiusKm: number | null;
  price: string;
  orderMinimum: string | null;
  freeDeliveryThreshold: string | null;
  minDays: number;
  maxDays: number;
};

export type StoreDeliveryNational = {
  /** manter: deixa os estados, valores e transportadoras que já existem no Catálogo. */
  scope: "todo" | "estados" | "manter";
  ufs: string[];
  price: string;
  minDays: number;
  maxDays: number;
  freeShippingThreshold: string | null;
};

export type StoreDeliveryInput = {
  mode: StoreDeliveryMode;
  pickup: boolean;
  local?: StoreDeliveryLocal | null;
  national?: StoreDeliveryNational | null;
  /** Só quando a empresa ainda não tem endereço cadastrado. */
  location?: { address: string; city: string; uf: string; cep: string } | { none: true } | null;
};

export class StoreDeliveryError extends Error {}

const money = (value: string | null | undefined) => {
  const text = (value ?? "").trim();
  return text && deliveryMoneyCents(text) !== null ? text : null;
};
const days = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 90 ? value : null);
const names = (list: unknown) => (Array.isArray(list) ? list : []).map((item) => (typeof item === "string" ? item.trim().slice(0, 80) : "")).filter(Boolean).slice(0, 60);

/** Lê a configuração atual para pré-preencher o passo a passo. */
export function describeStoreDelivery(settings: ClientSalesCatalogShippingSettings | null, locations: OrganizationLocation[]) {
  const activeRules = settings?.shippingEnabled ? settings.rules.filter((rule) => rule.active) : [];
  const zones = settings?.localDeliveryEnabled ? settings.localDeliveryZones.filter((zone) => zone.active) : [];
  const wizardZone = settings?.localDeliveryZones.find((zone) => zone.id === WIZARD_ZONE_ID) ?? null;
  const mode: StoreDeliveryMode = settings?.shippingEnabled && settings.localDeliveryEnabled ? "ambos" : settings?.shippingEnabled ? "brasil" : settings?.localDeliveryEnabled ? "regiao" : "nenhum";
  const prices = new Set(activeRules.map((rule) => rule.price ?? ""));
  const customNational = activeRules.length > 0 && (prices.size > 1 || activeRules.some((rule) => rule.cepStart || rule.services.some((service) => service.active)));
  const primary = locations.find((location) => location.isPrimary) ?? locations[0] ?? null;
  return {
    configured: Boolean(settings?.configured),
    mode,
    pickup: Boolean(settings?.localPickup),
    activeUfs: activeRules.map((rule) => rule.uf),
    allStates: activeRules.length === brazilianStates.length,
    nationalPrice: activeRules[0]?.price ?? "",
    nationalMinDays: activeRules[0]?.minDays ?? null,
    nationalMaxDays: activeRules[0]?.maxDays ?? null,
    customNational,
    otherZones: zones.filter((zone) => zone.id !== WIZARD_ZONE_ID).map((zone) => zone.name),
    wizardZone,
    hasLocation: locations.length > 0,
    locationCity: primary?.city ?? "",
    hasCoordinates: Boolean(primary && primary.latitude != null && primary.longitude != null),
  };
}

/** Monta o corpo completo de "save_shipping_settings" a partir do frete atual + escolhas do passo a passo. */
export function buildStoreDeliveryBody(input: StoreDeliveryInput, settings: ClientSalesCatalogShippingSettings | null, locations: OrganizationLocation[]) {
  if (!["regiao", "brasil", "ambos", "nenhum"].includes(input.mode)) throw new StoreDeliveryError("Escolha onde você vende.");
  const sellsLocal = input.mode === "regiao" || input.mode === "ambos";
  const sellsNational = input.mode === "brasil" || input.mode === "ambos";

  // Estados: começa dos 27 e aplica o que já existe.
  const existingRules = new Map((settings?.rules ?? []).map((rule) => [rule.uf, rule]));
  let rules: SalesCatalogShippingRule[] = defaultSalesCatalogShippingRules.map((rule) => ({ ...rule, ...(existingRules.get(rule.uf) ?? {}) }));
  if (sellsNational && input.national?.scope !== "manter") {
    const national = input.national;
    if (!national) throw new StoreDeliveryError("Informe o frete para o Brasil.");
    const ufs = new Set(national.scope === "todo" ? brazilianStates.map((state) => state.uf) : names(national.ufs).map((uf) => uf.toUpperCase()));
    if (!ufs.size) throw new StoreDeliveryError("Escolha ao menos um estado.");
    const price = money(national.price);
    const minDays = days(national.minDays), maxDays = days(national.maxDays);
    if (price === null) throw new StoreDeliveryError("Informe o valor do frete (pode ser 0 para frete grátis).");
    if (minDays === null || maxDays === null || minDays > maxDays) throw new StoreDeliveryError("Confira o prazo de entrega para o Brasil.");
    const free = national.freeShippingThreshold?.trim() ? money(national.freeShippingThreshold) : null;
    if (national.freeShippingThreshold?.trim() && free === null) throw new StoreDeliveryError("Confira o valor do frete grátis.");
    rules = rules.map((rule) => ufs.has(rule.uf)
      ? { ...rule, active: true, cepStart: null, cepEnd: null, price, minDays, maxDays, freeShippingThreshold: free }
      : { ...rule, active: false });
  }

  // Zonas locais: o assistente cuida só da zona dele.
  const location = locations.find((row) => row.isPrimary) ?? locations[0] ?? null;
  let zones: SalesCatalogLocalDeliveryZone[] = settings?.localDeliveryZones ?? [];
  if (sellsLocal && input.local?.area !== "manter") {
    const local = input.local;
    if (!local) throw new StoreDeliveryError("Informe a entrega na sua região.");
    const price = money(local.price);
    const minDays = days(local.minDays), maxDays = days(local.maxDays);
    if (price === null) throw new StoreDeliveryError("Informe a taxa de entrega (pode ser 0).");
    if (minDays === null || maxDays === null || minDays > maxDays) throw new StoreDeliveryError("Confira o prazo da entrega local.");
    const orderMinimum = local.orderMinimum?.trim() ? money(local.orderMinimum) : null;
    const freeDeliveryThreshold = local.freeDeliveryThreshold?.trim() ? money(local.freeDeliveryThreshold) : null;
    if ((local.orderMinimum?.trim() && orderMinimum === null) || (local.freeDeliveryThreshold?.trim() && freeDeliveryThreshold === null)) throw new StoreDeliveryError("Confira o pedido mínimo e o valor de entrega grátis.");
    const cities = names(local.cities);
    const neighborhoods = local.area === "bairros" ? names(local.neighborhoods) : [];
    if (local.area === "cidade" && !cities.length) throw new StoreDeliveryError("Informe a cidade onde você entrega.");
    if (local.area === "bairros" && !neighborhoods.length) throw new StoreDeliveryError("Informe ao menos um bairro.");
    let base: { lat: number; lng: number } | null = null;
    if (local.area === "raio") {
      if (!location || location.latitude == null || location.longitude == null) throw new StoreDeliveryError("Para entregar por raio, marque o endereço da empresa no mapa em Catálogo → Entrega e Frete, ou escolha cidade ou bairros.");
      if (!local.radiusKm || local.radiusKm <= 0 || local.radiusKm > 300) throw new StoreDeliveryError("Informe o raio de entrega em km.");
      base = { lat: location.latitude, lng: location.longitude };
    }
    const zone: SalesCatalogLocalDeliveryZone = {
      id: WIZARD_ZONE_ID,
      name: local.area === "raio" ? `Até ${local.radiusKm} km` : local.area === "bairros" ? `Bairros${cities[0] ? ` de ${cities[0]}` : ""}` : `Cidade: ${cities.join(", ")}`,
      active: true,
      shape: local.area === "raio" ? "radius" : "neighborhoods",
      priority: 0,
      cepStart: null,
      cepEnd: null,
      baseAddress: local.area === "raio" ? location?.address ?? null : null,
      baseLatitude: base?.lat ?? null,
      baseLongitude: base?.lng ?? null,
      radiusKm: local.area === "raio" ? local.radiusKm : null,
      polygon: [],
      neighborhoods,
      cities: local.area === "raio" ? [] : cities,
      price,
      minDays,
      maxDays,
      freeDeliveryThreshold,
      orderMinimum,
      notes: null,
    };
    zones = [zone, ...zones.filter((row) => row.id !== WIZARD_ZONE_ID)];
  }
  if (sellsLocal && !zones.some((zone) => zone.active)) throw new StoreDeliveryError("Configure a área de entrega na sua região.");

  // Endereço da empresa: o Catálogo exige ao menos um (ou "sem sede fixa").
  let companyLocations: Array<Record<string, unknown>> = locations.map((row) => ({ ...row }));
  if (!companyLocations.length) {
    const given = input.location;
    if (!given) throw new StoreDeliveryError("Informe o endereço da empresa ou marque que não tem endereço fixo.");
    companyLocations = "none" in given
      ? [{ label: "Sem endereço fixo", serviceMode: "no_fixed_location", isPrimary: true }]
      : [{ label: "Endereço principal", serviceMode: input.pickup ? "public_storefront" : "private_headquarters", address: given.address.trim(), city: given.city.trim(), region: given.uf.trim().toUpperCase(), cep: given.cep.replace(/\D/g, ""), isPrimary: true }];
  }

  return {
    shippingEnabled: sellsNational,
    localDeliveryEnabled: sellsLocal,
    localPickup: input.pickup,
    originCep: settings?.originCep ?? null,
    defaultHandlingDays: settings?.defaultHandlingDays ?? null,
    companyLocations,
    rules,
    localDeliveryAuthority: settings?.localDeliveryAuthority ?? "auto",
    localDeliveryZones: zones,
  };
}
