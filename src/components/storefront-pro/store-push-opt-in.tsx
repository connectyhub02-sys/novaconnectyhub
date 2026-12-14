"use client";

import { useEffect, useState } from "react";
import { BellRing, Loader2, X } from "lucide-react";
import { getSessionId, getVisitorId, isTrackingDisabled } from "@/lib/tracking/client";

const askAfterMs = 18_000;
const snoozeDays = 14;

/**
 * The store's own invitation to receive its notices (orders, promotions, news). It appears once in
 * a while, never over the checkout, and the consent belongs to this store only.
 */
export function StorePushOptIn({ storeSlug, storeName, logoUrl }: { storeSlug: string; storeName: string; logoUrl?: string | null }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const storageKey = `connecty-store-push:${storeSlug}`;

  useEffect(() => {
    if (!pushSupported() || isTrackingDisabled()) return;
    if (Notification.permission === "denied") return;
    const saved = readState(storageKey);
    if (saved?.accepted) return;
    if (saved?.snoozedUntil && saved.snoozedUntil > Date.now()) return;
    const timer = window.setTimeout(() => {
      if (!window.location.pathname.includes("/checkout")) setVisible(true);
    }, askAfterMs);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  async function accept() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        writeState(storageKey, { snoozedUntil: Date.now() + snoozeDays * 86400000 });
        setMessage(permission === "denied" ? "Tudo bem, os avisos ficaram bloqueados no navegador." : "Sem problema, fica para outra hora.");
        window.setTimeout(() => setVisible(false), 2500);
        return;
      }
      const key = await loadVapidPublicKey();
      if (!key) throw new Error("missing_key");
      const registration = await navigator.serviceWorker.register("/connecty-push-sw.js", { scope: "/" });
      await registration.update().catch(() => undefined);
      const ready = await navigator.serviceWorker.ready;
      const subscription = (await ready.pushManager.getSubscription())
        ?? await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(key) as BufferSource });
      const response = await fetch("/api/store-push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store_slug: storeSlug, visitor_cookie_id: getVisitorId(), session_cookie_id: getSessionId(), subscription: subscription.toJSON() }),
      });
      if (!response.ok) throw new Error("save_failed");
      writeState(storageKey, { accepted: true });
      setMessage(`Pronto! Você vai receber os avisos da ${storeName}.`);
      window.setTimeout(() => setVisible(false), 2500);
    } catch {
      setMessage("Não deu para ativar agora. Tente de novo mais tarde.");
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    writeState(storageKey, { snoozedUntil: Date.now() + snoozeDays * 86400000 });
    setVisible(false);
  }

  if (!visible) return null;
  return (
    <div role="dialog" aria-label={`Avisos da ${storeName}`}
      className="fixed bottom-4 left-4 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl">
      <button type="button" onClick={dismiss} aria-label="Agora não" className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3 pr-5">
        {logoUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
          : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BellRing className="h-5 w-5" /></span>}
        <div className="min-w-0">
          <p className="text-sm font-semibold">Quer saber das promoções da {storeName}?</p>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">Avisamos aqui no navegador sobre seu pedido, ofertas e novidades. Dá para desligar quando quiser.</p>
        </div>
      </div>
      {message ? <p className="mt-3 text-xs text-slate-600">{message}</p> : (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => void accept()} disabled={busy}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Quero receber
          </button>
          <button type="button" onClick={dismiss} className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">Agora não</button>
        </div>
      )}
    </div>
  );
}

function pushSupported() {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}

type SavedState = { accepted?: boolean; snoozedUntil?: number };
function readState(key: string): SavedState | null {
  try { return JSON.parse(window.localStorage.getItem(key) ?? "null") as SavedState | null; } catch { return null; }
}
function writeState(key: string, value: SavedState) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

async function loadVapidPublicKey() {
  const fromEnv = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (fromEnv) return fromEnv;
  const response = await fetch("/api/push/config", { headers: { Accept: "application/json" }, cache: "no-store" }).catch(() => null);
  const payload = response?.ok ? await response.json().catch(() => null) as { public_key?: unknown } | null : null;
  return typeof payload?.public_key === "string" ? payload.public_key.trim() : "";
}

function base64UrlToBytes(value: string) {
  const padded = `${value}${"=".repeat((4 - (value.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}
