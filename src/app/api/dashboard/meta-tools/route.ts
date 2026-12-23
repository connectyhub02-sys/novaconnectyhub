import { NextResponse } from "next/server";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { metaOrganicAccess, OrganicAccessError } from "@/lib/meta/organic-access";
import { resolvePlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { expandedInsights } from "@/lib/meta/expanded-insights";
import { createAdPart, listCanvases, listPromotablePosts } from "@/lib/meta/expanded-ads";
import { extendedKeys, extendedMeta, adBodyLimit, audienceBodyLimit } from "@/lib/meta/expanded-contract";
import { limitedOfficialBody } from "@/lib/connectyhub-api/official-request";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { loadInboxContext } from "@/lib/meta/inbox-content";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord } from "@/lib/meta/ads-leads-context";
import { isPublicCommerceAvailable } from "@/lib/sales-catalog/public-commerce-access";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { checkZips, companyPin, geocode, reverseGeocode, searchPlaces } from "@/lib/meta/geo-search";
import { parseZips } from "@/lib/meta/geo-targets";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(e: unknown) {
  const status = e instanceof AnalyticsAccessError || e instanceof OrganicAccessError ? e.status : 400;
  return json(
    {
      error:
        e instanceof Error && e.message.length < 480 ? e.message : "Não foi possível concluir a operação.",
      uncertain: Boolean((e as { uncertain?: boolean })?.uncertain),
    },
    status,
  );
}
const manager = requireAdsManager;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    if (params.get("view") === "setup") {
      const { client, organizationId } = await manager(request);
      const ctx = await loadInboxContext(client, organizationId);
      if (!ctx.pageId || !ctx.adAccountId || !ctx.scopes.includes("ads_management"))
        throw Error(
          "Autorize a gestão de anúncios e selecione a Página e a conta de anúncios em Contas conectadas.",
        );
      const numbers = await client
        .from("meta_whatsapp_connections")
        .select("phone_number_id,display_phone")
        .eq("organization_id", organizationId)
        .eq("status", "connected");
      if (numbers.error) throw Error("Não foi possível carregar os números.");
      // WhatsApp scanned in Atendimento (not the official API) can also receive ads, once linked to the Page.
      const instances = await client.from("whatsapp_instances").select("id,phone_number,display_name")
        .eq("organization_id", organizationId).eq("status", "connected");
      const official = new Set((numbers.data ?? []).map(n => String(n.display_phone ?? "").replace(/\D/g, "")));
      const scanned = (instances.data ?? []).map(i => ({ id: String(i.id), phone: String(i.phone_number ?? "").replace(/\D/g, ""), name: typeof i.display_name === "string" ? i.display_name : "" }))
        .filter(i => /^\d{8,15}$/.test(i.phone) && !official.has(i.phone));
      // The company's own ConnectyHub store: the preferred website destination, where the Pixel measures.
      const org = await client.from("organizations").select("slug").eq("id", organizationId).maybeSingle();
      const store = { url: `${getAppBaseUrl()}/loja/${encodeURIComponent(String(org.data?.slug || organizationId))}`, available: await isPublicCommerceAvailable(organizationId, client).catch(() => false) };
      // Page name and profile photo for the ad preview (the identity Meta shows on the ad); optional.
      const page = await adsLeadsGraph({ ...ctx, pageToken: ctx.pageToken ?? "" }, ctx.pageId, { fields: "name,picture.type(large){url}" }, true)
        .catch(() => ({} as Record<string, unknown>));
      const pageName = typeof page.name === "string" ? page.name : "";
      const pictureUrl = metaRecord(metaRecord(page.picture).data).url;
      const pagePicture = typeof pictureUrl === "string" && pictureUrl.startsWith("https://") ? pictureUrl : "";
      return json({ account: ctx.adAccountId, page: ctx.pageId, pageName, pagePicture, numbers: numbers.data, scanned, store, instagram: Boolean(ctx.instagramId) });
    }
    if (params.get("view") === "posts") {
      // Recent posts of the Page or the Instagram that can be turned into ads ("Usar publicação existente").
      const { client, organizationId } = await manager(request);
      const ctx = await loadInboxContext(client, organizationId);
      const network = params.get("network") === "instagram" ? "instagram" : "facebook";
      if (network === "instagram" && !ctx.instagramId) return json({ posts: [], notice: "Conecte o Instagram da empresa em Contas conectadas." });
      try { return json({ posts: await listPromotablePosts({ ...ctx, pageToken: ctx.pageToken ?? "" }, network) }); }
      catch { return json({ posts: [], notice: "A Meta não liberou as publicações agora. Reconecte a Meta ou tente de novo em instantes." }); }
    }
    if (params.get("view") === "canvases") {
      // Published Instant Experiences of the connected Page (made in Meta's builder), for the ad destination.
      const { client, organizationId } = await manager(request);
      const ctx = await loadInboxContext(client, organizationId);
      if (!ctx.pageId) throw Error("Selecione a Página em Contas conectadas.");
      try { return json({ canvases: await listCanvases({ ...ctx, pageToken: ctx.pageToken ?? "" }), page: ctx.pageId }); }
      catch { return json({ canvases: [], page: ctx.pageId, unavailable: true }); }
    }
    if (params.get("view") === "whatsapp_code") {
      // The Page-link confirmation code Meta sends to the scanned WhatsApp, shown so the owner does not need the phone.
      const { client, organizationId } = await manager(request);
      const instance = params.get("instance") ?? "";
      if (!/^[0-9a-f-]{36}$/i.test(instance)) return json({ code: null });
      const since = new Date(Date.now() - 15 * 60000).toISOString();
      const recent = await client.from("conversation_messages").select("text_content,occurred_at")
        .eq("organization_id", organizationId).eq("whatsapp_instance_id", instance).eq("direction", "inbound")
        .gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(30);
      if (recent.error) throw Error("Não foi possível ler as mensagens recentes.");
      const found = (recent.data ?? []).map(m => String(m.text_content ?? ""))
        .filter(t => /facebook|meta|instagram|whatsapp/i.test(t) && /c[oó]digo|code/i.test(t))
        .map(t => t.match(/\b(\d{3})[\s-]?(\d{3})\b/)).find(Boolean);
      return json({ code: found ? found[1] + found[2] : null });
    }
    if (params.get("view") === "interests") {
      // Interest search for the audience, as in Meta's Ads Manager.
      const { client, organizationId } = await manager(request);
      const q = (params.get("q") ?? "").trim();
      if (q.length < 2 || q.length > 80) return json({ interests: [] });
      const ctx = await loadAdsLeadsContext(client, organizationId);
      const body = await adsLeadsGraph(ctx, "search", { type: "adinterest", q, locale: "pt_BR", limit: "10" }, false);
      const interests = (Array.isArray(body.data) ? body.data : []).map(metaRecord)
        .filter(i => /^\d{1,30}$/.test(String(i.id)) && typeof i.name === "string")
        .map(i => ({ id: String(i.id), name: String(i.name), size: Number(i.audience_size_upper_bound) || null }));
      return json({ interests });
    }
    if (params.get("view") === "audiences") {
      // Custom and lookalike audiences of the selected ad account (to target or exclude).
      const { client, organizationId } = await manager(request);
      const ctx = await loadAdsLeadsContext(client, organizationId);
      const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/customaudiences`, { fields: "id,name,subtype,approximate_count_lower_bound,approximate_count_upper_bound,operation_status", limit: "200" }, false);
      const audiences = (Array.isArray(body.data) ? body.data : []).map(metaRecord)
        .filter(a => /^\d{1,30}$/.test(String(a.id)))
        .map(a => ({ id: String(a.id), name: String(a.name ?? a.id), subtype: String(a.subtype ?? ""), size: Number(a.approximate_count_lower_bound) > 0 ? Number(a.approximate_count_lower_bound) : null }));
      return json({ audiences });
    }
    // "Onde anunciar": places Meta knows, CEP lists, addresses on the map and the company's own address.
    if (params.get("view") === "places") {
      const { client, organizationId } = await manager(request);
      return json(await searchPlaces(client, organizationId, params.get("q") ?? ""));
    }
    if (params.get("view") === "zips") {
      const { client, organizationId } = await manager(request);
      return json(await checkZips(await loadAdsLeadsContext(client, organizationId), parseZips((params.get("list") ?? "").slice(0, 4000)).areas));
    }
    if (params.get("view") === "geocode") {
      const { client } = await manager(request);
      const at = params.has("lat") ? await reverseGeocode(client, Number(params.get("lat")), Number(params.get("lng"))) : await geocode(client, params.get("q") ?? "");
      return json({ point: at });
    }
    if (params.get("view") === "company_pin") {
      const { client, organizationId } = await manager(request);
      return json({ pin: await companyPin(client, organizationId) });
    }
    if (params.get("view") === "cities") {
      // City search for ad targeting: the owner types a name instead of a Meta location code.
      const { client, organizationId } = await manager(request);
      const q = (params.get("q") ?? "").trim();
      if (q.length < 2 || q.length > 80) return json({ cities: [] });
      const ctx = await loadAdsLeadsContext(client, organizationId);
      const body = await adsLeadsGraph(ctx, "search", { type: "adgeolocation", location_types: JSON.stringify(["city"]), q, country_code: "BR", limit: "8" }, false);
      const cities = (Array.isArray(body.data) ? body.data : []).map(metaRecord)
        .filter(c => typeof c.key === "string" && /^\d{1,30}$/.test(c.key) && typeof c.name === "string")
        .map(c => ({ key: String(c.key), name: String(c.name), region: typeof c.region === "string" ? c.region.replace(/\s*\((state|estado)\)$/i, "") : "" }));
      return json({ cities });
    }
    const { client, organizationId, company, workspace } = await metaOrganicAccess(request);
    const entitlement = resolvePlanFeatureEntitlement("meta_organic_insights", {
      isPlatformAdmin: workspace.profile.isPlatformAdmin,
      organizationStatus: company.status,
      planCode: company.planCode,
      featureOverrides: company.featureOverrides,
    });
    if (!entitlement.allowed) throw new OrganicAccessError(entitlement.description, 403);
    return json(
      await expandedInsights(client, organizationId, Object.fromEntries(params), params.has("ids")),
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
    const action = extendedKeys.find((key) => key === new URL(request.url).searchParams.get("action"));
    if (!action || extendedMeta[action].family !== "ads_manage" || extendedMeta[action].method !== "POST")
      return json({ error: "Operação desconhecida." }, 400);
    const limit = action === "upload_ad_media" ? adBodyLimit : action === "create_audience" ? audienceBodyLimit : 64000;
    const guard = validatePublicWriteRequest({
      headers: request.headers,
      requestUrl: request.url,
      routeKey: "meta-tools",
      maxPayloadBytes: limit,
      rateLimit: { limit: 25, windowMs: 60000 },
    });
    if (!guard.ok) return json({ error: guard.message }, guard.status);
    const { client, organizationId } = await manager(request);
    const body = JSON.parse(new TextDecoder().decode(await limitedOfficialBody(request, limit)));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw Error("Dados inválidos.");
    // Creates paused objects; publish_campaign turns them on only with the amount the owner confirmed on screen.
    return json(await createAdPart(client, organizationId, action, body, 100000, { allowScannedNumbers: true, source: "panel" }));
  } catch (e) {
    return failure(e);
  }
}
