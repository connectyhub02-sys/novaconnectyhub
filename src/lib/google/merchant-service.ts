import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapSalesCatalogItem, attachSalesCatalogSkus } from "@/lib/client-os/sales-catalog";
import { isSalesCatalogDisplayableProduct } from "@/lib/sales-catalog/shared";
import { serviceList, serviceRequest, GoogleServiceError } from "./services-http";
import { childPath, googleAccountPath, sameWebsite } from "./services-policy";
import { merchantOffer } from "./merchant-product";
import type { ServiceConnection } from "./services-store";
export type MerchantAccount = { name: string; accountName: string; accountId: string };
export type MerchantSource = { name: string; displayName: string; input?: string; primaryProductDataSource?: { feedLabel?: string; contentLanguage?: string } };
type Homepage = { uri?: string; claimed?: boolean };
type Receipt = { item_id: string; account_path: string; data_source: string; input_name: string; content_hash: string; synced_at: string };
const root = "https://merchantapi.googleapis.com/";
export async function merchantDeveloperStatus(token: string) {
  try { return { data: await serviceRequest<Record<string, unknown>>(token, `${root}accounts/v1/accounts:getAccountForGcpRegistration`) }; }
  catch (e) { return { error: e instanceof Error ? e.message : "Registro de desenvolvedor indisponível." }; }
}
export async function registerMerchantDeveloper(token: string, account: string, email: string) {
  googleAccountPath("merchant", account);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Informe o e-mail profissional para avisos da API.");
  // Google validates ADMIN and verified site here. All preflight reads are blocked
  // before registration, including account listing and homepage lookup.
  return serviceRequest<Record<string, unknown>>(token, `${root}accounts/v1/${account}/developerRegistration:registerGcp`, "POST", { developerEmail: email });
}
export function ownedMerchantInput(name: string, account: string, org: string, item: string) {
  const prefix = `${account}/productInputs/`, id = `pt~BR~ch-${org}-${item}`;
  return name === prefix + id || name === prefix + Buffer.from(id).toString("base64url");
}
export async function merchantAccounts(token: string) { return serviceList<MerchantAccount>(token, `${root}accounts/v1/accounts?pageSize=100`, "accounts"); }
export async function assertMerchantAccount(token: string, account: string) {
  googleAccountPath("merchant", account);
  if (!(await merchantAccounts(token)).some(a => a.name === account)) throw new Error("Esta conta Merchant não está acessível nesta conexão.");
}
export async function merchantOverview(token: string, account: string) {
  await assertMerchantAccount(token, account);
  const requests = {
    homepage: () => serviceRequest<Homepage>(token, `${root}accounts/v1/${account}/homepage`),
    sources: () => serviceList<MerchantSource>(token, `${root}datasources/v1/${account}/dataSources?pageSize=100`, "dataSources"),
    issues: () => serviceList<Record<string, unknown>>(token, `${root}accounts/v1/${account}/issues?pageSize=100`, "accountIssues"),
    shipping: async () => {
      try { return await serviceRequest<Record<string, unknown>>(token, `${root}accounts/v1/${account}/shippingSettings`); }
      catch (e) {
        if (e instanceof GoogleServiceError && e.status === 404) return { services: [], notConfigured: true };
        throw e;
      }
    },
    returns: () => serviceList<Record<string, unknown>>(token, `${root}accounts/v1/${account}/onlineReturnPolicies?pageSize=100`, "onlineReturnPolicies"),
    products: () => serviceList<Record<string, unknown>>(token, `${root}products/v1/${account}/products?pageSize=250`, "products"),
  };
  const parts = await Promise.all(Object.entries(requests).map(async ([key, run]) => { try { return [key, { data: await run() }] as const; } catch (e) { return [key, { error: e instanceof Error ? e.message : "Consulta indisponível." }] as const; } }));
  return Object.fromEntries(parts);
}
/** Read-only preflight also used before opting in to the scheduled worker. */
export async function assertMerchantSyncReady(token: string, row: ServiceConnection, verifiedSiteUrl: string) {
  const account = googleAccountPath("merchant", row.account_path);
  const source = childPath(row.config.dataSource, account, "dataSources");
  await assertMerchantAccount(token, account);
  const homepage = await serviceRequest<Homepage>(token, `${root}accounts/v1/${account}/homepage`);
  if (!homepage.claimed || !sameWebsite(homepage.uri || "", verifiedSiteUrl)) throw new Error(`O site desta operação (${verifiedSiteUrl}) ainda não está reivindicado nesta conta Merchant. Para lojas no domínio compartilhado, a ConnectyHub precisa concluir a estrutura de contas da plataforma. Não reivindique o domínio inteiro para uma empresa cliente.`);
  const remoteSource = await serviceRequest<MerchantSource>(token, `${root}datasources/v1/${source}`);
  if (remoteSource.displayName !== `ConnectyHub ${row.organization_id}` || remoteSource.input !== "API") throw new Error("A fonte selecionada não pertence à sincronização desta operação.");
  return { account, source };
}
export async function prepareMerchantSource(token: string, account: string, org: string) {
  await assertMerchantAccount(token, account);
  const sources = await serviceList<MerchantSource>(token, `${root}datasources/v1/${account}/dataSources?pageSize=100`, "dataSources");
  const name = `ConnectyHub ${org}`;
  const matches = sources.filter(s => s.displayName === name && s.input === "API" && s.primaryProductDataSource?.feedLabel === "BR" && s.primaryProductDataSource?.contentLanguage === "pt");
  if (matches.length > 1) throw new Error("Há fontes duplicadas com o nome da operação. Revise no Merchant antes de continuar.");
  const source = matches[0] || await serviceRequest<MerchantSource>(token, `${root}datasources/v1/${account}/dataSources`, "POST", { displayName: name, primaryProductDataSource: { contentLanguage: "pt", feedLabel: "BR", countries: ["BR"] } });
  childPath(source.name, account, "dataSources");
  return source;
}
export async function merchantCatalog(client: SupabaseClient, org: string, storeUrl: string) {
  const items = [];
  for (let page = 0; page < 20; page++) {
    const r = await client.from("intelligence_memory").select("id,organization_id,title,content,metadata,created_at,updated_at").eq("scope", "organization").eq("organization_id", org).eq("memory_type", "sales_catalog_item").order("id").range(page * 500, page * 500 + 499);
    if (r.error) throw new Error("Não foi possível ler o catálogo completo. Nenhum produto foi removido.");
    const batch = (r.data || []).map(mapSalesCatalogItem).filter(i => i.status === "active" && isSalesCatalogDisplayableProduct(i));
    items.push(...await attachSalesCatalogSkus(client, batch, { strict: true }));
    if ((r.data || []).length < 500) return items.map(i => merchantOffer(i, org, storeUrl));
  }
  throw new Error("O catálogo excede o limite desta sincronização. Nenhuma remoção foi aplicada.");
}
/** Call under the tenant/service lease. Only our receipt-owned inputs may be removed. */
export async function syncMerchantProducts(client: SupabaseClient, token: string, row: ServiceConnection, storeUrl: string, verifiedSiteUrl = storeUrl) {
  const org = row.organization_id;
  const { account, source } = await assertMerchantSyncReady(token, row, verifiedSiteUrl);
  const offers = await merchantCatalog(client, org, storeUrl);
  const receipts: Receipt[] = [];
  for (let page = 0; page < 20; page++) {
    const r = await client.from("google_merchant_products").select("item_id,account_path,data_source,input_name,content_hash,synced_at").eq("organization_id", org).order("item_id").range(page * 500, page * 500 + 499);
    if (r.error) throw new Error("Não foi possível ler os recibos da sincronização.");
    receipts.push(...(r.data || []));
    if ((r.data || []).length < 500) break;
    if (page === 19) throw new Error("Limite de recibos atingido. Nenhuma remoção foi aplicada.");
  }
  if (receipts.some(r => r.account_path !== account || r.data_source !== source)) throw new Error("Há produtos em outra fonte. Conclua a migração antes de trocar a conta.");
  const now = new Date();
  const result = { sent: 0, removed: 0, unchanged: 0, pending: 0, cursor: String(row.last_result.cursor || ""), rejected: offers.filter(o => !o.input).map(o => ({ itemId: o.itemId, issues: o.issues })), errors: [] as { itemId: string; message: string }[] };
  const valid = new Set(offers.filter(o => o.input).map(o => o.itemId));
  const removals = receipts.filter(r => !valid.has(r.item_id));
  const updates = offers.filter(o => {
    if (!o.input) return false;
    const old = receipts.find(r => r.item_id === o.itemId);
    if (old?.content_hash === o.hash && now.getTime() - Date.parse(old.synced_at) < 7 * 86400000) { result.unchanged++; return false; }
    return true;
  });
  const queue = [...removals.map(old => ({ key: `delete:${old.item_id}`, old, offer: null })), ...updates.map(offer => ({ key: `put:${offer.itemId}`, old: null, offer }))].sort((a,b) => a.key.localeCompare(b.key));
  // Stable round robin: a failing product cannot starve the rest of the catalog.
  const index = queue.findIndex(task => task.key > result.cursor);
  const rotated = index < 0 ? queue : [...queue.slice(index), ...queue.slice(0,index)];
  const batch = rotated.slice(0,8);
  result.pending = Math.max(0, queue.length - batch.length);
  for (const task of batch) {
    result.cursor = task.key;
    const itemId = task.old?.item_id || task.offer!.itemId;
    try {
      if (task.old) {
        const old = task.old;
        if (!ownedMerchantInput(old.input_name, account, org, itemId)) throw new Error("Recibo de produto inválido. Remoção interrompida.");
        try { await serviceRequest(token, `${root}products/v1/${old.input_name}?dataSource=${encodeURIComponent(source)}`, "DELETE"); } catch (e) { if (!(e instanceof GoogleServiceError && e.status === 404)) throw e; }
        const deleted = await client.from("google_merchant_products").delete().eq("organization_id", org).eq("item_id", itemId);
        if (deleted.error) throw new Error("Remoção enviada; falha ao registrar o recibo.");
        result.removed++;
      } else {
        const offer = task.offer!;
        const receipt = await serviceRequest<{ name: string }>(token, `${root}products/v1/${account}/productInputs:insert?dataSource=${encodeURIComponent(source)}`, "POST", offer.input);
        if (!ownedMerchantInput(receipt.name, account, org, itemId)) throw new Error("O Google não retornou um recibo válido.");
        const saved = await client.from("google_merchant_products").upsert({ organization_id: org, item_id: itemId, account_path: account, data_source: source, input_name: receipt.name, content_hash: offer.hash, synced_at: now.toISOString() }, { onConflict: "organization_id,item_id" });
        if (saved.error) throw new Error("Produto enviado; registro local pendente. A repetição usa o mesmo identificador.");
        result.sent++;
      }
    } catch (e) { result.errors.push({ itemId, message: e instanceof Error ? e.message : "Falha no envio." }); }
  }
  return result;
}
