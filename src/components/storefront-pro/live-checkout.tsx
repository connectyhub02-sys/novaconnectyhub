"use client";

import { ArrowLeft, Loader2, Lock, Minus, Plus, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { publishCommerceAgentEvent } from "@/lib/commerce-agent/client-events";
import { publicTrackingContextUpdatedEventName, readPublicTrackingContext } from "@/lib/tracking/public-context";
import type { StorefrontProConfig } from "@/lib/storefront-pro/types";
import { ProductImage } from "./product-art";
import { cartLineCents, cartLineSummary, formatBRL, useStore } from "./store-state";

// Checkout da loja real: confirma itens e contato e cria o pedido no checkout
// seguro da ConnectyHub, onde o cliente escolhe entrega e forma de pagamento.

const inputCls =
  "w-full rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-300 focus:border-[var(--sp-primary)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--sp-primary)_14%,transparent)]";

const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 13);
  if (d.length > 11) return `+${d}`;
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

function subscribeContext(callback: () => void) {
  window.addEventListener(publicTrackingContextUpdatedEventName, callback);
  return () => window.removeEventListener(publicTrackingContextUpdatedEventName, callback);
}
let lastContextKey = "";
let lastContext: { name: string; phone: string; email: string } = { name: "", phone: "", email: "" };
function readContext(organizationId: string) {
  const c = readPublicTrackingContext();
  const value = c && (!c.organization_id || c.organization_id === organizationId)
    ? { name: c.lead_name ?? "", phone: c.lead_phone ?? "", email: c.lead_email ?? "" }
    : { name: "", phone: "", email: "" };
  const key = `${value.name}|${value.phone}|${value.email}`;
  if (key !== lastContextKey) {
    lastContextKey = key;
    lastContext = value;
  }
  return lastContext;
}
const emptyContext = { name: "", phone: "", email: "" };

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-gray-600">{label}</span>
      {children}
    </label>
  );
}

