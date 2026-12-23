import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { listOrganizationLocations } from "@/lib/company-locations/server";
import { creativeProducts } from "@/lib/meta/creative-studio";
import { isPublicCommerceAvailable } from "@/lib/sales-catalog/public-commerce-access";
import type { GoogleAdsContext } from "./client";
import { normalizePlan, type CampaignPlan } from "./plan";
import { searchProfileFor } from "./professions";

const uuid = /^[0-9a-f-]{36}$/i;
/** What the creation screens fill in by themselves: company, store, phone, WhatsApp, Merchant Center and profession. */
export async function adsWorkspace(client: SupabaseClient, organizationId: string, siteUrl: string) {
  const [org, activity, products, places, numbers, store] = await Promise.all([
    client.from("organizations").select("name").eq("id", organizationId).maybeSingle(), getCompanyActivity(client, organizationId).catch(() => null), creativeProducts(client, organizationId).catch(() => []), listOrganizationLocations(client, organizationId).catch(() => []),
    client.from("whatsapp_instances").select("phone_number,status").eq("organization_id", organizationId).not("phone_number", "is", null).limit(5), isPublicCommerceAvailable(organizationId, client).catch(() => false),
  ]);
  const phone = String((numbers.data ?? []).find(n => n.status === "connected")?.phone_number ?? numbers.data?.[0]?.phone_number ?? "").replace(/\D/g, "");
  return { company: String(org.data?.name ?? ""), niche: activity, profession: searchProfileFor(activity).label, url: store || siteUrl.endsWith(".br/") ? siteUrl : "", storeUrl: store ? siteUrl : null, phone, city: places.find(p => p.city)?.city ?? "",
    products: products.slice(0, 150).map(p => ({ id: p.id, title: p.title, url: p.url, price: p.price })) };
}
/** Merchant Centers this advertiser account is linked to. */
export async function linkedMerchants(ctx: GoogleAdsContext) {
  return [...new Set((await ctx.search("SELECT product_link.product_link_id, product_link.merchant_center.merchant_center_id FROM product_link LIMIT 50")).map(r => String((r.productLink?.merchantCenter as { merchantCenterId?: string })?.merchantCenterId ?? "")).filter(Boolean))];
}
export type OwnGoogleTemplate = { id: string; name: string; plan: CampaignPlan; source: string; updated_at: string };
export async function listOwnTemplates(client: SupabaseClient, organizationId: string): Promise<OwnGoogleTemplate[]> {
  const r = await client.from("google_ads_templates").select("id,name,plan,source,updated_at").eq("organization_id", organizationId).is("archived_at", null).order("updated_at", { ascending: false }).limit(200);
  if (r.error) throw Error("Não foi possível abrir os seus modelos."); return (r.data ?? []).map(t => ({ ...t, plan: normalizePlan(t.plan) }));
}
export async function saveOwnTemplate(client: SupabaseClient, organizationId: string, actorId: string, raw: Record<string, unknown>) {
  const plan = normalizePlan(raw.plan), name = String(raw.name ?? plan.name).trim().slice(0, 120); if (name.length < 2) throw Error("Dê um nome ao modelo.");
  const r = await client.from("google_ads_templates").insert({ organization_id: organizationId, name, plan, source: raw.source === "ai" ? "ai" : "manual", created_by: actorId }).select("id").single(); if (r.error) throw Error("Não foi possível salvar o modelo."); return { ok: true, id: r.data.id };
}
export async function archiveOwnTemplate(client: SupabaseClient, organizationId: string, id: string) {
  const r = uuid.test(id) ? await client.from("google_ads_templates").update({ archived_at: new Date().toISOString() }).eq("id", id).eq("organization_id", organizationId).select("id").maybeSingle() : null; if (!r?.data) throw Error("Modelo não encontrado."); return { ok: true };
}
/** Addresses and names of the images in a plan, to show them again when a draft is opened. */
export async function planImages(client: SupabaseClient, organizationId: string, ids: string[]) {
  const valid = [...new Set(ids)].filter(i => uuid.test(i)).slice(0, 30); if (!valid.length) return [];
  const { libraryMedia } = await import("@/lib/meta/expanded-ads");
  return (await Promise.all(valid.map(id => libraryMedia(client, organizationId, id).then(m => ({ id, fileName: "Imagem", contentType: m.contentType, storageUrl: m.url })).catch(() => null)))).filter(m => m !== null);
}
