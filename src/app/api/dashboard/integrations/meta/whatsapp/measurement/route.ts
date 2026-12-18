import { reviewCatalogAction } from "@/lib/auth/meta-review-access";
import { NextResponse, type NextRequest } from "next/server";
import { officialAccess, OfficialAccessError } from "@/lib/meta/whatsapp-auth";
import { catalogPermission, deleteCatalogItems, linkWhatsAppCatalog, listCatalogProducts, listLinkedCatalogs, listWhatsAppCatalogs, MetaCatalogError, upsertCatalogItems } from "@/lib/meta/catalog";
import { parseCatalogItems, parseRetailerIds } from "@/lib/meta/catalog-policy";
import { queueWhatsAppConversion, setWhatsAppConversions, whatsappEventsPermission, WhatsAppConversionError } from "@/lib/meta/whatsapp-conversions";
import { parseWhatsAppConversion } from "@/lib/meta/whatsapp-conversion-policy";
import { MetaCloudError } from "@/lib/meta/whatsapp-cloud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
function fail(error: unknown) {
  const known = error instanceof OfficialAccessError || error instanceof WhatsAppConversionError || error instanceof MetaCatalogError || error instanceof MetaCloudError;
  const status = error instanceof OfficialAccessError || error instanceof WhatsAppConversionError || error instanceof MetaCatalogError ? error.status : 422;
  return json({ error: known || error instanceof SyntaxError ? (error as Error).message : error instanceof Error && error.message.length < 200 ? error.message : "Não foi possível concluir." }, status);
}

/** Measurement and catalog state of the company: numbers, datasets, catalogs and recent activity. */
export async function GET(request: NextRequest) {
  try {
    const auth = await officialAccess(request);
    const params = request.nextUrl.searchParams;
    if (params.get("view") === "waba_catalogs") return json({ catalogs: await listWhatsAppCatalogs(auth.client, auth.organizationId) });
    const catalogId = params.get("catalog");
    if (catalogId) return json(await listCatalogProducts(auth.client, { organizationId: auth.organizationId, catalogId, after: params.get("after") }));
    if (auth.catalogReview) {
      const result = await auth.client.from("meta_whatsapp_connections").select("phone_number_id,waba_id,display_phone,verified_name,permissions")
        .eq("organization_id", auth.organizationId).eq("waba_id", process.env.META_REVIEW_TEST_WABA!).eq("status", "connected");
      if (result.error) throw new Error("Não foi possível consultar o número de teste.");
      const catalogs = await listLinkedCatalogs(auth.client, auth.organizationId);
      return json({ catalogReview: true, numbers: (result.data ?? []).map(row=>({
        phone_number_id:row.phone_number_id, waba_id:row.waba_id, display_phone:row.display_phone, verified_name:row.verified_name,
        events_permission:false, catalog_permission:(row.permissions??[]).includes(catalogPermission), measurement:null
      })), events:[], batches:[], catalogs:catalogs.filter(c=>c.id===process.env.META_REVIEW_TEST_CATALOG) });
    }
    const [connections, datasets, events, catalogs, batches] = await Promise.all([
      auth.client.from("meta_whatsapp_connections").select("phone_number_id,waba_id,display_phone,verified_name,permissions").eq("organization_id", auth.organizationId).eq("status", "connected"),
      auth.client.from("meta_whatsapp_datasets").select("waba_id,dataset_id,enabled,updated_at").eq("organization_id", auth.organizationId),
      auth.client.from("meta_whatsapp_conversion_events").select("id,event_name,event_id,status,source,error_message,receipt,created_at,sent_at").eq("organization_id", auth.organizationId).order("created_at", { ascending: false }).limit(20),
      listLinkedCatalogs(auth.client, auth.organizationId),
      auth.client.from("meta_catalog_batches").select("id,catalog_id,item_count,status,created_at,checked_at").eq("organization_id", auth.organizationId).order("created_at", { ascending: false }).limit(10),
    ]);
    const failed = [connections, datasets, events, batches].find((result) => result.error);
    if (failed?.error) throw new Error("Não foi possível carregar a medição e o catálogo.");
    return json({
      numbers: (connections.data ?? []).map((row) => ({
        phone_number_id: row.phone_number_id,
        waba_id: row.waba_id,
        display_phone: row.display_phone,
        verified_name: row.verified_name,
        events_permission: (row.permissions ?? []).includes(whatsappEventsPermission),
        catalog_permission: (row.permissions ?? []).includes(catalogPermission),
        measurement: datasets.data?.find((dataset) => dataset.waba_id === row.waba_id) ?? null,
      })),
      events: events.data ?? [],
      catalogs,
      batches: batches.data ?? [],
    });
  } catch (error) { return fail(error); }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await officialAccess(request);
    const raw = await request.text();
    if (raw.length > 64_000) throw new Error("Solicitação muito grande.");
    const body = JSON.parse(raw) as Record<string, unknown>;
    const phoneNumberId = typeof body.phone_number_id === "string" ? body.phone_number_id : "";
    const catalogId = typeof body.catalog_id === "string" ? body.catalog_id : "";
    if (auth.catalogReview && !reviewCatalogAction(body.action, body.items)) {
      return json({error:"A avaliação permite vincular o catálogo de teste e salvar um produto com código CH-DEMO- por vez."},403);
    }
    switch (body.action) {
      case "set_measurement":
        if (typeof body.enabled !== "boolean") throw new Error("Informe se a medição fica ligada.");
        return json(await setWhatsAppConversions(auth.client, { organizationId: auth.organizationId, phoneNumberId, enabled: body.enabled, actorId: auth.actorId }));
      case "record_conversion": {
        // Panel events get an id from the operator's action so a double click does not count twice.
        const conversion = parseWhatsAppConversion(body);
        if (typeof body.phone !== "string") throw new Error("Informe o telefone do contato.");
        return json(await queueWhatsAppConversion(auth.client, { ...conversion, organizationId: auth.organizationId, phoneNumberId, phone: body.phone, source: "panel" }));
      }
      case "link_catalog":
        return json({ catalog: await linkWhatsAppCatalog(auth.client, { organizationId: auth.organizationId, catalogId, actorId: auth.actorId }) });
      case "upsert_products":
        return json(await upsertCatalogItems(auth.client, { organizationId: auth.organizationId, catalogId, items: parseCatalogItems(body.items) }));
      case "delete_products":
        return json(await deleteCatalogItems(auth.client, { organizationId: auth.organizationId, catalogId, retailerIds: parseRetailerIds(body.ids) }));
      default:
        throw new Error("Ação inválida.");
    }
  } catch (error) { return fail(error); }
}
