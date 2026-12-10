"use client";

import {
  Check,
  ChevronRight,
  Clock,
  Flame,
  Heart,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import { Carousel } from "./carousel";
import { ProductImage } from "./product-art";
import { ProductCard, Stars, discountPercent } from "./product-card";
import { SectionTitle } from "./sections";
import { formatBRL, useStore } from "./store-state";
import styles from "./storefront-pro.module.css";

// Página de produto da demonstração. Textos de descrição, sabores, tamanhos e
// avaliações são gerados para a loja fictícia; na versão real vêm do catálogo.

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`;

const galleryBackgrounds = [
  "from-gray-50 to-gray-100",
  "from-rose-50 to-orange-50",
  "from-sky-50 to-indigo-50",
];

const lifestylePhotos = ["1579722821273-0f6c7d44362f", "1571019613454-1cb2f99b2d8b", "1517836357463-d25dfeac3438"];

type GalleryItem = { kind: "art"; bg: string; tilt: number } | { kind: "photo"; src: string } | { kind: "real"; index: number } | { kind: "label" };

function optionsFor(product: StorefrontProProduct) {
  if (product.live) return { flavors: [], sizes: [] };
  const flavors = ["Proteínas", "Pré-treinos", "Snacks"].includes(product.category)
    ? [
        { name: "Baunilha", color: "#f3e5ab" },
        { name: "Chocolate", color: "#6b3e26" },
        { name: "Morango", color: "#f25f7a" },
        { name: "Cookies", color: "#d9cbb5" },
      ]
    : [];
  const sizes = ["Acessórios", "Snacks"].includes(product.category)
    ? []
    : [
        { label: "Padrão", deltaCents: 0 },
        { label: "Tamanho família (2x)", deltaCents: Math.round(product.priceCents * 0.85) },
      ];
  return { flavors, sizes };
}

function descriptionFor(product: StorefrontProProduct) {
  return {
    lead: `${product.name.split("–")[0].trim()} da ${product.brand} foi desenvolvido para quem leva o treino a sério: matéria-prima de alta pureza, laudo de qualidade por lote e sabor que dá vontade de tomar todo dia.`,
    bullets: [
      "Fórmula limpa, sem açúcar adicionado",
      "Alta absorção e fácil digestão",
      "Laudo de pureza disponível para cada lote",
      "Produzido em fábrica certificada no Brasil",
    ],
    howTo: "Misture 1 dose (30 g) em 200 ml de água ou leite. Consuma após o treino ou entre as refeições.",
  };
}

const nutrition = [
  ["Valor energético", "118 kcal", "6%"],
  ["Carboidratos", "2,1 g", "1%"],
  ["Proteínas", "25 g", "50%"],
  ["Gorduras totais", "0,9 g", "1%"],
  ["Sódio", "45 mg", "2%"],
];

const reviews = [
  { name: "Carlos M.", rating: 5, date: "há 3 dias", title: "Melhor que já usei", text: "Dissolve fácil, não empelota e o sabor é ótimo. Chegou antes do prazo.", verified: true },
  { name: "Fernanda L.", rating: 5, date: "há 1 semana", title: "Recompra garantida", text: "Já é o segundo pote. Notei diferença na recuperação depois do treino.", verified: true },
  { name: "Diego R.", rating: 4, date: "há 2 semanas", title: "Muito bom", text: "Gostei bastante, só achei o de chocolate um pouco doce. Entrega impecável.", verified: true },
];

export function ProductPage({ product, config }: { product: StorefrontProProduct; config: StorefrontProConfig }) {
  const { addToCart, setView, wishlist, toggleWishlist, products, openProduct } = useStore();
  const { flavors, sizes } = useMemo(() => optionsFor(product), [product]);
  const description = useMemo(() => descriptionFor(product), [product]);

  const [image, setImage] = useState(0);
  const [flavor, setFlavor] = useState(0);
  const [size, setSize] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [tab, setTab] = useState<"description" | "nutrition" | "reviews">("description");
  const [cep, setCep] = useState("");
  const [quote, setQuote] = useState<null | Array<{ label: string; detail: string; cents: number; icon: typeof Truck }>>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [showSticky, setShowSticky] = useState(false);
  const stickyEnabled = config.pages.product.stickyBar;
  const buyRef = useRef<HTMLDivElement>(null);

  // Ao trocar de produto, volta ao estado inicial.
  const [lastId, setLastId] = useState(product.id);
  if (lastId !== product.id) {
    setLastId(product.id);
    setImage(0);
    setFlavor(0);
    setSize(0);
    setQuantity(1);
    setQuote(null);
    setTab("description");
  }

  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, [product.id]);

  // Os botões flutuantes sobem enquanto a barra fixa de compra está visível.
  useEffect(() => {
    const root = document.documentElement;
    if (showSticky && stickyEnabled) root.dataset.spSticky = "true";
    else delete root.dataset.spSticky;
    return () => {
      delete root.dataset.spSticky;
    };
  }, [showSticky, stickyEnabled]);

  const isLive = Boolean(product.live);
  const gallery: GalleryItem[] = isLive
    ? (product.imageUrls?.length ? product.imageUrls.map((_, index) => ({ kind: "real" as const, index })) : [{ kind: "art", bg: galleryBackgrounds[0], tilt: 0 }])
    : [
        { kind: "art", bg: galleryBackgrounds[0], tilt: 0 },
        { kind: "art", bg: galleryBackgrounds[1], tilt: -8 },
        { kind: "label" },
        { kind: "photo", src: unsplash(lifestylePhotos[product.id.length % lifestylePhotos.length]) },
      ];
  const waDigits = config.whatsapp.phone.replace(/\D/g, "");
  const waLink = waDigits ? `https://wa.me/${waDigits.length <= 11 ? `55${waDigits}` : waDigits}?text=${encodeURIComponent(`Olá! Tenho uma dúvida sobre ${product.name}.`)}` : null;

  const unitCents = product.priceCents + (sizes[size]?.deltaCents ?? 0);
  const compareCents = product.compareAtCents ? product.compareAtCents + (sizes[size]?.deltaCents ?? 0) : null;
  const off = discountPercent(product);
  const pixCents = Math.round(unitCents * (1 - config.pages.checkout.pixDiscountPercent / 100));
  const opt = config.pages.product;
  const pixPercent = config.pages.checkout.pixDiscountPercent;
  const liked = wishlist.has(product.id);
  const sold = 1200 + product.reviews * 7;
  const stock = 3 + (product.reviews % 9);

  const baseName = product.name.split(" – ")[0];
  const variantName = [flavors.length ? baseName : product.name, flavors[flavor]?.name, sizes[size] && size > 0 ? sizes[size].label : null].filter(Boolean).join(" · ");
  // Produto real vai ao carrinho com o id do catálogo (o checkout confere preço e estoque).
  const cartProduct: StorefrontProProduct = isLive ? product : { ...product, id: `${product.id}-${flavor}-${size}`, name: variantName, priceCents: unitCents, compareAtCents: compareCents };
  const maxQuantity = isLive ? 20 : stock;

  const related = useMemo(
    () => [...products.values()].filter((p) => p.id !== product.id).sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0, 8),
    [products, product],
  );
  const bundle = related.slice(0, 2);
  const bundleTotal = unitCents + bundle.reduce((s, p) => s + p.priceCents, 0);
  const bundleCents = Math.round(bundleTotal * 0.9);

  const ratingBars = [5, 4, 3, 2, 1].map((star) => ({ star, pct: star === 5 ? 78 : star === 4 ? 15 : star === 3 ? 5 : star === 2 ? 1 : 1 }));

  const onZoomMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  const calcShipping = () => {
    if (cep.replace(/\D/g, "").length !== 8) return;
    const free = unitCents * quantity >= config.freeShippingCents;
    setQuote([
      { label: "Expresso", detail: "Chega em 2 a 3 dias úteis", cents: free ? 0 : 3490, icon: Zap },
      { label: "Econômico", detail: "Chega em 5 a 8 dias úteis", cents: free ? 0 : 1990, icon: Truck },
      { label: "Retirar na loja", detail: "Pronto em 2 horas", cents: 0, icon: Store },
    ]);
  };

  const buyNow = () => {
    // Montagem de comida e páginas externas: addToCart abre o montador ou a página certa.
    if (product.purchaseUrl || product.foodComposition?.enabled) return addToCart(product);
    addToCart(cartProduct, { silent: true, quantity });
    setView("checkout");
  };

  const galleryItem = (item: GalleryItem, large: boolean) => {
    if (item.kind === "real") {
      return <div className="size-full bg-white"><ProductImage product={product} index={item.index} className={`size-full ${large ? "p-4" : "p-1"}`} /></div>;
    }
    if (item.kind === "photo") {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={item.src} alt="" className="size-full object-cover" />;
    }
    if (item.kind === "label") {
      return (
        <div className={`flex size-full flex-col justify-center bg-white ${large ? "p-8 sm:p-12" : "p-1.5"}`}>
          {large ? (
            <div className="mx-auto w-full max-w-xs rounded-lg border-2 border-gray-900 p-4 text-gray-900">
              <p className="border-b-4 border-gray-900 pb-1 text-lg font-black">INFORMAÇÃO NUTRICIONAL</p>
              <p className="border-b border-gray-900 py-1 text-xs">Porção de 30 g (1 dosador)</p>
              {nutrition.map(([k, v, d]) => (
                <p key={k} className="flex justify-between border-b border-gray-300 py-1 text-xs"><span>{k}</span><span className="font-semibold">{v} <span className="font-normal text-gray-500">{d}</span></span></p>
              ))}
            </div>
          ) : (
            <div className="space-y-0.5">{Array.from({ length: 6 }, (_, i) => <span key={i} className="block h-1 rounded bg-gray-300" style={{ width: `${90 - i * 9}%` }} />)}</div>
          )}
        </div>
      );
    }
    return (
      <div className={`size-full bg-gradient-to-br ${item.bg}`}>
        <ProductImage product={product} className="size-full p-[12%]" />
      </div>
    );
  };

  return (
    <div className="px-4 pb-16 sm:px-8 lg:px-12">
      {/* Trilha */}
      <nav className="flex items-center gap-1.5 py-4 text-xs text-gray-400" aria-label="Você está em">
        <button type="button" onClick={() => setView("store")} className="shrink-0 hover:text-[var(--sp-primary)]">Início</button>
        <ChevronRight className="size-3" />
        <span className="shrink-0 whitespace-nowrap">{product.category}</span>
        <ChevronRight className="size-3" />
        <span className="truncate text-gray-600">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
        {/* Galeria */}
        <div className="lg:sticky lg:top-36 lg:self-start">
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <div className="flex gap-2 sm:flex-col">
              {gallery.map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setImage(i)}
                  aria-label={`Imagem ${i + 1}`}
                  className={`size-16 shrink-0 overflow-hidden rounded-[calc(var(--sp-radius)-2px)] border-2 transition sm:size-20 ${image === i ? "border-[var(--sp-primary)]" : "border-transparent opacity-70 hover:opacity-100"}`}
                >
                  {galleryItem(item, false)}
                </button>
              ))}
            </div>
            <div
              className="relative aspect-square flex-1 cursor-zoom-in overflow-hidden rounded-[var(--sp-radius)] border border-gray-100"
              onMouseMove={onZoomMove}
              onMouseLeave={() => setZoom(null)}
            >
              <div
                key={image}
                className={`size-full transition-transform duration-200 ${styles.dropIn}`}
                style={zoom ? { transform: "scale(1.8)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              >
                {galleryItem(gallery[image], true)}
              </div>
              <div className="absolute left-4 top-4 flex flex-col gap-1.5">
                {off && <span className="rounded-md bg-[var(--sp-primary)] px-2 py-1 text-xs font-bold text-[var(--sp-primary-text)]">-{off}%</span>}
                {product.badge === "featured" && <span className="rounded-md bg-amber-400 px-2 py-1 text-xs font-bold text-gray-900">Destaque</span>}
                {product.badge === "new" && <span className="rounded-md bg-emerald-500 px-2 py-1 text-xs font-bold text-white">Novo</span>}
              </div>
              <span className="absolute bottom-4 right-4 hidden rounded-full bg-white/90 px-3 py-1 text-[11px] text-gray-500 shadow-sm sm:block">Passe o mouse para ampliar</span>
            </div>
          </div>
        </div>

        {/* Bloco de compra */}
        <div>
          <div className="flex items-start justify-between gap-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--sp-primary)]">{product.brand || product.category}</p>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => toggleWishlist(product.id)} aria-label="Favoritar" className={`grid size-9 place-items-center rounded-full border border-gray-200 transition hover:border-[var(--sp-primary)] ${liked ? "text-[var(--sp-primary)]" : "text-gray-500"}`}>
                <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
              </button>
              <button type="button" aria-label="Compartilhar" className="grid size-9 place-items-center rounded-full border border-gray-200 text-gray-500 transition hover:border-[var(--sp-primary)]">
                <Share2 className="size-4" />
              </button>
            </div>
          </div>
          <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[var(--sp-heading)] sm:text-3xl">{product.name}</h1>
          {!isLive && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <button type="button" onClick={() => { if (!config.pages.product.tabs || !config.pages.product.reviews) return; setTab("reviews"); document.getElementById("sp-tabs")?.scrollIntoView({ behavior: "smooth" }); }} className="flex items-center gap-1.5">
              <Stars rating={product.rating} />
              <span className="font-semibold text-gray-800">{product.rating.toFixed(1)}</span>
              <span className="text-gray-400 underline-offset-2 hover:underline">({product.reviews} avaliações)</span>
            </button>
            <span className="flex items-center gap-1 text-gray-500"><Flame className="size-4 text-orange-500" /> +{(sold / 1000).toFixed(1).replace(".", ",")} mil vendidos</span>
          </div>}

          <div className="mt-6 rounded-[var(--sp-radius)] bg-gray-50 p-5">
            {compareCents && <p className="text-sm text-gray-400 line-through">{formatBRL(compareCents)}</p>}
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-3xl font-bold tracking-tight text-[var(--sp-heading)] sm:text-4xl">{product.priceLabel ?? formatBRL(unitCents)}</span>
              {off && <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">economize {formatBRL((compareCents ?? unitCents) - unitCents)}</span>}
            </div>
            {opt.installments && !isLive && <p className="mt-1 text-sm text-gray-600">ou <strong>10x de {formatBRL(Math.round(unitCents / 10))}</strong> sem juros</p>}
            {opt.pixPrice && !isLive && config.pages.checkout.pix && <p className="mt-2 flex items-center gap-2 text-sm font-medium text-emerald-700">
              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">PIX</span>
              {formatBRL(pixCents)} à vista{pixPercent > 0 ? ` (${pixPercent}% de desconto)` : ""}
            </p>}
            {opt.countdown && product.offerEndsAt && <OfferTimer endsAt={product.offerEndsAt} />}
          </div>

          {opt.variants && flavors.length > 0 && (
            <div className="mt-6">
              <p className="mb-2.5 text-sm text-gray-600">Sabor: <strong className="text-gray-900">{flavors[flavor].name}</strong></p>
              <div className="flex flex-wrap gap-2">
                {flavors.map((f, i) => (
                  <button key={f.name} type="button" onClick={() => setFlavor(i)} className={`flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3.5 text-sm transition ${i === flavor ? "border-[var(--sp-primary)] bg-[color-mix(in_srgb,var(--sp-primary)_6%,white)] text-gray-900 ring-1 ring-[var(--sp-primary)]" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                    <span className="size-6 rounded-full ring-1 ring-black/10" style={{ background: f.color }} />
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {opt.variants && sizes.length > 0 && (
            <div className="mt-5">
              <p className="mb-2.5 text-sm text-gray-600">Tamanho</p>
              <div className="grid grid-cols-2 gap-2">
                {sizes.map((s, i) => (
                  <button key={s.label} type="button" onClick={() => setSize(i)} className={`rounded-[calc(var(--sp-radius)-2px)] border px-3 py-3 text-left text-sm transition ${i === size ? "border-[var(--sp-primary)] ring-1 ring-[var(--sp-primary)]" : "border-gray-200 hover:border-gray-300"}`}>
                    <span className="block font-medium text-gray-900">{s.label}</span>
                    <span className="text-xs text-gray-500">{formatBRL(product.priceCents + s.deltaCents)}{i > 0 && <span className="ml-1 font-semibold text-emerald-600">· 15% off</span>}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isLive && (product.stockLabel || product.fulfillmentLabel) && <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
            {product.stockLabel && <span className="flex items-center gap-1.5"><PackageCheck className="size-4 text-[var(--sp-primary)]" /> {product.stockLabel}</span>}
            {product.fulfillmentLabel && <span className="flex items-center gap-1.5"><Truck className="size-4 text-[var(--sp-primary)]" /> {product.fulfillmentLabel}</span>}
          </p>}

          {opt.stockAlert && !isLive && <p className="mt-5 flex items-center gap-2 text-sm text-orange-600">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-400 opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-orange-500" /></span>
            Restam apenas <strong>{stock} unidades</strong> em estoque
          </p>}

          {product.foodComposition?.enabled ? (
            <div ref={buyRef} className="mt-6">
              <button type="button" onClick={() => addToCart(product)} className="block w-full rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-4 text-center text-base font-semibold text-[var(--sp-primary-text)] shadow-[0_10px_24px_-12px_var(--sp-primary)] transition hover:brightness-110">
                Montar pedido
              </button>
            </div>
          ) : product.purchaseUrl ? (
            <div ref={buyRef} className="mt-6">
              <a href={product.purchaseUrl} className="block w-full rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-4 text-center text-base font-semibold text-[var(--sp-primary-text)] shadow-[0_10px_24px_-12px_var(--sp-primary)] transition hover:brightness-110">
                {product.purchaseLabel ?? "Ver detalhes"}
              </a>
            </div>
          ) : (<>
          <div ref={buyRef} className="mt-4 flex gap-3">
            <div className="flex items-center rounded-[var(--sp-radius)] border border-gray-200">
              <button type="button" aria-label="Diminuir" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="grid h-full w-11 place-items-center text-gray-500 hover:text-gray-900"><Minus className="size-4" /></button>
              <span className="w-8 text-center font-semibold tabular-nums">{quantity}</span>
              <button type="button" aria-label="Aumentar" onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))} className="grid h-full w-11 place-items-center text-gray-500 hover:text-gray-900"><Plus className="size-4" /></button>
            </div>
            <button type="button" onClick={() => addToCart(cartProduct, { quantity })} className="flex flex-1 items-center justify-center gap-2 rounded-[var(--sp-radius)] border-2 border-[var(--sp-primary)] py-3.5 text-sm font-semibold text-[var(--sp-primary)] transition hover:bg-[color-mix(in_srgb,var(--sp-primary)_6%,white)]">
              <ShoppingBag className="size-4" /> Adicionar
            </button>
          </div>
          <button type="button" onClick={buyNow} className="mt-3 w-full rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-4 text-base font-semibold text-[var(--sp-primary-text)] shadow-[0_10px_24px_-12px_var(--sp-primary)] transition hover:brightness-110 active:scale-[0.99]">
            Comprar agora
          </button>
          </>)}
          {opt.whatsappButton && config.whatsapp.enabled && (waLink || !isLive) && <a href={waLink ?? "#"} target={waLink ? "_blank" : undefined} rel="noopener noreferrer" className="mt-3 flex w-full items-center justify-center gap-2 rounded-[var(--sp-radius)] bg-[#25d366]/10 py-3 text-sm font-semibold text-[#128c4a] transition hover:bg-[#25d366]/20">
            <MessageCircle className="size-4" /> Tirar dúvidas com {config.whatsapp.agentName} no WhatsApp
          </a>}

          {/* Frete */}
          {opt.shipping && !isLive && <div className="mt-6 rounded-[var(--sp-radius)] border border-gray-100 p-4">
            <p className="mb-2.5 flex items-center gap-2 text-sm font-medium text-gray-800"><Truck className="size-4 text-[var(--sp-primary)]" /> Calcular frete e prazo</p>
            <div className="flex gap-2">
              <input
                value={cep}
                onChange={(e) => setCep(e.target.value.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"))}
                onKeyDown={(e) => e.key === "Enter" && calcShipping()}
                placeholder="Digite seu CEP"
                inputMode="numeric"
                className="min-w-0 flex-1 rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--sp-primary)]"
              />
              <button type="button" onClick={calcShipping} className="rounded-[calc(var(--sp-radius)-2px)] bg-[var(--sp-heading)] px-4 text-sm font-semibold text-white">Calcular</button>
            </div>
            {quote && (
              <ul className={`mt-3 divide-y divide-gray-100 ${styles.dropIn}`}>
                {quote.map((q) => (
                  <li key={q.label} className="flex items-center gap-3 py-2.5 text-sm">
                    <q.icon className="size-4 text-gray-400" />
                    <span className="flex-1"><span className="font-medium text-gray-800">{q.label}</span> <span className="text-xs text-gray-500">· {q.detail}</span></span>
                    <span className={q.cents === 0 ? "font-semibold text-emerald-600" : "font-medium text-gray-800"}>{q.cents === 0 ? "Grátis" : formatBRL(q.cents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>}

          {opt.trustBadges && <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] text-gray-500">
            {[
              { icon: ShieldCheck, label: "Compra 100% segura" },
              { icon: PackageCheck, label: "Produto original" },
              { icon: RefreshCw, label: "Troca em 7 dias" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="rounded-[calc(var(--sp-radius)-2px)] bg-gray-50 px-2 py-3">
                <Icon className="mx-auto mb-1 size-5 text-[var(--sp-primary)]" />
                {label}
              </div>
            ))}
          </div>}
        </div>
      </div>

      {/* Compre junto */}
      {opt.buyTogether && !isLive && bundle.length === 2 && (
        <section className="mt-14 rounded-[var(--sp-radius)] border border-gray-100 p-5 sm:p-7">
          <SectionTitle>{opt.buyTogetherTitle}</SectionTitle>
          <div className="flex flex-col items-center gap-4 lg:flex-row">
            <div className="flex flex-1 items-center justify-center gap-2 sm:gap-4">
              {[product, ...bundle].map((p, i) => (
                <div key={p.id} className="flex items-center gap-2 sm:gap-4">
                  {i > 0 && <Plus className="size-5 shrink-0 text-gray-300" />}
                  <button type="button" onClick={() => i > 0 && openProduct(p.id)} className="w-24 text-center sm:w-36">
                    <span className="block aspect-square rounded-[calc(var(--sp-radius)-2px)] bg-gray-50"><ProductImage product={p} className="size-full p-3" /></span>
                    <span className="mt-2 line-clamp-2 block text-[12px] leading-4 text-gray-700">{p.name}</span>
                    <span className="mt-1 block text-sm font-semibold text-[var(--sp-heading)]">{formatBRL(i === 0 ? unitCents : p.priceCents)}</span>
                  </button>
                </div>
              ))}
            </div>
            <div className="w-full rounded-[var(--sp-radius)] bg-gray-50 p-5 text-center lg:w-72">
              <p className="text-sm text-gray-400 line-through">{formatBRL(bundleTotal)}</p>
              <p className="text-2xl font-bold text-[var(--sp-heading)]">{formatBRL(bundleCents)}</p>
              <p className="text-xs font-semibold text-emerald-600">Você economiza {formatBRL(bundleTotal - bundleCents)}</p>
              <button
                type="button"
                onClick={() => {
                  addToCart({ ...cartProduct, priceCents: Math.round(unitCents * 0.9) }, { silent: true });
                  bundle.forEach((p, i) => addToCart({ ...p, priceCents: Math.round(p.priceCents * 0.9) }, { silent: i < bundle.length - 1 }));
                }}
                className="mt-4 w-full rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-3 text-sm font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110"
              >
                Levar os 3 produtos
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Abas */}
      {opt.tabs && <section id="sp-tabs" className="mt-14 scroll-mt-40">
        <div className="flex gap-1 overflow-x-auto border-b border-gray-100 [scrollbar-width:none]">
          {([
            ["description", "Descrição"],
            ["nutrition", "Tabela nutricional"],
            ["reviews", `Avaliações (${product.reviews})`],
          ] as const).filter(([id]) => (isLive ? id === "description" : id !== "reviews" || opt.reviews)).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${tab === id ? "border-[var(--sp-primary)] text-[var(--sp-primary)]" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              {label}
            </button>
          ))}
        </div>

        <div className={`py-8 ${styles.dropIn}`} key={tab}>
          {tab === "description" && isLive && (
            <div className="max-w-3xl whitespace-pre-line text-[15px] leading-7 text-gray-600">{product.description || "Fale com a loja para mais detalhes sobre este produto."}</div>
          )}
          {tab === "description" && !isLive && (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-5 text-[15px] leading-7 text-gray-600">
                <p>{description.lead}</p>
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {description.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5"><span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Check className="size-3" /></span>{b}</li>
                  ))}
                </ul>
                <div className="rounded-[var(--sp-radius)] bg-gray-50 p-5">
                  <p className="mb-1 text-sm font-semibold text-gray-900">Como usar</p>
                  <p className="text-sm">{description.howTo}</p>
                </div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={unsplash(lifestylePhotos[0])} alt="" className="aspect-[4/5] w-full rounded-[var(--sp-radius)] object-cover" />
            </div>
          )}

          {tab === "nutrition" && (
            <div className="max-w-xl overflow-hidden rounded-[var(--sp-radius)] border border-gray-100">
              <div className="bg-gray-50 px-5 py-3 text-sm font-semibold text-gray-800">Porção de 30 g (1 dosador)</div>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-gray-400"><th className="px-5 py-2 font-medium">Nutriente</th><th className="px-5 py-2 font-medium">Quantidade</th><th className="px-5 py-2 font-medium">%VD*</th></tr></thead>
                <tbody>{nutrition.map(([k, v, d]) => <tr key={k} className="border-t border-gray-100"><td className="px-5 py-3 text-gray-600">{k}</td><td className="px-5 py-3 font-medium text-gray-900">{v}</td><td className="px-5 py-3 text-gray-500">{d}</td></tr>)}</tbody>
              </table>
              <p className="border-t border-gray-100 px-5 py-3 text-[11px] text-gray-400">*Percentual de valores diários fornecidos pela porção.</p>
            </div>
          )}

          {tab === "reviews" && (
            <div className="grid gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
              <div>
                <p className="text-5xl font-bold tracking-tight text-[var(--sp-heading)]">{product.rating.toFixed(1)}</p>
                <div className="mt-2"><Stars rating={product.rating} /></div>
                <p className="mt-1 text-sm text-gray-500">{product.reviews} avaliações</p>
                <div className="mt-5 space-y-2">
                  {ratingBars.map((r) => (
                    <div key={r.star} className="flex items-center gap-2 text-xs text-gray-500">
                      <span className="flex w-6 items-center gap-0.5">{r.star}<Star className="size-3 fill-amber-400 text-amber-400" /></span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${r.pct}%` }} /></span>
                      <span className="w-8 text-right">{r.pct}%</span>
                    </div>
                  ))}
                </div>
                <button type="button" className="mt-6 w-full rounded-[var(--sp-radius)] border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 hover:border-gray-300">Escrever avaliação</button>
              </div>
              <ul className="divide-y divide-gray-100">
                {reviews.map((r) => (
                  <li key={r.name} className="py-5 first:pt-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-full bg-[var(--sp-heading)] text-sm font-semibold text-white">{r.name.split(" ").map((x) => x[0]).join("")}</span>
                        <span>
                          <span className="block text-sm font-semibold text-gray-900">{r.name}</span>
                          {r.verified && <span className="flex items-center gap-1 text-[11px] text-emerald-600"><Check className="size-3" /> Compra verificada</span>}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">{r.date}</span>
                    </div>
                    <div className="mt-3"><Stars rating={r.rating} size="xs" /></div>
                    <p className="mt-1.5 text-sm font-semibold text-gray-900">{r.title}</p>
                    <p className="mt-1 text-sm leading-6 text-gray-600">{r.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>}

      {/* Relacionados */}
      {opt.related && <section className="mt-6">
        <SectionTitle>{opt.relatedTitle}</SectionTitle>
        <Carousel key={product.id} options={{ perView: { mobile: 2, tablet: 3, desktop: 4 }, autoplayMs: 0, arrows: true, dots: false, loop: false }}>
          {related.map((p) => <ProductCard key={p.id} product={p} />)}
        </Carousel>
      </section>}

      {/* Barra fixa de compra */}
      {opt.stickyBar && <div className={`fixed inset-x-0 ${config.header.mobileBottomBar ? "bottom-14" : "bottom-0"} z-40 border-t border-gray-100 bg-white/95 shadow-[0_-10px_30px_-15px_rgba(15,23,42,0.3)] backdrop-blur transition-transform duration-300 lg:bottom-0 ${showSticky ? "translate-y-0" : "pointer-events-none translate-y-[150%]"}`}>
        <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-2.5 sm:px-8 lg:px-12">
          <span className="hidden size-12 shrink-0 rounded-md bg-gray-50 sm:block"><ProductImage product={product} className="size-full p-1" /></span>
          <div className="min-w-0 flex-1">
            <p className="hidden truncate text-sm font-medium text-gray-800 sm:block">{variantName}</p>
            <p className="text-sm"><strong className="text-[var(--sp-heading)]">{product.priceLabel ?? formatBRL(unitCents)}</strong> {!isLive && <span className="text-xs text-gray-500">ou 10x de {formatBRL(Math.round(unitCents / 10))}</span>}</p>
          </div>
          {!product.purchaseUrl && !product.foodComposition?.enabled && <button type="button" onClick={() => addToCart(cartProduct, { quantity })} className="hidden rounded-[var(--sp-radius)] border-2 border-[var(--sp-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--sp-primary)] sm:block">Adicionar</button>}
          <button type="button" onClick={buyNow} className="rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-3 text-sm font-semibold text-[var(--sp-primary-text)]">{product.purchaseLabel ?? "Comprar agora"}</button>
        </div>
      </div>}
    </div>
  );
}

function OfferTimer({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  if (now === null) return null;
  const diff = Math.max(0, new Date(endsAt).getTime() - now);
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff / 60_000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return (
    <div className="mt-4 flex items-center gap-3 rounded-[calc(var(--sp-radius)-2px)] bg-[var(--sp-primary)] px-4 py-2.5 text-sm text-[var(--sp-primary-text)]">
      <Clock className="size-4 shrink-0" />
      <span className="flex-1 font-medium">Oferta termina em</span>
      <span className="font-mono text-base font-bold tabular-nums">{String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}</span>
    </div>
  );
}
