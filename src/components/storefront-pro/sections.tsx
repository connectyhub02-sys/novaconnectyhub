"use client";

import { ArrowRight, ChevronLeft, ChevronRight, CreditCard, MapPin, MessageCircle, Quote, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { StorefrontProBanner, StorefrontProProduct, StorefrontProSection } from "@/lib/storefront-pro/types";
import { Carousel } from "./carousel";
import { ProductImage } from "./product-art";
import { Price, ProductCard, ProductMini, Stars } from "./product-card";
import { useStore } from "./store-state";
import styles from "./storefront-pro.module.css";

type SectionOf<T extends StorefrontProSection["type"]> = Extract<StorefrontProSection, { type: T }>;

function useProducts(ids: string[]) {
  const { products } = useStore();
  return ids.map((id) => products.get(id)).filter((p): p is StorefrontProProduct => Boolean(p));
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--sp-heading)] sm:text-xl">{children}</h2>
        <span className="hidden h-0.5 w-16 rounded-full bg-gradient-to-r from-[var(--sp-primary)] to-transparent sm:block" />
      </div>
      {action}
    </div>
  );
}

/* ---------------- Carrossel principal ---------------- */

export function HeroSection({ section }: { section: SectionOf<"hero"> }) {
  const { navigate } = useStore();
  const [rawIndex, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = section.slides.length;
  // Slides podem ser ocultados no editor; o índice volta para dentro da lista.
  const index = count ? rawIndex % count : 0;

  useEffect(() => {
    if (!section.autoplayMs || paused || count <= 1) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), section.autoplayMs);
    return () => window.clearTimeout(timer);
  }, [index, paused, count, section.autoplayMs]);

  const go = (i: number) => setIndex(((i % count) + count) % count);

  return (
    <section
      className="group/hero relative overflow-hidden bg-gray-900"
      style={{ ["--hero-h-d" as string]: `${section.height.desktop}px`, ["--hero-h-m" as string]: `${section.height.mobile}px` }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative h-[var(--hero-h-m)] md:h-[var(--hero-h-d)]">
        {section.slides.map((slide, i) => {
          const active = i === index;
          const align = slide.align === "center" ? "items-center text-center" : slide.align === "right" ? "items-end text-right" : "items-start text-left";
          return (
            <div
              key={slide.id}
              aria-hidden={!active}
              className={`absolute inset-0 transition-opacity duration-1000 ${active ? "z-10 opacity-100" : "z-0 opacity-0"}`}
            >
              {slide.image ? (
                <picture>
                  {slide.mobileImage && <source media="(max-width: 767px)" srcSet={slide.mobileImage} />}
                  <img src={slide.image} alt="" className={`absolute inset-0 size-full object-cover ${active ? styles.kenBurns : ""}`} />
                </picture>
              ) : (
                // Sem imagem: fundo na cor da loja.
                <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 80% 20%, color-mix(in srgb, var(--sp-primary) 70%, white) 0%, var(--sp-primary) 45%, color-mix(in srgb, var(--sp-primary) 55%, black) 100%)" }} />
              )}
              <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, rgba(0,0,0,${slide.overlay + 0.2}) 0%, rgba(0,0,0,${slide.overlay}) 45%, rgba(0,0,0,${Math.max(0, slide.overlay - 0.3)}) 100%)` }} />
              {active && (
                <div className={`relative z-10 mx-auto flex h-full max-w-[1120px] flex-col justify-center px-6 sm:px-12 ${align} ${styles.heroText}`}>
                  {slide.eyebrow && (
                    <span className="mb-3 inline-flex w-fit rounded-full bg-[var(--sp-primary)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--sp-primary-text)]" style={slide.align === "center" ? { marginInline: "auto" } : undefined}>
                      {slide.eyebrow}
                    </span>
                  )}
                  <h1 className="max-w-2xl text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">{slide.title}</h1>
                  {slide.subtitle && <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">{slide.subtitle}</p>}
                  {slide.buttonLabel && (
                    <a href={slide.buttonHref ?? "#"} onClick={(e) => { e.preventDefault(); navigate(slide.buttonHref ?? "/loja"); }} className="mt-7 inline-flex w-fit items-center gap-2 rounded-[var(--sp-radius)] bg-white px-6 py-3 text-sm font-semibold text-gray-900 shadow-lg transition hover:bg-[var(--sp-primary)] hover:text-[var(--sp-primary-text)]">
                      {slide.buttonLabel}
                      <ArrowRight className="size-4" />
                    </a>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <button type="button" aria-label="Slide anterior" onClick={() => go(index - 1)} className="absolute left-4 top-1/2 z-20 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white hover:text-gray-900 group-hover/hero:grid">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" aria-label="Próximo slide" onClick={() => go(index + 1)} className="absolute right-4 top-1/2 z-20 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white hover:text-gray-900 group-hover/hero:grid">
            <ChevronRight className="size-5" />
          </button>
          <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 gap-2">
            {section.slides.map((slide, i) => (
              <button key={slide.id} type="button" aria-label={`Slide ${i + 1}`} onClick={() => go(i)} className="relative h-1 w-10 overflow-hidden rounded-full bg-white/30">
                {i === index && (
                  <span
                    key={`p-${index}`}
                    className={`absolute inset-y-0 left-0 w-full bg-white ${styles.progress}`}
                    style={{ animationDuration: `${section.autoplayMs}ms`, animationPlayState: paused ? "paused" : "running" }}
                  />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------- Faixa de avisos ---------------- */

export function TickerSection({ section }: { section: SectionOf<"ticker"> }) {
  const row = (
    <div className="flex shrink-0 items-center">
      {section.items.map((item, i) => (
        <span key={i} className="flex items-center gap-6 px-6 text-[13px] font-semibold tracking-wide">
          <span className="whitespace-nowrap">{item}</span>
          <span className="opacity-60">✦</span>
        </span>
      ))}
    </div>
  );
  return (
    <section className={`${styles.ticker} overflow-hidden py-2.5`} style={{ background: section.background, color: section.color, ["--sp-ticker-speed" as string]: `${section.speedSeconds}s` }} aria-label="Avisos da loja">
      <div className={styles.tickerTrack}>
        {row}
        {row}
        {row}
        {row}
      </div>
    </section>
  );
}

/* ---------------- Banners ---------------- */

export function BannerTile({ banner, tall, wide }: { banner: StorefrontProBanner; tall?: boolean; wide?: boolean }) {
  const { navigate } = useStore();
  return (
    <a href={banner.href} onClick={(e) => { e.preventDefault(); navigate(banner.href); }} className={`group relative block overflow-hidden rounded-[var(--sp-radius)] bg-gray-900 ${tall ? "min-h-[380px]" : wide ? "min-h-[180px] sm:min-h-[220px]" : "min-h-[170px] sm:min-h-[210px]"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.image} alt="" className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105" />
      <div className={`absolute inset-0 ${tall ? "bg-gradient-to-t from-black/80 via-black/20 to-transparent" : "bg-gradient-to-r from-black/75 via-black/35 to-transparent"}`} />
      <div className={`relative flex h-full flex-col p-6 sm:p-8 ${tall ? "min-h-[380px] justify-end" : "justify-center"} ${wide ? "items-center text-center sm:items-start sm:text-left" : ""}`}>
        <h3 className={`font-bold tracking-tight text-white ${wide ? "text-2xl sm:text-3xl" : tall ? "text-2xl" : "text-3xl italic sm:text-4xl"}`}>{banner.title}</h3>
        {banner.subtitle && <p className="mt-1.5 text-sm text-white/85">{banner.subtitle}</p>}
        {banner.buttonLabel && (
          <span className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-white">
            <span className="border-b-2 border-[var(--sp-primary)] pb-0.5">{banner.buttonLabel}</span>
            <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </span>
        )}
      </div>
    </a>
  );
}

export function CategoryBannersSection({ section }: { section: SectionOf<"category-banners"> }) {
  return (
    <section className="grid gap-4 sm:grid-cols-2">
      {section.banners.map((banner) => (
        <BannerTile key={banner.id} banner={banner} />
      ))}
    </section>
  );
}

/* ---------------- Destaques com coluna lateral ---------------- */

function useCountdown(endsAt: string | null | undefined) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  if (!endsAt || now === null) return null;
  const diff = Math.max(0, new Date(endsAt).getTime() - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

function DealCard({ product }: { product: StorefrontProProduct }) {
  const { addToCart, openProduct } = useStore();
  const left = useCountdown(product.offerEndsAt);
  const sold = 40 + (product.reviews % 45);
  return (
    <div className="flex flex-col items-center text-center">
      <button type="button" onClick={() => openProduct(product.id)} className="aspect-square w-full max-w-[200px]">
        <ProductImage product={product} className="size-full" />
      </button>
      <h4 className="mt-2 line-clamp-2 text-sm font-medium text-[var(--sp-heading)]">{product.name}</h4>
      <div className="mt-1"><Stars rating={product.rating} reviews={product.reviews} size="xs" /></div>
      <div className="mt-1.5 flex justify-center"><Price product={product} large /></div>
      {product.offerEndsAt && <div className="mt-3 grid w-full grid-cols-4 gap-1.5">
        {(["days", "hours", "minutes", "seconds"] as const).map((k) => (
          <div key={k} className="rounded-md bg-gray-100 py-1.5">
            <div className="text-sm font-semibold tabular-nums text-[var(--sp-heading)]">{left ? String(left[k]).padStart(2, "0") : "--"}</div>
            <div className="text-[10px] uppercase text-gray-500">{{ days: "dias", hours: "hrs", minutes: "min", seconds: "seg" }[k]}</div>
          </div>
        ))}
      </div>}
      {!product.live && <div className="mt-3 w-full">
        <div className="mb-1 flex justify-between text-[11px] text-gray-500"><span>Vendidos: {sold}</span><span>Restam: {100 - sold}</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-[var(--sp-primary)]" style={{ width: `${sold}%` }} /></div>
      </div>}
      <button type="button" onClick={() => addToCart(product)} className="mt-4 w-full rounded-[calc(var(--sp-radius)-4px)] bg-[var(--sp-primary)] py-2.5 text-[13px] font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110">
        {product.purchaseLabel ?? "Adicionar ao carrinho"}
      </button>
    </div>
  );
}

function SidebarBox({ title, children, highlight }: { title: string; children: ReactNode; highlight?: boolean }) {
  return (
    <div className={`rounded-[var(--sp-radius)] bg-white p-4 ${highlight ? "border-2 border-[var(--sp-primary)]" : "border border-gray-100"}`}>
      <div className="mb-3 flex items-center gap-2">
        <h3 className="font-semibold text-[var(--sp-heading)]">{title}</h3>
        <span className="h-0.5 flex-1 rounded-full bg-gradient-to-r from-[var(--sp-primary)] to-transparent opacity-60" />
      </div>
      {children}
    </div>
  );
}

export function FeaturedWithSidebarSection({ section }: { section: SectionOf<"featured-with-sidebar"> }) {
  const [tab, setTab] = useState(0);
  const tabProducts = useProducts(section.tabs[tab]?.productIds ?? []);
  const dealProducts = useProducts(section.sidebar.dealProductIds);
  const topRated = useProducts(section.sidebar.topRatedProductIds);
  const gridProducts = useProducts(section.gridProductIds);

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-10">
        <div>
          <SectionTitle>{section.title}</SectionTitle>
          <div className="-mt-2 mb-5 flex gap-1 overflow-x-auto border-b border-gray-100 [scrollbar-width:none]">
            {section.tabs.map((t, i) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setTab(i)}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-[13px] font-medium transition ${i === tab ? "border-[var(--sp-primary)] text-[var(--sp-primary)]" : "border-transparent text-gray-500 hover:text-gray-800"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Carousel key={tab} options={section.carousel}>
            {tabProducts.map((p) => <ProductCard key={p.id} product={p} />)}
          </Carousel>
        </div>

        {section.wideBanner && <BannerTile banner={section.wideBanner} wide />}

        <div>
          <SectionTitle>{section.gridTitle}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            {gridProducts.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>
      </div>

      <aside className="grid content-start gap-6 sm:grid-cols-2 lg:grid-cols-1">
        <SidebarBox title={section.sidebar.dealTitle} highlight>
          <Carousel options={{ perView: { mobile: 1, tablet: 1, desktop: 1 }, autoplayMs: section.sidebar.dealAutoplayMs, arrows: false, dots: true, loop: true }}>
            {dealProducts.map((p) => <DealCard key={p.id} product={p} />)}
          </Carousel>
        </SidebarBox>
        <SidebarBox title={section.sidebar.topRatedTitle}>
          <div className="space-y-1">
            {topRated.map((p) => <ProductMini key={p.id} product={p} />)}
          </div>
        </SidebarBox>
        {section.sidebar.verticalBanner && <BannerTile banner={section.sidebar.verticalBanner} tall />}
      </aside>
    </section>
  );
}

/* ---------------- Vantagens ---------------- */

const featureIcons = { truck: Truck, refresh: RefreshCw, map: MapPin, shield: ShieldCheck, card: CreditCard, chat: MessageCircle };

export function FeaturesSection({ section }: { section: SectionOf<"features"> }) {
  return (
    <section className="grid grid-cols-2 gap-4 rounded-[var(--sp-radius)] bg-gray-50 p-5 sm:p-7 lg:grid-cols-4">
      {section.items.map((item) => {
        const Icon = featureIcons[item.icon];
        return (
          <div key={item.title} className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-[var(--sp-primary)] shadow-sm ring-1 ring-black/5">
              <Icon className="size-5" />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-[var(--sp-heading)]">{item.title}</p>
              <p className="text-xs text-gray-500">{item.text}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* ---------------- Carrossel de produtos ---------------- */

export function ProductCarouselSection({ section }: { section: SectionOf<"product-carousel"> }) {
  const products = useProducts(section.productIds);
  const { navigate } = useStore();
  return (
    <section>
      <SectionTitle action={<a href="#" onClick={(e) => { e.preventDefault(); navigate("/loja"); }} className="text-[13px] font-medium text-[var(--sp-primary)] hover:underline">Ver todos</a>}>{section.title}</SectionTitle>
      <Carousel options={section.carousel}>
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </Carousel>
    </section>
  );
}

/* ---------------- Depoimentos ---------------- */

export function TestimonialsSection({ section }: { section: SectionOf<"testimonials"> }) {
  return (
    <section className="relative overflow-hidden rounded-[var(--sp-radius)] bg-[var(--sp-heading)] px-6 py-12 text-white sm:px-12">
      <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-[var(--sp-primary)] opacity-20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-[var(--sp-primary)] opacity-10 blur-3xl" />
      <div className="relative mx-auto max-w-3xl text-center">
        <Quote className="mx-auto size-10 text-[var(--sp-primary)]" />
        <h2 className="mt-3 text-sm font-semibold uppercase tracking-[0.2em] text-white/60">{section.title}</h2>
        <Carousel options={{ perView: { mobile: 1, tablet: 1, desktop: 1 }, autoplayMs: section.autoplayMs, arrows: false, dots: true, loop: true }} dotsClassName="[&>button]:bg-white/30">
          {section.items.map((item, i) => (
            <figure key={`${item.name}-${i}`} className="px-2 pt-6">
              <blockquote className="text-lg leading-relaxed text-white/90 sm:text-2xl">“{item.quote}”</blockquote>
              <figcaption className="mt-6 flex items-center justify-center gap-3">
                <span className="grid size-11 place-items-center rounded-full bg-[var(--sp-primary)] text-sm font-semibold text-[var(--sp-primary-text)]">{item.initials}</span>
                <span className="text-left">
                  <span className="block text-sm font-semibold">{item.name}</span>
                  <span className="block text-xs text-white/60">{item.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </Carousel>
      </div>
    </section>
  );
}
