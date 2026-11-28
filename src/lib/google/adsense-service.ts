import "server-only";
import { serviceList, serviceRequest } from "./services-http";
import { googleAccountPath, childPath } from "./services-policy";
export type AdsenseAccount = { name: string; displayName: string; state: string; pendingTasks?: string[] };
export type AdsenseSite = { name: string; domain: string; state: string; autoAdsEnabled?: boolean };
export type AdsenseClient = { name: string; productCode: string; state: string };
export type AdsenseUnit = { name: string; displayName: string; state: string };
export type AdsenseReport = { headers?: { name: string; currencyCode?: string; type: string }[]; rows?: { cells: { value: string }[] }[]; totals?: { cells: { value: string }[] }; warnings?: string[]; totalMatchedRows?: string };
const root = "https://adsense.googleapis.com/v2/";
export async function adsenseAccounts(token: string) { return serviceList<AdsenseAccount>(token, `${root}accounts?pageSize=100`, "accounts"); }
export async function assertAdsenseAccount(token: string, account: string) {
  googleAccountPath("adsense", account);
  const accounts = await adsenseAccounts(token);
  const found = accounts.find(a => a.name === account);
  if (!found) throw new Error("Esta conta AdSense não está acessível nesta conexão.");
  return found;
}
export async function adsenseOverview(token: string, account: string, domain?: string, range = "LAST_30_DAYS") {
  const selected = await assertAdsenseAccount(token, account);
  const [sites, clients] = await Promise.all([
    serviceList<AdsenseSite>(token, `${root}${account}/sites?pageSize=100`, "sites"),
    serviceList<AdsenseClient>(token, `${root}${account}/adclients?pageSize=100`, "adClients"),
  ]);
  if (domain && !sites.some(s => s.domain === domain)) throw new Error("Escolha um site desta conta AdSense.");
  const notice: string[] = [];
  let report: AdsenseReport | null = null;
  if (domain) {
    const url = new URL(`${root}${account}/reports:generate`);
    url.searchParams.set("dateRange", ["LAST_7_DAYS", "LAST_30_DAYS", "MONTH_TO_DATE"].includes(range) ? range : "LAST_30_DAYS");
    url.searchParams.set("dimensions", "DATE"); url.searchParams.set("filters", `DOMAIN_NAME==${domain}`);
    for (const metric of ["ESTIMATED_EARNINGS", "PAGE_VIEWS", "IMPRESSIONS", "CLICKS", "PAGE_VIEWS_RPM", "PAGE_VIEWS_CTR"]) url.searchParams.append("metrics", metric);
    url.searchParams.set("orderBy", "+DATE"); url.searchParams.set("limit", "100");
    try { report = await serviceRequest<AdsenseReport>(token, url.toString()); } catch (e) { notice.push(e instanceof Error ? e.message : "Relatório indisponível."); }
  }
  return { account: selected, sites, clients, report, notices: notice };
}
export async function adsenseAdCode(token: string, account: string, adClient: string, adUnit?: string) {
  await assertAdsenseAccount(token, account);
  childPath(adClient, account, "adclients");
  const clients = await serviceList<AdsenseClient>(token, `${root}${account}/adclients`, "adClients");
  if (!clients.some(c => c.name === adClient && c.productCode === "AFC")) throw new Error("Selecione um cliente AdSense para conteúdo desta conta.");
  if (adUnit) childPath(adUnit, adClient, "adunits");
  const result = await serviceRequest<{ adCode?: string }>(token, `${root}${adUnit || adClient}/adcode`);
  return { code: result.adCode || "", detail: "Código oficial para instalação no site aprovado. A veiculação depende da aprovação do site, configuração de anúncios e consentimento dos visitantes." };
}
