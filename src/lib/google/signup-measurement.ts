import "server-only";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { savedConversion } from "./growth-policy";

export function recentSignupReceipt(userId: string, completedAt: string | null, admin: boolean, secret: string | undefined, now = Date.now()) {
  const time = Date.parse(completedAt || "");
  if (admin || !secret || !Number.isFinite(time) || time > now || now - time > 30 * 60_000) return null;
  return createHmac("sha256", secret).update(`google-signup-v1:${userId}:${completedAt}`).digest("hex");
}

/** Only the platform's own signup is measured here. No customer storefront or customer Google grant. */
export async function signupMeasurement(client: SupabaseClient, userId: string) {
  const profile = await client.from("profiles").select("signup_completed_at,is_platform_admin").eq("id", userId).maybeSingle();
  if (profile.error || !profile.data) return null;
  const eventId = recentSignupReceipt(userId, profile.data.signup_completed_at, profile.data.is_platform_admin, process.env.TRACKING_PUBLIC_TOKEN_SECRET);
  if (!eventId) return null;
  const org = await client.from("organizations").select("id").eq("slug", "connectyhub-platform-whatsapp").eq("plan_code", "internal").eq("status", "active").maybeSingle();
  if (org.error || !org.data) return null;
  const row = await client.from("organization_integrations").select("metadata,status").eq("organization_id", org.data.id).eq("provider_id", "google-growth").maybeSingle();
  const metadata = row.data?.metadata || {};
  const prepared = savedConversion(metadata.prepared_ads_conversion, String(metadata.selected_customer_id || ""));
  if (row.error || row.data?.status !== "connected" || metadata.platform_signup_measurement !== true || !prepared || prepared.event !== "sign_up" || prepared.category !== "SIGNUP" || prepared.status !== "ENABLED" || prepared.primary) return null;
  return { eventId, adsConversionId: prepared.adsConversionId, sendTo: `${prepared.adsConversionId}/${prepared.label}` };
}

/** The tag receives a fixed public page_location in a separate document, without account fields. */
export function signupMeasurementFrame(config: { eventId: string; adsConversionId: string; sendTo: string }, nonce: string) {
  const data = JSON.stringify(config).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Medição opcional do cadastro</title><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"></head><body><script nonce="${nonce}">
  const config=${data};let sent=false;
  addEventListener('message',function(e){
    if(sent||e.source!==parent||parent===window||e.origin!==location.origin||e.data?.type!=='connectyhub:signup-consent'||e.data?.granted!==true)return;
    sent=true;window.dataLayer=[];window.gtag=function(){dataLayer.push(arguments)};
    gtag('consent','default',{ad_storage:'granted',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    gtag('config',config.adsConversionId,{send_page_view:false,page_location:'https://www.connectyhub.com.br/cadastro',page_referrer:'',allow_ad_personalization_signals:false});
    gtag('event','conversion',{send_to:config.sendTo,transaction_id:config.eventId,page_location:'https://www.connectyhub.com.br/cadastro',page_referrer:''});
    const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(config.adsConversionId);document.head.appendChild(script);
  });
  </script></body></html>`;
}
