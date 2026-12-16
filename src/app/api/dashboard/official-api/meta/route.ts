import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { assertUserFeatureAccess } from "@/lib/billing/access-control";
import { createClientWebhookEndpoint, GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { evaluateMetaCapabilities, type MetaCapabilityInput } from "@/lib/connectyhub-api/meta-capabilities";
import { adminControlledFamilies, parseAdminFamilies, parseBudgetCap } from "@/lib/connectyhub-api/meta-api-policy";
import { publicWebhookUrl } from "@/lib/ai-api/webhook-transport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * "Recursos Meta" tab of the API panel. The company sees what it can use, its Meta operations,
 * connection links and Meta webhooks; the administration also controls families, the ads ceiling
 * and the global switch. A company only ever reads its own project.
 */
async function handle(request: Request) {
  try {
    const workspace = await getCurrentWorkspace();
    if (!workspace) throw new GatewayHttpError(401, "login_required", "Entre na sua conta.");
    const url = new URL(request.url);
    const admin = url.searchParams.get("admin") === "1";
    if(!workspace.profile.isPlatformAdmin || !admin) throw new GatewayHttpError(403, "admin_required", "Acesso administrativo obrigatório.");
    if(request.method!=='GET' && !isSameOriginRequest(request)) return Response.json({error:'Origem inválida.'},{status:403});
  const db = createServiceClient();
    const clientId = url.searchParams.get("client_id") ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(clientId)) throw new GatewayHttpError(400, "project_required", "Escolha o projeto.");
    const project = await db.from("connectyhub_api_clients").select("id,organization_id,status").eq("id", clientId).maybeSingle();
    if (project.error || !project.data) throw new GatewayHttpError(404, "project_not_found", "Projeto não encontrado.");
    if (!admin) {
      const org = workspace.organization;
      if (!org || org.id !== project.data.organization_id) throw new GatewayHttpError(404, "project_not_found", "Projeto não encontrado.");
      if (!["owner", "admin"].includes(org.role)) throw new GatewayHttpError(403, "owner_required", "Apenas proprietário ou administrador da empresa.");
      await assertUserFeatureAccess({ userId: workspace.user.id, organizationId: org.id, featureCode: "connectyhub_api", client: db });
    }
    const organizationId = project.data.organization_id;

    if (request.method === "GET") {
      const [integration, grants, official, settings, global, operations, sessions, webhooks, deliveries] = await Promise.all([
        db.from("organization_integrations").select("status,scopes,metadata").eq("organization_id", organizationId).eq("provider_id", "meta-ads").maybeSingle(),
        db.from("connectyhub_official_api_grants").select("phone_number_id", { count: "exact", head: true }).eq("client_id", clientId),
        db.from("connectyhub_official_api_projects").select("enabled").eq("client_id", clientId).maybeSingle(),
        db.from("connectyhub_meta_api_settings").select("disabled_families,ads_daily_budget_cap_brl,note,updated_at").eq("client_id", clientId).maybeSingle(),
        db.from("connectyhub_meta_api_global").select("enabled,updated_at").eq("id", true).maybeSingle(),
        db.from("connectyhub_meta_api_operations").select("id,family,operation,asset_id,status,is_write,created_at").eq("client_id", clientId).order("created_at", { ascending: false }).limit(100),
        db.from("connectyhub_meta_onboarding_sessions").select("id,kind,status,opened_at,completed_at,expires_at,created_at").eq("client_id", clientId).order("created_at", { ascending: false }).limit(20),
        db.from("connectyhub_webhook_endpoints").select("id,url,status,events").eq("client_id", clientId).contains("events", ["meta.*"]),
        db.from("connectyhub_webhook_deliveries").select("id,event_type,status,attempt_count,created_at").eq("client_id", clientId).like("event_type", "meta.%").order("created_at", { ascending: false }).limit(50),
      ]);
      const failed = [integration, grants, official, settings, global, operations, sessions, webhooks, deliveries].find((result) => result.error)?.error;
      if (failed) {
        console.error("meta_api_panel_failed", { admin, message: failed.message });
        throw new GatewayHttpError(503, "meta_api_unavailable", "Não foi possível carregar os recursos Meta agora.");
      }
      const metadata = (integration.data?.metadata ?? {}) as Record<string, unknown>;
      const pick = (key: string) => {
        const value = Object.hasOwn(metadata, `selected_${key}`) ? metadata[`selected_${key}`] : metadata[key];
        return typeof value === "string" && value ? value : null;
      };
      const input: MetaCapabilityInput = {
        oauth: integration.data ? { connected: integration.data.status === "connected", grantedPermissions: integration.data.scopes ?? [], facebookPageId: pick("facebook_page_id"), instagramBusinessId: pick("instagram_business_id"), adAccountId: pick("ad_account_id") } : null,
        whatsappGrantCount: grants.count ?? 0,
        officialProjectEnabled: official.data?.enabled === true,
        metaApiEnabled: global.data?.enabled !== false,
        disabledFamilies: settings.data?.disabled_families ?? [],
      };
      const usage = (operations.data ?? []).reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.family]: (acc[row.family] ?? 0) + 1 }), {});
      return Response.json({
        admin,
        capabilities: evaluateMetaCapabilities(input),
        controls: { families: adminControlledFamilies, disabled_families: input.disabledFamilies, ads_daily_budget_cap_brl: settings.data?.ads_daily_budget_cap_brl ?? null, note: settings.data?.note ?? null, global_enabled: input.metaApiEnabled },
        operations: operations.data, usage, sessions: sessions.data, webhooks: webhooks.data, deliveries: deliveries.data,
      }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const expected = new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "https://www.connectyhub.com.br").origin;
    if (request.headers.get("origin") !== expected && !(process.env.NODE_ENV === "development" && request.headers.get("origin") === url.origin)) throw new GatewayHttpError(403, "invalid_origin", "Origem inválida.");
    const raw = await request.text();
    if (raw.length > 4096) throw new GatewayHttpError(413, "payload_too_large", "Solicitação muito grande.");
    const body = JSON.parse(raw) as Record<string, unknown>;
    let audit: Record<string, unknown> = {};
    if (body.action === "create_webhook") {
      publicWebhookUrl(body.url);
      const created = await createClientWebhookEndpoint({ organizationId, clientId, url: String(body.url), events: ["meta.*"], actorId: workspace.user.id, client: db });
      await db.from("maintenance_audit_logs").insert({ actor_id: workspace.user.id, event_type: "meta_api.create_webhook", target_table: "connectyhub_api_clients", target_id: clientId, metadata: {} });
      return Response.json({ ok: true, secret: created.secret });
    }
    if (body.action === "cancel_session") {
      const id = String(body.session_id ?? "");
      const saved = await db.from("connectyhub_meta_onboarding_sessions").update({ status: "cancelled" }).eq("client_id", clientId).eq("id", id).in("status", ["pending", "opened"]);
      if (saved.error) throw new Error("Link não cancelado.");
      audit = { session_id: id };
    } else if (body.action === "configure") {
      if (!admin) throw new GatewayHttpError(403, "admin_required", "Áreas e tetos são controlados pela administração.");
      let families: string[], cap: number | null;
      try { families = parseAdminFamilies(body.disabled_families); cap = parseBudgetCap(body.ads_daily_budget_cap_brl); } catch (error) { throw new GatewayHttpError(400, "invalid_request", (error as Error).message); }
      const note = typeof body.note === "string" ? body.note.slice(0, 500) : null;
      const saved = await db.from("connectyhub_meta_api_settings").upsert({ client_id: clientId, disabled_families: families, ads_daily_budget_cap_brl: cap, note, updated_by: workspace.user.id, updated_at: new Date().toISOString() });
      if (saved.error) throw new Error("Configuração não salva.");
      audit = { disabled_families: families, ads_daily_budget_cap_brl: cap };
    } else if (body.action === "global") {
      if (!admin) throw new GatewayHttpError(403, "admin_required", "Acesso administrativo obrigatório.");
      if (typeof body.enabled !== "boolean") throw new GatewayHttpError(400, "invalid_request", "Informe enabled.");
      const saved = await db.from("connectyhub_meta_api_global").update({ enabled: body.enabled, updated_by: workspace.user.id, updated_at: new Date().toISOString() }).eq("id", true);
      if (saved.error) throw new Error("Chave geral não salva.");
      audit = { enabled: body.enabled };
    } else throw new GatewayHttpError(400, "invalid_action", "Ação inválida.");
    const logged = await db.from("maintenance_audit_logs").insert({ actor_id: workspace.user.id, event_type: `meta_api.${body.action}`, target_table: "connectyhub_api_clients", target_id: clientId, metadata: audit });
    return Response.json(logged.error ? { ok: true, warning: "Alteração salva; registro de auditoria pendente." } : { ok: true });
  } catch (error) {
    const known = error instanceof GatewayHttpError;
    return Response.json({ error: known ? error.message : error instanceof Error && error.message.length < 200 ? error.message : "Não foi possível concluir." }, { status: known ? error.status : 400 });
  }
}

export { handle as GET, handle as POST };
