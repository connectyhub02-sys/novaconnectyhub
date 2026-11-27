import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import { getCommerceOfferPrice } from "@/lib/sales-catalog/commerce-offers";

/** Catalog checks are preparation only, never Merchant Center approval. */
export function merchantProductReadiness(item: ClientSalesCatalogItem) {
  const issues: string[] = [];
  if (item.fulfillment.mode !== "physical") issues.push("Este fluxo de produtos exige um item físico elegível para o Shopping.");
  if (item.salesDestination !== "connectyhub_checkout") issues.push("Configure a compra na loja.");
  if (!item.description.trim()) issues.push("Inclua uma descrição.");
  if (!item.media.some(m => m.kind === "image" && /^https:\/\//.test(m.storageUrl))) issues.push("Inclua uma imagem pública HTTPS.");
  const price = getCommerceOfferPrice(item);
  if (price === null || price <= 0) issues.push("Informe um preço válido.");
  if (item.skus.some(s => s.status === "active") || item.foodComposition?.enabled) issues.push("Revise as variações e seus preços antes da exportação.");
  const attribute = (id: string) => item.attributes.find(a => a.id.toLowerCase() === id || a.name.toLowerCase() === id)?.values[0] || "";
  const gtin = attribute("gtin") || attribute("ean");
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(gtin)) issues.push("Informe o GTIN/EAN ou revise a exceção de identificação aplicável ao produto.");
  if (!attribute("brand") && !attribute("marca")) issues.push("Informe a marca do produto.");
  if (!attribute("condition") && !attribute("condição")) issues.push("Informe a condição: novo, usado ou recondicionado.");
  return { id: item.id, title: item.title, price, currency: item.currency, issues, prepared: issues.length === 0 };
}
