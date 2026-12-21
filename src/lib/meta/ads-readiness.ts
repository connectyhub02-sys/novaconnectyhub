import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, type AdsLeadsContext } from "./ads-leads-context";
import { checkAdsPayment } from "./ads-payment";

export type ReadinessCheck = { item: string; ok: boolean | null; detail: string };

const needed = ["ads_management", "ads_read", "pages_show_list", "pages_read_engagement", "business_management"];
const list = (v: unknown) => Array.isArray(metaRecord(v).data) ? metaRecord(v).data as unknown[] : [];

/**
 * What is missing to run paid traffic on Meta for one company. Read only: it never creates,
 * edits or spends. Payment details and tokens are never returned.
 */
export async function metaAdsReadiness(client: SupabaseClient, organizationId: string) {
  const checks: ReadinessCheck[] = [];
  let ctx: AdsLeadsContext;
  try { ctx = await loadAdsLeadsContext(client, organizationId); }
  catch (error) {
    return { ready: false, checks: [{ item: "Conexão Meta", ok: false, detail: error instanceof Error ? error.message : "Conecte a Meta em Conexões." }], missing: ["Conexão Meta"] };
  }
  checks.push({ item: "Conexão Meta", ok: true, detail: "Conectada." });
  const absent = needed.filter(s => !ctx.scopes.includes(s));
  checks.push({ item: "Permissões", ok: !absent.length, detail: absent.length ? "Reconectar a Meta autorizando: " + absent.join(", ") + "." : "Permissões de anúncios e páginas concedidas." });
  checks.push({ item: "Token de anúncios", ok: !!ctx.token, detail: ctx.token ? "Disponível." : "Reconectar a Meta para gerar o token de anúncios." });

  let account: Record<string, unknown> | null = null;
  if (!ctx.adAccountId) checks.push({ item: "Conta de anúncios", ok: false, detail: "Selecionar a conta de anúncios em Conexões." });
  else if (ctx.token) {
    try {
      const info = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,name,currency,timezone_name,account_status,disable_reason,amount_spent,spend_cap" }, false);
      account = { id: info.id, name: info.name, currency: info.currency, timezone: info.timezone_name,
        amountSpent: info.amount_spent, spendCap: info.spend_cap || null };
      const active = Number(info.account_status) === 1;
      checks.push({ item: "Conta de anúncios", ok: active, detail: active ? `${String(info.name ?? ctx.adAccountId)} ativa.` : `Conta com status ${String(info.account_status)} na Meta${Number(info.disable_reason) ? ` (motivo ${String(info.disable_reason)})` : ""}. Resolver em Qualidade da conta.` });
    } catch (error) { checks.push({ item: "Conta de anúncios", ok: null, detail: error instanceof Error ? error.message : "Leitura recusada." }); }
    const payment = await checkAdsPayment(ctx);
    checks.push({ item: "Forma de pagamento", ok: payment.state === "on_file" ? true : payment.state === "restricted" || payment.state === "missing" ? false : payment.state === "prepaid" ? null : null, detail: payment.message });
    try {
      const pixels = list(await adsLeadsGraph(ctx, ctx.adAccountId + "/adspixels", { fields: "id,name,last_fired_time", limit: "10" }, false)).map(metaRecord);
      const fired = pixels.find(p => typeof p.last_fired_time === "string");
      checks.push({ item: "Pixel", ok: pixels.length ? !!fired : false, detail: !pixels.length ? "Nenhum pixel na conta. Criar no Gerenciador de Eventos e instalar no site." : fired ? `Pixel recebendo eventos (último em ${String(fired.last_fired_time).slice(0, 10)}).` : "Pixel criado, mas sem eventos recebidos. Conferir a instalação no site." });
    } catch { checks.push({ item: "Pixel", ok: null, detail: "Não foi possível ler os pixels." }); }
    try {
      const campaigns = list(await adsLeadsGraph(ctx, ctx.adAccountId + "/campaigns", { fields: "id,name,effective_status,objective", limit: "50" }, false)).map(metaRecord);
      const live = campaigns.filter(c => c.effective_status === "ACTIVE");
      checks.push({ item: "Campanhas", ok: null, detail: `${campaigns.length} campanha(s), ${live.length} ativa(s).` });
    } catch { checks.push({ item: "Campanhas", ok: null, detail: "Não foi possível ler as campanhas." }); }
  }
  checks.push({ item: "Página do Facebook", ok: !!ctx.pageId && !!ctx.pageToken, detail: !ctx.pageId ? "Selecionar a página em Conexões." : ctx.pageToken ? "Página vinculada." : "Reconectar a Meta para gerar o acesso da página." });
  const whatsapp = await client.from("meta_whatsapp_connections").select("status").eq("organization_id", organizationId)
    .eq("status", "connected").limit(1);
  checks.push({ item: "Destino WhatsApp", ok: whatsapp.error ? null : !!whatsapp.data?.length, detail: whatsapp.error ? "Não foi possível conferir." : whatsapp.data?.length ? "WhatsApp oficial conectado para anúncios de conversa." : "Sem WhatsApp oficial conectado. Necessário só para anúncios de conversa no WhatsApp." });
  const missing = checks.filter(c => c.ok === false && c.item !== "Destino WhatsApp").map(c => c.item);
  return { ready: !missing.length, account, checks, missing };
}
