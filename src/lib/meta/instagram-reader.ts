import "server-only";
import { createHmac } from "node:crypto";
import { requireMetaCompanyAccess } from "./company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { loadMetaGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";

type InstagramProfile = { id: string; username: string; name?: string; biography?: string; media_count?: number; followers_count?: number; follows_count?: number; profile_picture_url?: string };
type InstagramMedia = { id: string; caption?: string; media_type?: string; permalink?: string; timestamp?: string; like_count?: number; comments_count?: number; media_url?: string; thumbnail_url?: string };
export type InstagramOverview = { profile: InstagramProfile | null; media: InstagramMedia[]; error: string | null; reach28d?: number | null };

export async function getInstagramOverview(userId: string, organizationId: string): Promise<InstagramOverview> {
  const client = createServiceClient();
  // Authorization must happen before loading any tenant credentials.
  const company = await requireMetaCompanyAccess({ userId, companyId: organizationId, client });
  const empty: InstagramOverview = { profile: null, media: [], error: null };
  try {
    const { data, error } = await client.from("integration_credentials")
      .select("env_name,encrypted_value").eq("scope", "organization")
      .eq("organization_id", company.id).eq("integration_id", "meta")
      .in("env_name", ["META_ACCESS_TOKEN", "INSTAGRAM_BUSINESS_ACCOUNT_ID"]);
    if (error) return { ...empty, error: "Não foi possível consultar a conexão Instagram." };
    const credentials = new Map((data ?? []).filter(row => row.encrypted_value)
      .map(row => [row.env_name, decryptCredentialValue(row.encrypted_value)]));
    const token = credentials.get("META_ACCESS_TOKEN");
    const instagramId = credentials.get("INSTAGRAM_BUSINESS_ACCOUNT_ID");
    if (!token || !instagramId || !/^\d+$/.test(instagramId)) return empty;
    const config = await loadMetaGuidedOAuthConfig({ client });
    const proof = createHmac("sha256", config.appSecret).update(token).digest("hex");
    const read = async (path: string, fields: string, extra: Record<string, string> = {}) => {
      const url = new URL(`https://graph.facebook.com/${config.graphVersion}/${instagramId}${path}`);
      if (fields) url.searchParams.set("fields", fields);
      for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value);
      url.searchParams.set("appsecret_proof", proof);
      if (path === "/media") url.searchParams.set("limit", "12");
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000),
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
      // Never return raw provider errors, URLs or credential material to the client.
      if (!response.ok) throw new Error("instagram_read_failed");
      return response.json();
    };
    // Reach needs instagram_manage_insights; without it the overview still loads.
    const readReach = async (): Promise<number | null> => {
      try {
        const until = Math.floor(Date.now() / 1000);
        const body = await read("/insights", "", { metric: "reach", period: "day", metric_type: "total_value", since: String(until - 28 * 86400), until: String(until) });
        const value = Array.isArray(body?.data) ? body.data[0]?.total_value?.value : undefined;
        return typeof value === "number" && Number.isFinite(value) ? value : null;
      } catch { return null; }
    };
    const [profile, media, reach28d] = await Promise.all([
      read("", "id,username,name,biography,media_count,followers_count,follows_count,profile_picture_url"),
      read("/media", "id,caption,media_type,permalink,timestamp,like_count,comments_count,media_url,thumbnail_url"),
      readReach(),
    ]);
    return { profile, media: Array.isArray(media.data) ? media.data : [], error: null, reach28d };
  } catch {
    return { ...empty, error: "A Meta não permitiu ler o Instagram agora. Confira a conexão e a permissão instagram_basic." };
  }
}

export function safeInstagramPermalink(value?: string) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && ["www.instagram.com", "instagram.com"].includes(url.hostname) ? url.href : null;
  } catch { return null; }
}
