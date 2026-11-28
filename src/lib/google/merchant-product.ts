import { createHash } from "node:crypto";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import { merchantProductReadiness } from "./merchant-readiness";
export function merchantOffer(item: ClientSalesCatalogItem, organizationId: string, storeUrl: string) {
  if (item.companyId !== organizationId) throw new Error("Produto de outra empresa.");
  const check = merchantProductReadiness(item);
  if (!check.prepared) return { itemId: item.id, issues: check.issues, input: null, hash: null };
  const attribute = (...keys: string[]) => item.attributes.find(a => keys.includes(a.id.toLowerCase()) || keys.includes(a.name.toLowerCase()))?.values[0]?.trim() || "";
  const conditions: Record<string, string> = { novo: "NEW", new: "NEW", usado: "USED", used: "USED", recondicionado: "REFURBISHED", refurbished: "REFURBISHED" };
  const condition = conditions[attribute("condition", "condição").toLowerCase()];
  if (!condition) return { itemId: item.id, issues: ["Condição inválida: use novo, usado ou recondicionado."], input: null, hash: null };
  const image = item.media.find(m => m.kind === "image" && m.storageUrl.startsWith("https://"))!;
  const input = {
    offerId: `ch-${organizationId}-${item.id}`, contentLanguage: "pt", feedLabel: "BR",
    productAttributes: {
      title: item.title.slice(0, 150), description: item.description.slice(0, 5000),
      link: `${storeUrl.replace(/\/$/, "")}/produto/${encodeURIComponent(item.id)}`,
      imageLink: image.storageUrl, brand: attribute("brand", "marca"), gtins: [attribute("gtin", "ean")], condition,
      price: { amountMicros: String(Math.round(check.price! * 1_000_000)), currencyCode: item.currency.toUpperCase() },
      availability: item.inventory.status === "out_of_stock" || item.inventory.quantity === 0 ? "OUT_OF_STOCK" : item.inventory.status === "on_backorder" ? "BACKORDER" : "IN_STOCK",
    },
  };
  return { itemId: item.id, issues: [], input, hash: createHash("sha256").update(JSON.stringify(input)).digest("hex") };
}
