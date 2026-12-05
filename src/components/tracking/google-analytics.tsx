"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import Link from "next/link";
import styles from "./google-analytics.module.css";
import { getCookie, grantTrackingConsent, isTrackingDisabled, revokeTrackingConsent, deleteCookie } from "@/lib/tracking/client";
import { analyticsLocation, analyticsReferrer, isPlatformAnalyticsPage } from "@/lib/tracking/google-analytics-policy";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
} & Record<`ga-disable-${string}`, boolean>;

function subscribe(listener: () => void) {
  window.addEventListener("connecty:tracking-consent", listener);
  window.addEventListener("focus", listener);
  return () => { window.removeEventListener("connecty:tracking-consent", listener); window.removeEventListener("focus", listener); };
}
function browserSnapshot() {
  return `${window.location.hostname}|${isTrackingDisabled() ? "denied" : getCookie("connecty_tracking_explicit_consent") === "true" ? "granted" : "unknown"}`;
}
const serverSnapshot = () => "";

export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const pathname = usePathname();
  const snapshot = useSyncExternalStore(subscribe, browserSnapshot, serverSnapshot);
  const [hostname, choice] = snapshot.split("|");
  const [preferences, setPreferences] = useState(false);
  const publicPage = isPlatformAnalyticsPage(pathname, hostname);
  const lastPage = useRef<string | null>(null);
  const initialized = useRef(false);
  const validId = /^G-[A-Z0-9]+$/.test(measurementId);

  useEffect(() => {
    if (!validId) return;
    const win = window as unknown as AnalyticsWindow;
    const allowed = choice === "granted" && isPlatformAnalyticsPage(pathname, window.location.hostname);
    win[`ga-disable-${measurementId}`] = !allowed;
    if (!allowed) { lastPage.current = null; return; }
    win.dataLayer ||= [];
    // The Google tag command queue uses Arguments objects, as in Google's snippet.
    // eslint-disable-next-line prefer-rest-params
    win.gtag ||= function () { win.dataLayer!.push(arguments); };
    if (!initialized.current) {
      win.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      win.gtag("js", new Date());
      win.gtag("config", measurementId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      initialized.current = true;
    }
    const page = analyticsLocation(window.location.href);
    if (lastPage.current === page) return;
    win.gtag("set", { page_location: page, page_referrer: lastPage.current || analyticsReferrer(document.referrer) });
    win.gtag("event", "page_view", { send_to: measurementId, page_location: page, page_title: document.title,
      page_referrer: lastPage.current || analyticsReferrer(document.referrer) });
    lastPage.current = page;
  }, [pathname, choice, measurementId, validId]);

  function choose(granted: boolean) {
    if (granted) grantTrackingConsent();
    else {
      revokeTrackingConsent();
      (window as unknown as AnalyticsWindow)[`ga-disable-${measurementId}`] = true;
      for (const item of document.cookie.split(";")) {
        const name = item.trim().split("=")[0];
        if (name === "_ga" || name.startsWith("_ga_")) deleteCookie(name);
      }
    }
    window.dispatchEvent(new Event("connecty:tracking-consent"));
    setPreferences(false);
  }

  if (!validId || !publicPage || !choice) return null;
  return <>
    {choice === "granted" && <Script id="connectyhub-ga4" src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} strategy="afterInteractive" />}
    {(choice === "unknown" || preferences) ? <section aria-label="Preferências de cookies" className={`${styles.surface} rounded-2xl border border-white/15 bg-[#0c1013]/95 px-3.5 py-3 text-xs text-white shadow-2xl shadow-black/60 backdrop-blur-md`}>
      <p className="leading-5 text-zinc-200"><strong className="text-white">Cookies e estatísticas:</strong> usamos medição de visitas nas páginas públicas. <Link href="/privacidade" className="text-[#00ff88] underline underline-offset-2">Privacidade</Link></p>
      <div className="mt-2.5 flex items-center justify-end gap-2"><button type="button" className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:border-white/35 hover:text-white" onClick={() => choose(false)}>Recusar</button><button type="button" className="rounded-full bg-[#00ff88] px-3.5 py-1.5 text-[11px] font-bold text-black transition hover:opacity-90" onClick={() => choose(true)}>Aceitar</button></div>
    </section> : <button type="button" className={`${styles.surface} rounded-full border border-white/15 bg-[#0c1013]/85 px-3 py-1 text-[11px] text-zinc-300 shadow backdrop-blur-md hover:border-white/30 hover:text-white`} onClick={() => setPreferences(true)}>Cookies</button>}
  </>;
}
