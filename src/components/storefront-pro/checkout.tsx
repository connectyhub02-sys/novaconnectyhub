"use client";

import {
  ArrowLeft,
  BadgePercent,
  Barcode,
  Check,
  ChevronDown,
  CreditCard,
  Gift,
  Lock,
  MapPin,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Star,
  Store,
  Tag,
  Truck,
  Zap,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import { ProductImage } from "./product-art";
import { formatBRL, useStore } from "./store-state";
import styles from "./storefront-pro.module.css";

// Checkout da demonstração: só layout. Na versão real os campos e o
// pagamento usam o checkout transparente que a ConnectyHub já tem.

type Payment = "pix" | "card" | "boleto";
type Shipping = { id: string; label: string; detail: string; cents: number; icon: typeof Truck };


const onlyDigits = (v: string) => v.replace(/\D/g, "");
const maskCpf = (v: string) =>
  onlyDigits(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const maskPhone = (v: string) => {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
const maskCep = (v: string) => onlyDigits(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
const maskCard = (v: string) => onlyDigits(v).slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
const maskExpiry = (v: string) => onlyDigits(v).slice(0, 4).replace(/(\d{2})(\d)/, "$1/$2");

function Field({ label, children, className, hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1.5 block text-[12px] font-medium text-gray-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-gray-400">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-300 focus:border-[var(--sp-primary)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--sp-primary)_14%,transparent)]";

function StepCard({ n, title, icon, done, children, aside }: { n: number; title: string; icon: ReactNode; done?: boolean; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-[var(--sp-radius)] border border-gray-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-7">
      <header className="mb-5 flex items-center gap-3">
        <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold transition ${done ? "bg-emerald-500 text-white" : "bg-[var(--sp-primary)] text-[var(--sp-primary-text)]"}`}>
          {done ? <Check className="size-4" /> : n}
        </span>
        <h2 className="flex flex-1 items-center gap-2 text-base font-semibold text-[var(--sp-heading)]">
          {title}
          <span className="text-gray-300">{icon}</span>
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function CheckoutView({ config }: { config: StorefrontProConfig }) {
  const { cart, cartTotalCents, setQuantity, addToCart, setView, clearCart, products } = useStore();

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState<{ street: string; district: string; city: string } | null>(null);
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [shippingId, setShippingId] = useState("sedex");
  const co = config.pages.checkout;
  const methods = (["pix", "card", "boleto"] as const).filter((m) => co[m]);
  const [chosenPayment, setPayment] = useState<Payment>("pix");
  // Se a forma escolhida for desligada no editor, usa a primeira disponível.
  const payment: Payment = methods.includes(chosenPayment) ? chosenPayment : (methods[0] ?? "pix");
  const PIX_DISCOUNT = co.pixDiscountPercent / 100;
  const [card, setCard] = useState({ number: "", name: "", expiry: "", cvv: "", installments: "1" });
  const [cardFlipped, setCardFlipped] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [couponApplied, setCouponApplied] = useState<string | null>(null);
  const [couponError, setCouponError] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [placed, setPlaced] = useState<null | { id: string; totalCents: number; payment: Payment }>(null);

  const freeShipping = cartTotalCents >= config.freeShippingCents;
  const shippingOptions: Shipping[] = useMemo(
    () => [
      { id: "sedex", label: "Expresso", detail: "Chega em 2 a 3 dias úteis", cents: freeShipping ? 0 : 3490, icon: Zap },
      { id: "pac", label: "Econômico", detail: "Chega em 5 a 8 dias úteis", cents: freeShipping ? 0 : 1990, icon: Truck },
      { id: "pickup", label: "Retirar na loja", detail: "Pronto em 2 horas · Av. Paulista, 1000", cents: 0, icon: Store },
    ],
    [freeShipping],
  );
  const shipping = shippingOptions.find((s) => s.id === shippingId) ?? shippingOptions[0];

  const bumpBase = products.get("p7");
  const bump: StorefrontProProduct | null = bumpBase ? { ...bumpBase, id: "bump-p7", name: `${bumpBase.name} (oferta do checkout)`, priceCents: 2490, compareAtCents: bumpBase.priceCents } : null;
  const showBump = co.orderBump;
  const bumpInCart = cart.some((l) => l.product.id === "bump-p7");

  const couponCents = couponApplied ? Math.round(cartTotalCents * 0.1) : 0;
  const pixCents = payment === "pix" ? Math.round((cartTotalCents - couponCents) * PIX_DISCOUNT) : 0;
  const totalCents = Math.max(0, cartTotalCents - couponCents - pixCents + shipping.cents);
  const itemsCount = cart.reduce((s, l) => s + l.quantity, 0);

  const contactDone = email.includes("@") && name.trim().length > 2 && onlyDigits(phone).length >= 10 && onlyDigits(cpf).length === 11;
  const deliveryDone = shippingId === "pickup" || (address !== null && number.trim().length > 0);

  const lookupCep = (value: string) => {
    const masked = maskCep(value);
    setCep(masked);
    if (onlyDigits(masked).length === 8) setAddress({ street: "Avenida Paulista", district: "Bela Vista", city: "São Paulo / SP" });
    else setAddress(null);
  };

  const applyCoupon = () => {
    if (coupon.trim().toUpperCase() === "BEMVINDO10") {
      setCouponApplied("BEMVINDO10");
      setCouponError(false);
    } else {
      setCouponApplied(null);
      setCouponError(true);
    }
  };

  const placeOrder = () => {
    setPlaced({ id: `#${Math.floor(10000 + Math.random() * 89999)}`, totalCents, payment });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (placed) {
    return <OrderPlaced order={placed} config={config} name={name} onBack={() => { clearCart(); setView("store"); }} />;
  }

  if (cart.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-gray-500">Seu carrinho está vazio.</p>
        <button type="button" onClick={() => setView("store")} className="rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-3 text-sm font-semibold text-[var(--sp-primary-text)]">Voltar para a loja</button>
      </div>
    );
  }

  const summary = (
    <div className="space-y-5">
      <ul className="space-y-4">
        {cart.map(({ product, quantity }) => (
          <li key={product.id} className="flex items-center gap-3">
            <span className="relative size-16 shrink-0 rounded-lg border border-gray-100 bg-gray-50">
              <ProductImage product={product} className="size-full p-1.5" />
              <span className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-gray-700 text-[10px] font-semibold text-white">{quantity}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[13px] leading-5 text-[var(--sp-heading)]">{product.name}</p>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-gray-400">
                <button type="button" onClick={() => setQuantity(product.id, quantity - 1)} className="hover:text-gray-700">−</button>
                <span>Qtd. {quantity}</span>
                <button type="button" onClick={() => setQuantity(product.id, quantity + 1)} className="hover:text-gray-700">+</button>
              </div>
            </div>
            <span className="text-sm font-medium text-[var(--sp-heading)]">{formatBRL(product.priceCents * quantity)}</span>
          </li>
        ))}
      </ul>

      {co.coupon && <div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-300" />
            <input value={coupon} onChange={(e) => { setCoupon(e.target.value); setCouponError(false); }} placeholder="Cupom de desconto" className={`${inputCls} pl-9 uppercase`} aria-label="Cupom" />
          </div>
          <button type="button" onClick={applyCoupon} className="rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:border-[var(--sp-primary)] hover:text-[var(--sp-primary)]">Aplicar</button>
        </div>
        {couponApplied && <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-600"><Check className="size-3.5" /> Cupom {couponApplied} aplicado: 10% off</p>}
        {couponError && <p className="mt-1.5 text-xs text-red-500">Cupom inválido. Na demo, use BEMVINDO10.</p>}
      </div>}

      <dl className="space-y-2.5 border-t border-dashed border-gray-200 pt-4 text-sm">
        <div className="flex justify-between text-gray-500"><dt>Subtotal · {itemsCount} {itemsCount === 1 ? "item" : "itens"}</dt><dd className="text-gray-800">{formatBRL(cartTotalCents)}</dd></div>
        <div className="flex justify-between text-gray-500"><dt>Entrega · {shipping.label}</dt><dd className={shipping.cents === 0 ? "font-medium text-emerald-600" : "text-gray-800"}>{shipping.cents === 0 ? "Grátis" : formatBRL(shipping.cents)}</dd></div>
        {couponCents > 0 && <div className="flex justify-between text-emerald-600"><dt>Cupom</dt><dd>− {formatBRL(couponCents)}</dd></div>}
        {pixCents > 0 && <div className="flex justify-between text-emerald-600"><dt>Desconto Pix ({co.pixDiscountPercent}%)</dt><dd>− {formatBRL(pixCents)}</dd></div>}
      </dl>
      <div className="flex items-end justify-between border-t border-gray-100 pt-4">
        <span className="text-sm font-medium text-gray-600">Total</span>
        <span className="text-right">
          <span className="block text-2xl font-bold tracking-tight text-[var(--sp-heading)]">{formatBRL(totalCents)}</span>
          <span className="text-[11px] text-gray-400">{payment === "pix" ? "à vista no Pix" : `ou 10x de ${formatBRL(Math.round((totalCents + pixCents) / 10))} sem juros`}</span>
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      {/* Cabeçalho enxuto do checkout */}
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <button type="button" onClick={() => setView("store")} className="flex items-center gap-2 text-sm text-gray-500 transition hover:text-gray-900">
            <ArrowLeft className="size-4" /> <span className="hidden sm:inline">Continuar comprando</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-[var(--sp-primary)] text-base font-black text-[var(--sp-primary-text)]">{config.logoMark}</span>
            <span className="text-lg font-black tracking-[0.12em] text-[var(--sp-heading)]">{config.logoText}</span>
          </div>
          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600"><Lock className="size-3.5" /> <span className="hidden sm:inline">Pagamento</span> seguro</span>
        </div>
        <ol className="mx-auto flex max-w-xl items-center justify-between gap-2 px-6 pb-4 text-[11px] font-medium text-gray-400 sm:text-xs">
          {[
            { label: "Carrinho", done: true },
            { label: "Identificação", done: contactDone },
            { label: "Entrega", done: contactDone && deliveryDone },
            { label: "Pagamento", done: false },
          ].map((s, i, arr) => (
            <li key={s.label} className="flex flex-1 items-center gap-2 last:flex-none">
              <span className={`flex items-center gap-1.5 whitespace-nowrap ${s.done ? "text-emerald-600" : i === arr.findIndex((x) => !x.done) ? "text-[var(--sp-heading)]" : ""}`}>
                <span className={`grid size-5 place-items-center rounded-full text-[10px] ${s.done ? "bg-emerald-500 text-white" : i === arr.findIndex((x) => !x.done) ? "bg-[var(--sp-heading)] text-white" : "bg-gray-200 text-gray-500"}`}>
                  {s.done ? <Check className="size-3" /> : i + 1}
                </span>
                <span className={i === arr.findIndex((x) => !x.done) ? "" : "hidden sm:inline"}>{s.label}</span>
              </span>
              {i < arr.length - 1 && <span className={`h-px flex-1 ${s.done ? "bg-emerald-300" : "bg-gray-200"}`} />}
            </li>
          ))}
        </ol>
      </header>

      {/* Resumo recolhível no celular */}
      <div className="border-b border-gray-100 bg-white lg:hidden">
        <button type="button" onClick={() => setSummaryOpen((v) => !v)} className="flex w-full items-center justify-between px-4 py-3.5 text-sm">
          <span className="flex items-center gap-2 font-medium text-[var(--sp-primary)]">
            {summaryOpen ? "Ocultar" : "Ver"} resumo do pedido <ChevronDown className={`size-4 transition ${summaryOpen ? "rotate-180" : ""}`} />
          </span>
          <span className="text-base font-bold text-[var(--sp-heading)]">{formatBRL(totalCents)}</span>
        </button>
        {summaryOpen && <div className={`border-t border-gray-100 px-4 py-5 ${styles.dropIn}`}>{summary}</div>}
      </div>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:py-10">
        <div className="space-y-5">
          <StepCard n={1} title="Seus dados" icon={null} done={contactDone}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="E-mail" className="sm:col-span-2" hint="Enviaremos a confirmação e o rastreio do pedido.">
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" className={inputCls} autoComplete="email" />
              </Field>
              <Field label="Nome completo" className="sm:col-span-2">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Como está no documento" className={inputCls} autoComplete="name" />
              </Field>
              <Field label="WhatsApp">
                <input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 99999-9999" className={inputCls} inputMode="tel" autoComplete="tel" />
              </Field>
              <Field label="CPF">
                <input value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} placeholder="000.000.000-00" className={inputCls} inputMode="numeric" />
              </Field>
            </div>
          </StepCard>

          <StepCard n={2} title="Entrega" icon={null} done={contactDone && deliveryDone}>
            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              <Field label="CEP">
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-300" />
                  <input value={cep} onChange={(e) => lookupCep(e.target.value)} placeholder="00000-000" className={`${inputCls} pl-9`} inputMode="numeric" autoComplete="postal-code" />
                </div>
              </Field>
              <div className="flex items-end pb-3 text-xs text-gray-400">
                {address ? <span className={`flex items-center gap-1.5 font-medium text-emerald-600 ${styles.dropIn}`}><Check className="size-3.5" /> {address.street}, {address.district} · {address.city}</span> : "Digite o CEP para preencher o endereço automaticamente."}
              </div>
            </div>
            {address && (
              <div className={`mt-4 grid gap-4 sm:grid-cols-[140px_1fr] ${styles.dropIn}`}>
                <Field label="Número"><input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="123" className={inputCls} /></Field>
                <Field label="Complemento (opcional)"><input value={complement} onChange={(e) => setComplement(e.target.value)} placeholder="Apto, bloco, referência" className={inputCls} /></Field>
              </div>
            )}

            <p className="mb-2.5 mt-6 text-[12px] font-medium text-gray-600">Como você quer receber?</p>
            <div className="grid gap-2.5">
              {shippingOptions.map((opt) => {
                const active = opt.id === shippingId;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setShippingId(opt.id)}
                    className={`flex items-center gap-3 rounded-[calc(var(--sp-radius)-2px)] border px-4 py-3.5 text-left transition ${active ? "border-[var(--sp-primary)] bg-[color-mix(in_srgb,var(--sp-primary)_5%,white)] ring-1 ring-[var(--sp-primary)]" : "border-gray-200 hover:border-gray-300"}`}
                  >
                    <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${active ? "border-[var(--sp-primary)]" : "border-gray-300"}`}>
                      {active && <span className="size-2.5 rounded-full bg-[var(--sp-primary)]" />}
                    </span>
                    <Icon className={`size-5 shrink-0 ${active ? "text-[var(--sp-primary)]" : "text-gray-400"}`} />
                    <span className="flex-1">
                      <span className="block text-sm font-medium text-[var(--sp-heading)]">{opt.label}</span>
                      <span className="block text-xs text-gray-500">{opt.detail}</span>
                    </span>
                    <span className={`text-sm font-semibold ${opt.cents === 0 ? "text-emerald-600" : "text-gray-800"}`}>{opt.cents === 0 ? "Grátis" : formatBRL(opt.cents)}</span>
                  </button>
                );
              })}
            </div>
          </StepCard>

          {showBump && bump && (
            <label className={`flex cursor-pointer gap-4 rounded-[var(--sp-radius)] border-2 border-dashed p-4 transition sm:p-5 ${bumpInCart ? "border-emerald-400 bg-emerald-50/60" : "border-amber-300 bg-amber-50/70 hover:bg-amber-50"}`}>
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-[var(--sp-primary)]"
                checked={bumpInCart}
                onChange={(e) => (e.target.checked ? addToCart(bump, { silent: true }) : setQuantity(bump.id, 0))}
              />
              <span className="size-16 shrink-0 rounded-lg bg-white"><ProductImage product={bump} className="size-full p-1.5" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-900"><Gift className="size-3" /> Oferta única</span>
                  <span className="text-sm font-semibold text-[var(--sp-heading)]">Leve a Coqueteleira Premium por {formatBRL(bump.priceCents)}</span>
                </span>
                <span className="mt-1 block text-xs leading-5 text-gray-600">Só nesta compra: de <s>{formatBRL(bump.compareAtCents ?? 0)}</s> por {formatBRL(bump.priceCents)}. Vai junto no mesmo pacote, sem frete a mais.</span>
              </span>
            </label>
          )}

          <StepCard n={3} title="Pagamento" icon={null} aside={<span className="flex items-center gap-1 text-[11px] text-gray-400"><ShieldCheck className="size-3.5" /> Criptografado</span>}>
            <div className="grid gap-2 rounded-[calc(var(--sp-radius)-2px)] bg-gray-100 p-1" style={{ gridTemplateColumns: `repeat(${Math.max(1, methods.length)}, minmax(0, 1fr))` }}>
              {([
                { id: "pix", label: "Pix", icon: QrCode, tag: co.pixDiscountPercent ? `-${co.pixDiscountPercent}%` : null },
                { id: "card", label: "Cartão", icon: CreditCard, tag: "10x" },
                { id: "boleto", label: "Boleto", icon: Barcode, tag: null },
              ] as const).filter((m) => co[m.id]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPayment(m.id)}
                  className={`relative flex items-center justify-center gap-2 rounded-[calc(var(--sp-radius)-4px)] py-2.5 text-sm font-medium transition ${payment === m.id ? "bg-white text-[var(--sp-heading)] shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                >
                  <m.icon className="size-4" /> {m.label}
                  {m.tag && <span className={`rounded px-1 text-[10px] font-bold ${m.id === "pix" ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-600"}`}>{m.tag}</span>}
                </button>
              ))}
            </div>

            <div className="mt-5">
              {payment === "pix" && (
                <div className={`flex flex-col items-center gap-4 rounded-[calc(var(--sp-radius)-2px)] bg-emerald-50/60 p-5 text-center sm:flex-row sm:text-left ${styles.dropIn}`}>
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-emerald-600 shadow-sm"><QrCode className="size-7" /></span>
                  <div className="text-sm">
                    <p className="font-semibold text-gray-900">{co.pixDiscountPercent ? `Pague com Pix e ganhe ${co.pixDiscountPercent}% de desconto` : "Pague com Pix na hora"}</p>
                    <p className="mt-0.5 text-gray-500">O QR Code e o código copia-e-cola aparecem após finalizar. Aprovação na hora, 24h por dia.</p>
                  </div>
                </div>
              )}

              {payment === "card" && (
                <div className={`grid gap-6 md:grid-cols-[minmax(0,1fr)_260px] ${styles.dropIn}`}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Número do cartão" className="sm:col-span-2">
                      <input value={card.number} onChange={(e) => setCard({ ...card, number: maskCard(e.target.value) })} placeholder="0000 0000 0000 0000" className={inputCls} inputMode="numeric" autoComplete="off" />
                    </Field>
                    <Field label="Nome impresso no cartão" className="sm:col-span-2">
                      <input value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value.toUpperCase() })} placeholder="NOME COMO NO CARTÃO" className={inputCls} autoComplete="off" />
                    </Field>
                    <Field label="Validade">
                      <input value={card.expiry} onChange={(e) => setCard({ ...card, expiry: maskExpiry(e.target.value) })} placeholder="MM/AA" className={inputCls} inputMode="numeric" autoComplete="off" />
                    </Field>
                    <Field label="CVV">
                      <input value={card.cvv} onFocus={() => setCardFlipped(true)} onBlur={() => setCardFlipped(false)} onChange={(e) => setCard({ ...card, cvv: onlyDigits(e.target.value).slice(0, 4) })} placeholder="123" className={inputCls} inputMode="numeric" autoComplete="off" />
                    </Field>
                    <Field label="Parcelas" className="sm:col-span-2">
                      <select value={card.installments} onChange={(e) => setCard({ ...card, installments: e.target.value })} className={inputCls}>
                        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>{n}x de {formatBRL(Math.round(totalCents / n))} {n === 1 ? "à vista" : "sem juros"}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <CardPreview card={card} flipped={cardFlipped} />
                </div>
              )}

              {payment === "boleto" && (
                <div className={`flex items-center gap-4 rounded-[calc(var(--sp-radius)-2px)] bg-gray-50 p-5 text-sm ${styles.dropIn}`}>
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-gray-600 shadow-sm"><Barcode className="size-7" /></span>
                  <div>
                    <p className="font-semibold text-gray-900">Boleto bancário</p>
                    <p className="mt-0.5 text-gray-500">Vence em 3 dias úteis. A compensação leva até 2 dias úteis após o pagamento.</p>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={placeOrder}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-4 text-base font-semibold text-[var(--sp-primary-text)] shadow-[0_10px_24px_-10px_var(--sp-primary)] transition hover:brightness-110 active:scale-[0.99]"
            >
              <Lock className="size-4" /> Finalizar pedido · {formatBRL(totalCents)}
            </button>
            <p className="mt-3 text-center text-[11px] text-gray-400">Ao finalizar, você concorda com os termos de uso e a política de privacidade da loja.</p>
          </StepCard>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-6 space-y-4">
            <div className="rounded-[var(--sp-radius)] border border-gray-100 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <h2 className="mb-5 text-base font-semibold text-[var(--sp-heading)]">Resumo do pedido</h2>
              {summary}
            </div>
            {co.trustBadges && <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-gray-500">
              {[
                { icon: ShieldCheck, label: "Compra protegida" },
                { icon: PackageCheck, label: "Produto original" },
                { icon: BadgePercent, label: "Troca em 7 dias" },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="rounded-[calc(var(--sp-radius)-2px)] bg-white px-2 py-3 ring-1 ring-gray-100">
                  <Icon className="mx-auto mb-1 size-5 text-[var(--sp-primary)]" />
                  {label}
                </div>
              ))}
            </div>}
            {co.testimonial && <figure className="rounded-[var(--sp-radius)] bg-white p-5 ring-1 ring-gray-100">
              <div className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-3.5 fill-amber-400 text-amber-400" />)}</div>
              <blockquote className="mt-2 text-[13px] leading-5 text-gray-600">“Chegou em 2 dias e super bem embalado. Já é minha terceira compra.”</blockquote>
              <figcaption className="mt-2 text-xs font-medium text-gray-400">Marina S. · compra verificada</figcaption>
            </figure>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function CardPreview({ card, flipped }: { card: { number: string; name: string; expiry: string; cvv: string }; flipped: boolean }) {
  const digits = onlyDigits(card.number);
  const brand = digits.startsWith("4") ? "VISA" : /^5[1-5]/.test(digits) ? "MASTERCARD" : /^(4011|4312|4389|5041|5066|5067|6362|6363|6504|6505|6516|6550)/.test(digits) ? "ELO" : "";
  const shown = (card.number || "").padEnd(19, "•").replace(/ /g, " ");
  return (
    <div className="mx-auto w-full max-w-[260px] [perspective:1000px]">
      <div className={`relative aspect-[1.586] w-full transition-transform duration-700 [transform-style:preserve-3d] ${flipped ? "[transform:rotateY(180deg)]" : ""}`}>
        <div className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-gray-900 via-gray-800 to-[var(--sp-primary)] p-4 text-white shadow-xl [backface-visibility:hidden]">
          <div className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-white/10" />
          <div className="flex items-center justify-between">
            <span className="h-7 w-9 rounded-md bg-gradient-to-br from-amber-200 to-amber-500" />
            <span className="text-xs font-bold tracking-widest">{brand}</span>
          </div>
          <p className="font-mono text-[15px] tracking-[0.12em]">{shown.slice(0, 19)}</p>
          <div className="flex justify-between text-[10px] uppercase">
            <span className="max-w-[70%] truncate">{card.name || "NOME DO TITULAR"}</span>
            <span>{card.expiry || "MM/AA"}</span>
          </div>
        </div>
        <div className="absolute inset-0 overflow-hidden rounded-2xl bg-gradient-to-br from-gray-800 to-gray-900 shadow-xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <div className="mt-5 h-9 bg-black/80" />
          <div className="mx-4 mt-4 flex h-8 items-center justify-end rounded bg-white px-3 font-mono text-sm text-gray-800">{card.cvv || "•••"}</div>
        </div>
      </div>
    </div>
  );
}

function OrderPlaced({ order, config, name, onBack }: { order: { id: string; totalCents: number; payment: Payment }; config: StorefrontProConfig; name: string; onBack: () => void }) {
  const first = name.trim().split(" ")[0];
  return (
    <div className="min-h-screen bg-[#f6f7f9] px-4 py-10 sm:py-16">
      <div className={`mx-auto max-w-xl rounded-[var(--sp-radius)] bg-white p-6 text-center shadow-[0_20px_60px_-30px_rgba(15,23,42,0.35)] sm:p-10 ${styles.dropIn}`}>
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50"><Check className="size-8" /></span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[var(--sp-heading)]">{first ? `Obrigado, ${first}!` : "Pedido recebido!"}</h1>
        <p className="mt-1 text-sm text-gray-500">Pedido {order.id} · {formatBRL(order.totalCents)}</p>

        {order.payment === "pix" && (
          <div className="mt-7 rounded-[calc(var(--sp-radius)-2px)] border border-gray-100 p-5">
            <p className="text-sm font-semibold text-gray-900">Pague com Pix para confirmar</p>
            <FakeQr />
            <button type="button" className="mt-3 w-full rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 py-2.5 text-sm font-semibold text-gray-700">Copiar código Pix</button>
            <p className="mt-2 text-[11px] text-gray-400">O código expira em 30 minutos. Na demo, nenhum pagamento é gerado.</p>
          </div>
        )}
        {order.payment === "card" && <p className="mt-7 rounded-[calc(var(--sp-radius)-2px)] bg-emerald-50 p-4 text-sm text-emerald-700">Pagamento aprovado. Você vai receber a confirmação por e-mail e WhatsApp.</p>}
        {order.payment === "boleto" && <p className="mt-7 rounded-[calc(var(--sp-radius)-2px)] bg-gray-50 p-4 text-sm text-gray-600">O boleto foi enviado para o seu e-mail e WhatsApp.</p>}

        <ol className="mt-7 grid grid-cols-3 gap-2 text-[11px] text-gray-500">
          {["Pedido recebido", "Em separação", "Enviado"].map((s, i) => (
            <li key={s} className="flex flex-col items-center gap-1.5">
              <span className={`grid size-7 place-items-center rounded-full ${i === 0 ? "bg-emerald-500 text-white" : "bg-gray-100 text-gray-400"}`}>{i === 0 ? <Check className="size-3.5" /> : i + 1}</span>
              {s}
            </li>
          ))}
        </ol>

        <button type="button" onClick={onBack} className="mt-8 w-full rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-3.5 text-sm font-semibold text-[var(--sp-primary-text)]">Voltar para a {config.storeName}</button>
      </div>
    </div>
  );
}

function FakeQr() {
  // Padrão decorativo (não é um QR Code válido).
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const finder = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7 && (x === cx || x === cx + 6 || y === cy || y === cy + 6 || (x >= cx + 2 && x <= cx + 4 && y >= cy + 2 && y <= cy + 4));
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) return true;
    if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) return false;
    const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return h - Math.floor(h) > 0.5;
  });
  return (
    <div className="mx-auto mt-4 grid size-44 grid-cols-[repeat(21,1fr)] rounded-lg bg-white p-2 ring-1 ring-gray-100">
      {cells.map((on, i) => <span key={i} className={on ? "bg-gray-900" : ""} />)}
    </div>
  );
}
