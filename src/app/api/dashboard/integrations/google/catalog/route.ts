import { NextResponse } from "next/server";
import { googleHubAccess } from "@/lib/google/hub-access";
import { mapSalesCatalogItem } from "@/lib/client-os/sales-catalog";
import { isSalesCatalogDisplayableProduct } from "@/lib/sales-catalog/shared";
import { merchantProductReadiness } from "@/lib/google/merchant-readiness";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request);
    const result = await ctx.client.from("intelligence_memory").select("id,organization_id,title,content,metadata,created_at,updated_at", { count: "exact" }).eq("scope", "organization").eq("organization_id", ctx.organizationId).eq("memory_type", "sales_catalog_item").filter("metadata->>status", "eq", "active").order("id").limit(200);
    if (result.error) throw new Error("Não foi possível verificar o catálogo desta empresa.");
    const products = (result.data ?? []).map(mapSalesCatalogItem).filter(isSalesCatalogDisplayableProduct).map(merchantProductReadiness);
    return NextResponse.json({ products, limited: (result.count || 0) > 200, detail: "Pré-verificação do catálogo. Publicação depende da conta Merchant Center, verificação do site, frete, devoluções e aprovação dos produtos pelo Google. Nenhum produto foi enviado." }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Consulta indisponível." }, { status: error instanceof OrganizationAnalyticsError ? error.status : statusForDashboardCompanyScopeError(error, 422), headers: { "Cache-Control": "private, no-store" } }); }
}