export function LiveCheckoutView({ config }: { config: StorefrontProConfig }) {
  const { cart, cartTotalCents, setQuantity, setView, live, cartReady } = useStore();
  const organizationId = live?.organizationId ?? "";
  const context = useSyncExternalStore(subscribeContext, () => readContext(organizationId), () => emptyContext);
  const tracking = live?.tracking;
  const [typed, setTyped] = useState<{ name?: string; phone?: string; email?: string }>({});
  const name = typed.name ?? (context.name || tracking?.leadName || "");
  const phone = typed.phone ?? maskPhone(context.phone || tracking?.leadPhone || "");
  const email = typed.email ?? (context.email || tracking?.leadEmail || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const itemsCount = cart.reduce((s, l) => s + l.quantity, 0);
  const ready = cart.length > 0 && name.trim().length > 1 && phone.replace(/\D/g, "").length >= 10 && validEmail(email);
  const co = config.pages.checkout;

  const submit = async () => {
    if (!live || busy) return;
    if (live.preview) {
      setError("Esta é a prévia do editor: o pedido não é enviado. Na loja publicada este botão leva ao pagamento.");
      return;
    }
    if (!ready) {
      setError("Informe nome, WhatsApp e um e-mail válido para continuar.");
      return;
    }
    setBusy(true);
    setError(null);
    publishCommerceAgentEvent("checkout_started", {
      cart_lines: cart.length,
      cart_item_count: itemsCount,
      cart_total_cents: cartTotalCents,
      product_ids: cart.map((line) => line.product.id),
    });
    try {
      const ctx = readPublicTrackingContext();
      const response = await fetch(`/api/public/sales-catalog/stores/${encodeURIComponent(live.storeSlug)}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name.trim(),
          customerPhone: phone,
          customerEmail: email.trim(),
          leadId: ctx?.lead_id ?? live.tracking.leadId,
          leadPhone: ctx?.lead_phone ?? live.tracking.leadPhone,
          conversationId: ctx?.conversation_id ?? live.tracking.conversationId,
          agentId: ctx?.agent_id ?? live.tracking.agentId,
          trackingLinkId: ctx?.tracking_link_id ?? live.tracking.trackingLinkId,
          items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity, ...(line.foodUnits ? { foodUnits: line.foodUnits } : {}) })),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { checkoutUrl?: string; trackingUrl?: string; error?: string };
      if (!response.ok || !payload.checkoutUrl) throw new Error(payload.error ?? "Não foi possível abrir o pagamento.");
      publishCommerceAgentEvent("checkout_created", { cart_lines: cart.length, cart_total_cents: cartTotalCents, checkout_url: payload.checkoutUrl });
      window.localStorage.removeItem(`connecty-store-cart:${live.organizationId}`);
      window.location.href = payload.trackingUrl ?? payload.checkoutUrl;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível abrir o pagamento.";
      publishCommerceAgentEvent("checkout_failed", { cart_lines: cart.length, cart_total_cents: cartTotalCents, reason: message });
      setError(message);
      setBusy(false);
    }
  };

  if (!cartReady) {
    return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="size-6 animate-spin text-gray-400" /></div>;
  }

  if (cart.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-gray-500">Seu carrinho está vazio.</p>
        <button type="button" onClick={() => setView("store")} className="rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-3 text-sm font-semibold text-[var(--sp-primary-text)]">Voltar para a loja</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <button type="button" onClick={() => setView("store")} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900">
            <ArrowLeft className="size-4" /> Continuar comprando
          </button>
          <span className="text-base font-bold tracking-tight text-[var(--sp-heading)]">{config.logoText || config.storeName}</span>
          <span className="flex items-center gap-1.5 text-xs text-emerald-600"><Lock className="size-3.5" /> Compra segura</span>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="h-fit rounded-[var(--sp-radius)] border border-gray-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-7">
          <header className="mb-5 flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-full bg-[var(--sp-primary)] text-[var(--sp-primary-text)]"><UserRound className="size-4" /></span>
            <div>
              <h2 className="text-base font-semibold text-[var(--sp-heading)]">Seus dados</h2>
              <p className="text-xs text-gray-500">Usamos para enviar a confirmação e acompanhar o pedido.</p>
            </div>
          </header>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Nome completo"><input className={inputCls} autoComplete="name" value={name} onChange={(e) => setTyped((t) => ({ ...t, name: e.target.value }))} placeholder="Como devemos te chamar" /></Field></div>
            <Field label="WhatsApp"><input className={inputCls} inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setTyped((t) => ({ ...t, phone: maskPhone(e.target.value) }))} placeholder="(11) 99999-9999" /></Field>
            <Field label="E-mail"><input className={inputCls} type="email" autoComplete="email" value={email} onChange={(e) => setTyped((t) => ({ ...t, email: e.target.value }))} placeholder="voce@email.com" /></Field>
          </div>
          <p className="mt-5 rounded-[calc(var(--sp-radius)-2px)] bg-gray-50 p-3 text-xs leading-5 text-gray-500">
            Na próxima etapa você escolhe a entrega e a forma de pagamento{[co.pix && "Pix", co.card && "cartão", co.boleto && "boleto"].filter(Boolean).length ? ` (${[co.pix && "Pix", co.card && "cartão", co.boleto && "boleto"].filter(Boolean).join(", ")}, conforme disponível na loja)` : ""}.
          </p>
        </section>

        <aside className="h-fit rounded-[var(--sp-radius)] border border-gray-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:sticky lg:top-6">
          <h2 className="mb-4 text-base font-semibold text-[var(--sp-heading)]">Resumo · {itemsCount} {itemsCount === 1 ? "item" : "itens"}</h2>
          <ul className="space-y-4">
            {cart.map((line) => (
              <li key={line.product.id} className="flex gap-3">
                <span className="size-16 shrink-0 overflow-hidden rounded-lg bg-gray-50"><ProductImage product={line.product} className="size-full p-1" /></span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[13px] leading-5 text-[var(--sp-heading)]">{line.product.name}</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="flex items-center rounded-md border border-gray-200">
                      <button type="button" aria-label="Diminuir" onClick={() => setQuantity(line.product.id, line.quantity - 1)} className="grid size-7 place-items-center text-gray-500">{line.quantity === 1 ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}</button>
                      <span className="w-6 text-center text-xs tabular-nums">{line.quantity}</span>
                      <button type="button" aria-label="Aumentar" onClick={() => setQuantity(line.product.id, line.quantity + 1)} className="grid size-7 place-items-center text-gray-500"><Plus className="size-3.5" /></button>
                    </div>
                    <span className="text-sm font-semibold text-[var(--sp-heading)]">{formatBRL(cartLineCents(line))}</span>
                  </div>
                  {cartLineSummary(line).map((row, index) => <p key={index} className="mt-1 text-[11px] leading-4 text-gray-500">{row}</p>)}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-sm">
            <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{formatBRL(cartTotalCents)}</span></div>
            <div className="flex justify-between text-gray-500"><span>Entrega</span><span>na próxima etapa</span></div>
            <div className="flex justify-between pt-1 text-base font-semibold text-[var(--sp-heading)]"><span>Total dos produtos</span><span>{formatBRL(cartTotalCents)}</span></div>
          </div>
          {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <button type="button" onClick={submit} disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2 rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-3.5 text-sm font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110 disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />} Ir para o pagamento
          </button>
          {co.trustBadges && <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-gray-400"><ShieldCheck className="size-3.5" /> Pagamento processado em ambiente seguro</p>}
        </aside>
      </div>
    </div>
  );
}
