"use client";

import { useState, type FormEvent } from "react";
import { newsletterConsentText, newsletterConsentVersion } from "@/lib/sales-catalog/newsletter-consent";
import type { StorefrontProConfig } from "@/lib/storefront-pro/types";
import { readPublicTrackingContext } from "@/lib/tracking/public-context";
import { useStore } from "./store-state";

export function FooterNewsletter({ newsletter }: { newsletter: StorefrontProConfig["footer"]["newsletter"] }) {
  const { live } = useStore();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!live || live.preview) {
      setStatus({ ok: true, text: "Esta é uma prévia: o e-mail não foi salvo. Na loja publicada ele entra nos seus contatos." });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const ctx = readPublicTrackingContext();
      const response = await fetch(`/api/public/sales-catalog/stores/${encodeURIComponent(live.storeSlug)}/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          consentVersion: newsletterConsentVersion,
          placement: "footer",
          leadId: ctx?.lead_id ?? live.tracking.leadId,
          leadPhone: ctx?.lead_phone ?? live.tracking.leadPhone,
          conversationId: ctx?.conversation_id ?? live.tracking.conversationId,
          agentId: ctx?.agent_id ?? live.tracking.agentId,
          trackingLinkId: ctx?.tracking_link_id ?? live.tracking.trackingLinkId,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error);
      }
      setEmail("");
      setStatus({ ok: true, text: "Pronto! Seu e-mail foi cadastrado." });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error && err.message && !(err instanceof TypeError) ? err.message : "Não foi possível cadastrar agora. Tente novamente." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-5 max-w-xs">
      {newsletter.title && <p className="mb-2 text-xs font-semibold text-[var(--sp-heading)]">{newsletter.title}</p>}
      <form className="flex overflow-hidden rounded-[var(--sp-radius)] border border-gray-200 bg-white" onSubmit={submit}>
        <input type="email" required maxLength={160} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={newsletter.placeholder} className="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none" aria-label={newsletter.placeholder || "E-mail"} />
        <button type="submit" disabled={busy} className="bg-[var(--sp-primary)] px-4 text-xs font-semibold text-[var(--sp-primary-text)] disabled:opacity-60">{busy ? "Enviando…" : newsletter.buttonLabel}</button>
      </form>
      <p className="mt-2 text-[11px] leading-4 text-gray-500">{newsletterConsentText}</p>
      <p role="status" className={`text-xs font-medium ${status ? "mt-2" : ""} ${status?.ok === false ? "text-red-600" : "text-gray-700"}`}>{status?.text}</p>
    </div>
  );
}
