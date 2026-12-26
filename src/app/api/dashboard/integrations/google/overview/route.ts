import { NextResponse } from "next/server";
import { organizationAnalyticsToken, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { adsenseAccounts } from "@/lib/google/adsense-service";
import { googleHubAccess } from "@/lib/google/hub-access";
import { adsenseState, loadSearch, loadVisits, overviewDays, type Overview, type ServiceState } from "@/lib/google/hub-overview";
import { serviceList } from "@/lib/google/services-http";
import { googleServiceScopes, scopeGranted, serviceAvailable, type GoogleService } from "@/lib/google/services-policy";
import { getServiceConnection } from "@/lib/google/services-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const why = (e: unknown) => (e instanceof Error && !["TimeoutError", "TypeError", "SyntaxError"].includes(e.name) ? e.message : "O Google não respondeu agora. Tente atualizar em alguns minutos.");

export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request), asked = Number(new URL(request.url).searchParams.get("days")), days = overviewDays.find(d => d === asked) ?? 28;
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId, null);
    const meta = integration.metadata ?? {}, scopes: string[] = integration.scopes ?? [], property = String(meta.analytics_property_id || ""), site = String(meta.search_console_site_url || "");
    const canVisits = /^\d{1,20}$/.test(property) && scopeGranted(scopes, "analytics.readonly") && resourceAllowed(meta, "analytics", property), canSearch = Boolean(site) && scopeGranted(scopes, "webmasters.readonly") && resourceAllowed(meta, "search", site);
    const services: GoogleService[] = ["merchant", "tagmanager", "adsense"];
    const [visits, search, ...rows] = await Promise.allSettled([
      canVisits ? loadVisits(token, property, days, ctx.platform ? ["www.connectyhub.com.br", "connectyhub.com.br"] : null) : Promise.resolve(null),
      canSearch ? loadSearch(token, site, days) : Promise.resolve(null),
      ...services.map(async (id): Promise<ServiceState> => {
        const label = { merchant: "Produtos no Google", tagmanager: "Tag Manager", adsense: "AdSense" }[id], row = await getServiceConnection(ctx.client, ctx.organizationId, id);
        if (row?.config.disabled) return { id, label, state: "off", title: "Desligado por você", detail: "Religue quando quiser, em Configurar." };
        if (!serviceAvailable(id, ctx.platform)) return { id, label, state: "waiting", title: "Aguardando o Google", detail: "O Google ainda precisa liberar este serviço para as empresas da ConnectyHub." };
        if (!row?.account_path) return { id, label, state: "off", title: "Não configurado", detail: "Opcional. Use só se fizer sentido para o seu negócio." };
        if (row.config.merchantMode !== "platform" && !googleServiceScopes[id].every(s => scopeGranted(scopes, s))) return { id, label, state: "action", title: "Falta sua autorização", detail: "Autorize este serviço outra vez, em Configurar." };
        if (id === "adsense") {
          const account = (await adsenseAccounts(token)).find(a => a.name === row.account_path);
          if (!account) return { id, label, state: "action", title: "Conta não encontrada", detail: "Esta conexão não vê mais a conta escolhida." };
          return { id, label, ...adsenseState(account, await serviceList(token, `https://adsense.googleapis.com/v2/${row.account_path}/sites?pageSize=100`, "sites"), String(row.config.domain || "") || null) };
        }
        if (id === "merchant") return row.last_result?.error ? { id, label, state: "action", title: "O último envio falhou", detail: String(row.last_result.error).slice(0, 200) }
          : row.automatic ? { id, label, state: "ok", title: "Enviando sozinho", detail: "Preço e estoque são atualizados no Google automaticamente." } : { id, label, state: "waiting", title: "Conta escolhida, envio desligado", detail: "Os produtos ainda não vão para o Google sozinhos." };
        return row.config.installed ? { id, label, state: "ok", title: "Instalado na loja", detail: "As medições escolhidas estão ativas." } : { id, label, state: "waiting", title: "Conta escolhida, sem instalar", detail: "As tags ainda não estão na página." };
      }),
    ]);
    const ready = (id: ServiceState["id"], label: string, ok: boolean, title: string, detail: string, missing: string): ServiceState => ok ? { id, label, state: "ok", title, detail } : { id, label, state: "action", title: "Falta escolher", detail: missing };
    const result: Overview = { days, visits: visits.status === "fulfilled" ? visits.value as Overview["visits"] : null, search: search.status === "fulfilled" ? search.value as Overview["search"] : null,
      visitsNote: visits.status === "rejected" ? why(visits.reason) : canVisits ? null : "Escolha a propriedade do Analytics em Configurar para ver as visitas.",
      searchNote: search.status === "rejected" ? why(search.reason) : canSearch ? null : "Escolha o site do Search Console em Configurar para ver como você aparece na busca.",
      services: [ready("analytics", "Analytics", canVisits, "Medindo visitas", String(meta.analytics_property_name || `Propriedade ${property}`), "Escolha a propriedade desta empresa."),
        ready("search", "Search Console", canSearch, "Lendo a busca", site.replace("sc-domain:", ""), "Escolha o site verificado no Google."),
        ready("ads", "Google Ads", Boolean(meta.selected_customer_id), "Conta escolhida", "Os resultados ficam em Google Ads.", "Escolha a conta de anúncios, se for anunciar."),
        ...rows.map((r, i) => r.status === "fulfilled" ? r.value as ServiceState : { id: services[i], label: { merchant: "Produtos no Google", tagmanager: "Tag Manager", adsense: "AdSense" }[services[i]], state: "waiting" as const, title: "Sem resposta agora", detail: why(r.reason) })] };
    return json(result);
  } catch (e) { return json({ error: why(e) }, e instanceof OrganizationAnalyticsError ? e.status : statusForDashboardCompanyScopeError(e, 422)); }
}
