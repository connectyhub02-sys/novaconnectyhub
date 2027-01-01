import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";

const base = "https://business-api.tiktok.com/open_api/v1.3";
export class TikTokAdsError extends Error {
  /** `definitive`: TikTok answered and refused, so nothing changed there. */
  constructor(message: string, public code: number, public definitive: boolean) { super(message); }
}
type Body = Record<string, unknown>;
const limits = [40016, 40100, 40132, 40133], lostAccess = [40102, 40104, 40105, 40106, 40113, 40119];
const clean = (t: string) => t.replace(/[a-f0-9]{32,}/gi, "…").replace(/\s+/g, " ").trim().slice(0, 300);
export function tiktokMessage(code: number, message: string) {
  if (limits.includes(code)) return "O TikTok pediu uma pausa nas consultas. Tente de novo em um minuto.";
  if (lostAccess.includes(code)) return "A autorização do TikTok Ads venceu ou foi retirada. Conecte a conta de novo.";
  if (code === 40001) return "Sua conta do TikTok não tem permissão para isto nesta conta de anúncios.";
  if (code === 40118) return "O TikTok ainda não liberou este recurso para a sua conta de anúncios.";
  if (code === 40007) return "Este item não existe mais no TikTok.";
  return `O TikTok recusou: ${clean(message) || `erro ${code}`}`;
}
export async function callTikTok(method: "GET" | "POST", path: string, token: string | null, params: Body = {}): Promise<Body> {
  const url = new URL(`${base}/${path}/`);
  if (method === "GET") for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  let r: Response;
  try {
    r = await fetch(url, { method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(path.startsWith("file/") ? 120000 : 45000), headers: { ...(token ? { "Access-Token": token } : {}), ...(method === "POST" ? { "Content-Type": "application/json" } : {}) }, ...(method === "POST" ? { body: JSON.stringify(params) } : {}) });
  } catch { throw new TikTokAdsError("O TikTok não respondeu a tempo.", 0, false); }
  const answer = await r.json().catch(() => null) as { code?: number; message?: string; data?: Body } | null;
  if (!answer || typeof answer.code !== "number") throw new TikTokAdsError("O TikTok respondeu de um jeito inesperado.", r.status, r.status >= 400 && r.status < 500);
  // 5xxxx are failures inside TikTok: the change may have happened.
  if (answer.code !== 0) throw new TikTokAdsError(answer.code >= 50000 ? "O TikTok teve uma falha interna. Tente de novo em instantes." : tiktokMessage(answer.code, answer.message ?? ""), answer.code, answer.code < 50000);
  return answer.data ?? {};
}
export type TikTokAdsContext = {
  client: SupabaseClient; organizationId: string; advertiserId: string; advertiserName: string; token: string;
  get: (path: string, params?: Body) => Promise<Body>; post: (path: string, body?: Body) => Promise<Body>;
  /** Every page of a list, up to a safe number of pages. */
  list: (path: string, params?: Body, key?: string, pages?: number) => Promise<Body[]>;
};
export const rows = (v: unknown): Body[] => Array.isArray(v) ? v.filter((x): x is Body => Boolean(x) && typeof x === "object") : [];
const reads = new Map<string, { at: number; data: Promise<Body> }>();
/** Changing tabs within two minutes does not ask TikTok the same thing again. */
export function cachedReads(ctx: TikTokAdsContext, fresh = false): TikTokAdsContext {
  return withList({ ...ctx, get(path, params = {}) {
    const key = `${ctx.organizationId}|${ctx.advertiserId}|${path}|${JSON.stringify(params)}`, known = reads.get(key); if (!fresh && known && Date.now() - known.at < 120000) return known.data;
    if (reads.size > 500) for (const [k, v] of reads) if (reads.size > 400 || Date.now() - v.at > 120000) reads.delete(k);
    const data = ctx.get(path, params); reads.set(key, { at: Date.now(), data }); data.catch(() => { if (reads.get(key)?.data === data) reads.delete(key); }); return data;
  } });
}
export const forgetReads = (organizationId: string) => { for (const k of reads.keys()) if (k.startsWith(`${organizationId}|`)) reads.delete(k); };
function withList(ctx: Omit<TikTokAdsContext, "list">): TikTokAdsContext {
  return { ...ctx, async list(path, params = {}, key = "list", pages = 5) {
    const out: Body[] = [];
    for (let page = 1; page <= pages; page++) { const d = await ctx.get(path, { ...params, page }); out.push(...rows(d[key])); if (page >= Number((d.page_info as Body | undefined)?.total_page ?? 1)) break; }
    return out;
  } };
}
export function tiktokContext(client: SupabaseClient, organizationId: string, advertiserId: string, advertiserName: string, token: string): TikTokAdsContext {
  const own = (p: Body = {}) => ({ advertiser_id: advertiserId, ...p });
  return withList({ client, organizationId, advertiserId, advertiserName, token,
    async get(path, params) { try { return await callTikTok("GET", path, token, own(params)); } catch (e) { if (!(e instanceof TikTokAdsError) || !limits.includes(e.code)) throw e; await new Promise(ok => setTimeout(ok, 1500)); return callTikTok("GET", path, token, own(params)); } },
    post: (path, body) => callTikTok("POST", path, token, own(body)) });
}
export async function loadTikTokAds(client: SupabaseClient, organizationId: string): Promise<TikTokAdsContext> {
  const r = await client.from("tiktok_ads_connections").select("status,encrypted_token,advertiser_id,advertiser_name").eq("organization_id", organizationId).maybeSingle();
  if (r.error) throw Error("Não foi possível ler a conexão do TikTok Ads.");
  if (r.data?.status !== "connected" || !r.data.encrypted_token) throw new TikTokAdsError("Conecte o TikTok Ads desta empresa.", 0, true);
  if (!r.data.advertiser_id) throw new TikTokAdsError("Escolha a conta de anúncios do TikTok desta empresa.", 0, true);
  return tiktokContext(client, organizationId, r.data.advertiser_id, r.data.advertiser_name ?? r.data.advertiser_id, decryptCredentialValue(r.data.encrypted_token));
}
export async function auditTikTokAds(ctx: Pick<TikTokAdsContext, "client" | "organizationId" | "advertiserId">, actorId: string | null, event: string, metadata: Body) {
  await ctx.client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: `tiktok_ads_${event}`, target_table: "tiktok_ads", metadata: { organization_id: ctx.organizationId, advertiser_id: ctx.advertiserId, ...metadata } });
}
