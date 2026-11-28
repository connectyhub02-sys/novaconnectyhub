import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { getServiceConnection } from "./services-store";
import { adsensePlatformSettings, adsenseVerificationMetadata, ADSENSE_PREPARATION_CONSENT } from "./adsense-platform-policy";
export async function storefrontAdsenseMetadata(org: string): Promise<Record<string, string>> {
  const settings = adsensePlatformSettings();
  if (!settings.ready) return {};
  try {
    const client = createServiceClient();
    const company = await client.from("organizations").select("id,slug,plan_code,status").eq("id", org).single();
    if (company.error || !company.data || company.data.status !== "active") return {};
    const row = await getServiceConnection(client, org, "adsense");
    if (!row || row.config.afpConsent !== ADSENSE_PREPARATION_CONSENT || !row.account_path || row.config.afpPublisher !== row.account_path.replace("accounts/pub-", "ca-pub-")) return {};
    const siteUrl = `https://www.connectyhub.com.br/loja/${encodeURIComponent(company.data.slug || org)}`;
    if (row.config.afpSiteUrl !== siteUrl) return {};
    return adsenseVerificationMetadata({ ...settings, publisher: row.config.afpPublisher, prepared: row.config.afpPrepared === true, disabled: Boolean(row.config.disabled), platform: company.data.slug === "connectyhub-platform-whatsapp" || company.data.plan_code === "internal", siteUrl });
  } catch { return {}; } // Optional verification must not take a storefront offline.
}
