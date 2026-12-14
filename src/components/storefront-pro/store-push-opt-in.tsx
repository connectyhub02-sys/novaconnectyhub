"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, BellRing, Loader2, MapPin, X } from "lucide-react";
import { getSessionId, getVisitorId, isTrackingDisabled } from "@/lib/tracking/client";
import { appendStoreHandoffCode, createStoreHandoffCode } from "@/lib/push/store-handoff-code";

const askAfterMs = 18_000;
const snoozeDays = 14;

type Step = "invite" | "notifications" | "location" | "done";

/**
 * The store's invitation to follow orders on this device: notices (order confirmed, out for
 * delivery) and the exact location (delivery to the right address). Each consent belongs to this
 * store only. While the browser asks, an arrow shows where to tap "Permitir".
 * It also tags the store's WhatsApp buttons with a short code, so the WhatsApp conversation joins
 * this browsing in the same lead file.
 */
export function StorePushOptIn({ storeSlug, storeName, logoUrl, inviteEnabled = true }: { storeSlug: string; storeName: string; logoUrl?: string | null; inviteEnabled?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<Step>("invite");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const storageKey = `connecty-store-push:${storeSlug}`;

  useStoreWhatsappHandoff(storeSlug, storeName);

  useEffect(() => {
    if (isTrackingDisabled()) return;
    void shareLocationIfAlreadyAllowed(storeSlug);
    if (!inviteEnabled) return;
    const timer = window.setTimeout(async () => {
      const saved = readState(storageKey);
      if (saved?.accepted || (saved?.snoozedUntil && saved.snoozedUntil > Date.now())) return;
      if (window.location.pathname.includes("/checkout") || window.location.pathname.includes("/carrinho")) return;
      const needs = await pendingPermissions();
      if (needs.notifications || needs.location) setVisible(true);
    }, askAfterMs);
    return () => window.clearTimeout(timer);
  }, [storageKey, storeSlug, inviteEnabled]);

  async function accept() {
    setBusy(true);
    setMessage(null);
    const needs = await pendingPermissions();
    let notificationsOn = !needs.notifications && pushSupported() && Notification.permission === "granted";
    let locationOn = false;
    try {
      if (needs.notifications) {
        setStep("notifications");
        notificationsOn = await enableNotifications(storeSlug);
      } else if (notificationsOn) {
        await enableNotifications(storeSlug).catch(() => false);
      }
      if (needs.location) {
        setStep("location");
        locationOn = await shareLocation(storeSlug);
      }
    } finally {
      setBusy(false);
      setStep("done");
    }
    writeState(storageKey, notificationsOn || locationOn ? { accepted: true } : { snoozedUntil: Date.now() + snoozeDays * 86400000 });
    setMessage(notificationsOn && locationOn ? `Pronto! A ${storeName} avisa aqui sobre seus pedidos e já sabe onde entregar.`
      : notificationsOn ? `Pronto! A ${storeName} avisa aqui sobre seus pedidos.`
        : locationOn ? `Pronto! A ${storeName} já sabe onde entregar.`
          : "Sem problema. Se mudar de ideia, dá para ativar nas configurações do navegador.");
    window.setTimeout(() => setVisible(false), 3000);
  }

  function dismiss() {
    writeState(storageKey, { snoozedUntil: Date.now() + snoozeDays * 86400000 });
    setVisible(false);
  }

  if (!visible) return null;
  return (
    <>
      {step === "notifications" || step === "location" ? <PermissionPointer kind={step} /> : null}
      <div role="dialog" aria-label={`Pedidos da ${storeName}`}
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
            <p className="text-sm font-semibold">Acompanhe seus pedidos da {storeName} por aqui</p>
            <ul className="mt-1 space-y-1 text-xs leading-5 text-slate-600">
              <li className="flex gap-1.5"><BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />Aviso neste aparelho quando o pedido for confirmado e sair para entrega.</li>
              <li className="flex gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />Sua localização para calcular a entrega até você, sem digitar o endereço.</li>
            </ul>
            <p className="mt-1 text-[11px] text-slate-400">Você desliga quando quiser.</p>
          </div>
        </div>
        {message ? <p className="mt-3 text-xs text-slate-600">{message}</p> : (
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => void accept()} disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
              {step === "notifications" ? "Toque em Permitir" : step === "location" ? "Permita a localização" : "Ativar"}
            </button>
            <button type="button" onClick={dismiss} disabled={busy} className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">Agora não</button>
          </div>
        )}
      </div>
    </>
  );
}

