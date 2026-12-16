import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapSalesCatalogItem } from "@/lib/client-os/sales-catalog";
import { DEFAULT_COMPLIANCE_SEED_RULE, judgeProductsForCompliance, productComplianceVerdict } from "@/lib/compliance/product-compliance";
import { isPublicCommerceAvailable } from "@/lib/sales-catalog/public-commerce-access";
import { buildLeadAwareSalesCatalogStoreProductUrl } from "@/lib/sales-catalog/public-urls";
import { isSalesCatalogDisplayableProduct } from "@/lib/sales-catalog/shared";

type Context = { org:string; conversationId:string; agentId:string; meta:Record<string,unknown> };
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

// The queue can outlive the catalog or lead association. Recheck at dispatch.
export async function privateProductLinks(client:SupabaseClient, {org,conversationId,agentId,meta}:Context) {
  const {social_product_ids:ids,channel,leadId}=meta;
  if (!Array.isArray(ids) || !ids.length || ids.length>3 || new Set(ids).size!==ids.length ||
    !ids.every(id=>typeof id==="string" && uuid.test(id)) || typeof leadId!=="string" || !leadId ||
    (channel!=="instagram_direct" && channel!=="facebook_messenger") || meta.comment_automation ||
    meta.social_follow_up || meta.requiresHumanApproval || meta.handoff_requested) return [];

  const [thread,store,catalog,available]=await Promise.all([
    client.from("conversations").select("lead_id").eq("organization_id",org).eq("id",conversationId).maybeSingle(),
    client.from("organizations").select("slug").eq("id",org).maybeSingle(),
    client.from("intelligence_memory").select("id,organization_id,title,content,metadata,created_at,updated_at")
      .eq("organization_id",org).eq("scope","organization").eq("memory_type","sales_catalog_item").in("id",ids),
    isPublicCommerceAvailable(org,client),
  ]);
  const storeSlug=store.data?.slug;
  if (!available || store.error || !storeSlug || thread.error || thread.data?.lead_id!==leadId ||
    catalog.error || catalog.data.length!==ids.length) return [];

  const items=catalog.data.filter(row=>row.metadata?.status==="active" && row.metadata.stock_status!=="out_of_stock")
    .map(row=>mapSalesCatalogItem(row));
  const restricted=await judgeProductsForCompliance(client,items);
  return ids.flatMap(id=>{
    const item=items.find(p=>p.id===id);
    if (!item || item.companyId!==org || !isSalesCatalogDisplayableProduct(item) ||
      (item.assignedAgentIds.length && !item.assignedAgentIds.includes(agentId)) ||
      restricted.has(id) || productComplianceVerdict([DEFAULT_COMPLIANCE_SEED_RULE],item) ||
      !item.title.trim() || /https?:\/\//i.test(item.title)) return [];
    const stock=item.inventory;
    if (!stock.allowBackorder && (stock.status==="out_of_stock" || (stock.quantity!=null && stock.quantity<1)))return [];
    if (item.skus.length && !item.skus.some(s=>s.status==="active" && s.stockStatus!=="out_of_stock" &&
      (s.stockQuantity==null || s.stockQuantity>0)))return [];
    const url=new URL(buildLeadAwareSalesCatalogStoreProductUrl({
      storeSlug, productId:id, organizationId:org, leadId, conversationId, agentId,
    }));
    if (url.protocol!=="https:")return [];
    url.searchParams.set("utm_source",channel==="instagram_direct"?"instagram":"facebook");
    url.searchParams.set("utm_medium",channel==="instagram_direct"?"direct":"messenger");
    return [{id,name:item.title.replace(/\s+/g," ").trim().slice(0,150),url:url.toString()}];
  });
}
