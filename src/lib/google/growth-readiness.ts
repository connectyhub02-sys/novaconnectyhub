import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { analyticsStreams, googleRead, hasGoogleScope } from "./service-discovery";
import { searchInspect, searchSitemaps, searchSites, urlBelongsToSite } from "@/lib/analytics/search-explorer";
import { growthAdsContext, conversionFields } from "./growth-ads";
import { conversionDestination, sameWebPage, savedConversion, type PreparedAdsConversion } from "./growth-policy";

export type GrowthCheck = { id: string; title: string; state: "ready" | "pending" | "error" | "optional"; detail: string };
export type GrowthReadiness = {
  checkedAt: string; platform: boolean; siteUrl: string; checks: GrowthCheck[];
  measurementId: string | null; adsConversionId: string | null; customerId: string;
  prepared: PreparedAdsConversion | null; canPrepareAds: boolean;
  platformMeasurementEnabled: boolean; platformMeasurementAvailable: boolean;
};
export async function growthReadiness(client: SupabaseClient, org: string, platform: boolean, siteUrl: string): Promise<GrowthReadiness> {
  const { token, integration } = await organizationAnalyticsToken(client, org, null);
  const m = integration.metadata || {}, scopes: string[] = integration.scopes || [];
  const customerId = String(m.selected_customer_id || "");
  const result: GrowthReadiness = { checkedAt: new Date().toISOString(), platform, siteUrl, checks: [], measurementId: null,
    adsConversionId: null, customerId, prepared: null, canPrepareAds: false,
    platformMeasurementEnabled: platform && m.platform_signup_measurement === true, platformMeasurementAvailable: platform && Boolean(process.env.TRACKING_PUBLIC_TOKEN_SECRET) };
  const check = (id: string, title: string, state: GrowthCheck["state"], detail: string) => ({ id, title, state, detail });
  const tasks = await Promise.allSettled([
    (async (): Promise<GrowthCheck[]> => {
      if (!hasGoogleScope(scopes, "analytics.readonly")) return [check("analytics", "Analytics", "pending", "Autorize a leitura do Analytics para esta empresa.")];
      if (!m.analytics_property_id || !m.analytics_stream_id) return [check("analytics", "Analytics", "pending", "Escolha a propriedade e o fluxo Web abaixo. Se ainda não existem, crie-os no Google; a autorização atual permite leitura, não criação.")];
      const streams = await analyticsStreams(token, m.analytics_property_id);
      const stream = streams.find(s => s.id === m.analytics_stream_id);
      if (!stream) return [check("analytics", "Fluxo do Analytics", "pending", "O fluxo salvo não está disponível na propriedade. Selecione um fluxo autorizado.")];
      result.measurementId = stream.measurementId;
      const checks = [check("analytics", "Propriedade e fluxo", "ready", `Propriedade ${m.analytics_property_id} · ${stream.measurementId}.`),
        check("analytics-url", "Endereço do fluxo", sameWebPage(stream.url, siteUrl) ? "ready" : "pending", sameWebPage(stream.url, siteUrl) ? "O endereço Web corresponde à página desta operação." : `O fluxo informa ${stream.url || "endereço ausente"}. Confirme que ele mede ${siteUrl} antes de instalar a tag.`)];
      const propertyPath = `https://analyticsadmin.googleapis.com/v1beta/properties/${m.analytics_property_id}`;
      const [events, links] = await Promise.allSettled([
        (async () => {
          const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${m.analytics_property_id}:runReport`, {
            method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ dateRanges: [{ startDate: "29daysAgo", endDate: "today" }], dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }],
              dimensionFilter: { filter: { fieldName: "streamId", stringFilter: { matchType: "EXACT", value: stream.id.split("/").at(-1) } } }, limit: 100 }),
          });
          if (!r.ok) throw new Error("Relatório indisponível.");
          return r.json();
        })(), googleRead(token, `${propertyPath}/googleAdsLinks?pageSize=200`),
      ]);
      if (events.status === "fulfilled") {
        const rows: { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }[] = events.value.rows || [];
        const pageViews = rows.find(r => r.dimensionValues?.[0]?.value === "page_view")?.metricValues?.[0]?.value || "0";
        const expectedEvent = platform ? "sign_up" : "begin_checkout";
        const conversions = rows.find(r => r.dimensionValues?.[0]?.value === expectedEvent)?.metricValues?.[0]?.value || "0";
        checks.push(check("collection", "Coleta do Analytics · últimos 30 dias", Number(pageViews) > 0 ? "ready" : "pending", `${pageViews} visualização(ões) recebida(s) pelo fluxo; ${conversions} evento(s) ${expectedEvent}. Dados consolidados podem atrasar. Isso não comprova atribuição a anúncios nem venda paga.`));
      } else checks.push(check("collection", "Coleta do Analytics", "error", "A propriedade está acessível, mas o relatório de eventos não respondeu. Tente verificar novamente."));
      if (links.status === "fulfilled") {
        const linked = (links.value.googleAdsLinks || []).some((l: { customerId: string }) => l.customerId === customerId);
        checks.push(check("analytics-ads-link", "Vínculo Analytics com Ads", linked ? "ready" : "optional", linked ? "A conta anunciante selecionada está vinculada ao Analytics." : "Ainda não há vínculo com a conta selecionada. É opcional para compartilhar dados entre os serviços; a conexão atual não autoriza criá-lo. Os relatórios de cada serviço continuam independentes."));
      } else checks.push(check("analytics-ads-link", "Vínculo Analytics com Ads", "error", "Não foi possível verificar os vínculos desta propriedade."));
      return checks;
    })(),
    (async (): Promise<GrowthCheck[]> => {
      if (!hasGoogleScope(scopes, "webmasters.readonly")) return [check("search", "Search Console", "pending", "Autorize a leitura do Search Console para esta empresa.")];
      const site = String(m.search_console_site_url || "");
      if (!site) return [check("search", "Search Console", "pending", `Adicione e verifique no Google a propriedade da sua página (${siteUrl}) e selecione-a abaixo. A autorização atual não permite criar propriedades ou enviar sitemaps.`)];
      if (!(await searchSites(token)).some(s => s.siteUrl === site) || !urlBelongsToSite(siteUrl, site)) return [check("search", "Propriedade do Search Console", "pending", "Selecione uma propriedade verificada que inclua a página desta operação.")];
      const checks = [check("search", "Propriedade do Search Console", "ready", `Acesso confirmado: ${site}.`)];
      const [inspection, sitemaps] = await Promise.allSettled([searchInspect(token, site, siteUrl), searchSitemaps(token, site)]);
      if (inspection.status === "fulfilled") {
        const status = inspection.value.indexStatusResult;
        checks.push(check("index", "Indexação da página", status?.verdict === "PASS" ? "ready" : "pending", `${status?.coverageState || "O Google ainda não informou a cobertura."}${status?.lastCrawlTime ? ` Último rastreamento: ${status.lastCrawlTime}.` : ""} Esta consulta lê o índice; não solicita indexação.`));
      } else checks.push(check("index", "Indexação da página", "error", "A inspeção do índice não respondeu. A propriedade continua selecionada."));
      if (sitemaps.status === "fulfilled") {
        const maps: { errors?: string; warnings?: string }[] = sitemaps.value;
        const errors = maps.reduce((sum, item) => sum + Number(item.errors || 0), 0);
        const warnings = maps.reduce((sum, item) => sum + Number(item.warnings || 0), 0);
        checks.push(check("sitemaps", "Sitemaps no Google", maps.length && !errors ? "ready" : "pending", `${maps.length} sitemap(s) cadastrado(s), ${errors} erro(s), ${warnings} aviso(s). A existência de sitemap não garante indexação de todas as páginas.`));
      } else checks.push(check("sitemaps", "Sitemaps no Google", "error", "Não foi possível consultar os sitemaps da propriedade."));
      return checks;
    })(),
    (async (): Promise<GrowthCheck[]> => {
      if (!hasGoogleScope(scopes, "adwords") || !customerId) return [check("ads", "Google Ads", "optional", "Conecte e selecione uma conta anunciante se quiser acompanhar anúncios pagos.")];
      const ctx = await growthAdsContext(client, org);
      if (ctx.customerId !== customerId) throw new Error("A conexão mudou durante a consulta.");
      if (ctx.account.manager || ctx.account.status !== "ENABLED") return [check("ads", "Google Ads", "pending", "Selecione uma conta anunciante ativa; administradoras não veiculam campanhas próprias.")];
      const tracking = ctx.account.conversionTrackingSetting;
      result.adsConversionId = /^\d{6,15}$/.test(tracking?.conversionTrackingId || "") ? `AW-${tracking.conversionTrackingId}` : null;
      result.canPrepareAds = tracking?.googleAdsConversionCustomer === `customers/${customerId}`;
      const [campaigns, conversions] = await Promise.allSettled([
        ctx.read("SELECT campaign.id FROM campaign WHERE campaign.status != 'REMOVED' LIMIT 1"),
        ctx.read(`SELECT ${conversionFields} FROM conversion_action WHERE conversion_action.status != 'REMOVED' LIMIT 100`),
      ]);
      const checks = [check("ads", "Conta anunciante", "ready", `Conta ${customerId} ativa e acessível.`)];
      checks.push(campaigns.status === "rejected" ? check("ads-data", "Campanhas", "error", "Não foi possível consultar campanhas.") :
        check("ads-data", "Campanhas", "ready", campaigns.value.results?.length ? "Há campanhas cadastradas. Nenhuma campanha foi alterada por esta verificação." : "Nenhuma campanha cadastrada. A conexão funciona; métricas e análise de desempenho aparecerão quando houver atividade."));
      if (conversions.status === "fulfilled") {
        const actions = (conversions.value.results || []).map((r: { conversionAction: { resourceName: string; tagSnippets?: { eventSnippet?: string }[]; status: string; primaryForGoal?: boolean } }) => r.conversionAction);
        const candidate = savedConversion(m.prepared_ads_conversion, customerId);
        const live = candidate ? actions.find((a: { resourceName: string }) => a.resourceName === candidate.resourceName) : null;
        const destination = live ? conversionDestination(live.tagSnippets) : null;
        if (candidate && live?.status === "ENABLED" && !live.primaryForGoal && destination?.adsConversionId === candidate.adsConversionId && destination?.label === candidate.label) result.prepared = candidate;
        checks.push(check("ads-conversion", "Ações de conversão", result.prepared ? "ready" : "pending", result.prepared ? "Ação secundária preparada no Google. A instalação e a coleta são etapas separadas; nenhum resultado foi simulado." : `${actions.length} ação(ões) retornada(s). Prepare a medição abaixo ou revise uma ação existente. Não use uma visita como comprovação de venda.`));
      } else { result.prepared = null; checks.push(check("ads-conversion", "Ações de conversão", "error", "Não foi possível verificar as ações. Nenhuma configuração foi alterada.")); }
      return checks;
    })(),
  ]);
  tasks.forEach((task, i) => result.checks.push(...(task.status === "fulfilled" ? task.value : [check(["analytics", "search", "ads"][i], ["Analytics", "Search Console", "Google Ads"][i], "error", "Não foi possível concluir a consulta deste serviço. Confira a autorização e tente novamente.")])));
  const tag = await client.from("google_store_tags").select("measurement_id,ads_conversion_id,lead_label,enabled").eq("organization_id", org).maybeSingle();
  result.checks.push(tag.error ? check("installation", "Instalação da medição", "error", "Não foi possível consultar a configuração local.") : platform ?
    check("installation", "Medição de cadastros da plataforma", result.platformMeasurementEnabled ? result.prepared ? "ready" : "pending" : "optional", result.platformMeasurementEnabled ? result.prepared ? "Medição de cadastro habilitada, com escolha da pessoa após concluir o cadastro. Coleta e atribuição ainda dependem de eventos reais consentidos; este estado não comprova recebimento no Google." : "A opção está habilitada, mas a ação não foi confirmada nesta consulta. Confira a conta e a preparação; você pode desligar a medição acima." : "Medição de cadastro desligada. O caminho de envio está preparado e só será usado após ativação abaixo e consentimento da pessoa. O Analytics de navegação continua independente.") :
    check("installation", "Instalação na loja", tag.data?.enabled ? "ready" : "optional", tag.data?.enabled ? "A medição está habilitada na loja e depende do consentimento do visitante. Confirme a coleta real no relatório acima." : "Medição desligada. Importe os identificadores e ative somente se quiser medir visitas e pedidos iniciados. Isso não cria anúncios."));
  return result;
}