/** Points at the browser's own question: top-left (computers) or bottom (phones). */
function PermissionPointer({ kind }: { kind: "notifications" | "location" }) {
  // Rendered only after a tap, in the browser: the device can be read directly.
  const phone = typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768);
  const label = kind === "notifications" ? "Toque em Permitir para receber os avisos do pedido" : "Agora toque em Permitir para usar sua localização";
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-0 z-50 bg-slate-950/40">
      {phone ? (
        <div className="absolute inset-x-0 bottom-28 flex flex-col items-center gap-2 px-6 text-center">
          <p className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg">{label}</p>
          <ArrowDown className="h-12 w-12 animate-bounce text-white drop-shadow" />
        </div>
      ) : (
        <div className="absolute left-[min(22rem,28vw)] top-2 flex flex-col items-start gap-2">
          <ArrowUp className="h-12 w-12 animate-bounce text-white drop-shadow" />
          <p className="max-w-xs rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg">{label}</p>
        </div>
      )}
    </div>
  );
}

/** Tags the store's WhatsApp links with "(atendimento CODE)" and tells the store which browser it was. */
function useStoreWhatsappHandoff(storeSlug: string, storeName: string) {
  useEffect(() => {
    if (isTrackingDisabled()) return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      let url: URL;
      try { url = new URL(anchor.href); } catch { return; }
      if (!/^(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)$/i.test(url.hostname)) return;
      const sessionKey = `connecty-store-handoff:${storeSlug}`;
      let code = window.sessionStorage.getItem(sessionKey);
      if (!code) { code = createStoreHandoffCode(); window.sessionStorage.setItem(sessionKey, code); }
      const base = url.searchParams.get("text") || `Olá! Vim pela loja ${storeName}.`;
      url.searchParams.set("text", appendStoreHandoffCode(base, code));
      anchor.href = url.toString();
      void fetch("/api/store-visitor", {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "whatsapp_handoff", store_slug: storeSlug, visitor_cookie_id: getVisitorId(), session_cookie_id: getSessionId(), code, page_path: window.location.pathname }),
      }).catch(() => undefined);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [storeSlug, storeName]);
}

async function pendingPermissions() {
  const notifications = pushSupported() && Notification.permission === "default";
  let location = false;
  if ("geolocation" in navigator) {
    try { location = (await navigator.permissions.query({ name: "geolocation" as PermissionName })).state === "prompt"; } catch { location = true; }
  }
  return { notifications, location };
}

async function enableNotifications(storeSlug: string) {
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return false;
  try {
    const key = await loadVapidPublicKey();
    if (!key) return false;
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
    return response.ok;
  } catch {
    return false;
  }
}

function currentPosition() {
  return new Promise<GeolocationPosition | null>(resolve => {
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5 * 60_000 });
  });
}

async function shareLocation(storeSlug: string) {
  if (!("geolocation" in navigator)) return false;
  const position = await currentPosition();
  if (!position) return false;
  const response = await fetch("/api/store-visitor", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "location", store_slug: storeSlug, visitor_cookie_id: getVisitorId(), session_cookie_id: getSessionId(),
      latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy }),
  }).catch(() => null);
  return Boolean(response?.ok);
}

/** Already allowed earlier: refresh the location quietly, at most once a day per store. */
async function shareLocationIfAlreadyAllowed(storeSlug: string) {
  if (!("geolocation" in navigator) || !navigator.permissions) return;
  try {
    if ((await navigator.permissions.query({ name: "geolocation" as PermissionName })).state !== "granted") return;
  } catch { return; }
  const key = `connecty-store-location:${storeSlug}`;
  const last = Number(window.localStorage.getItem(key) ?? 0);
  if (Date.now() - last < 86400000) return;
  if (await shareLocation(storeSlug)) window.localStorage.setItem(key, String(Date.now()));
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
