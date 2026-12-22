"use client";

import {
  ArrowUp,
  ChevronDown,
  Clock,
  Heart,
  Home,
  Info,
  LayoutGrid,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import type { StorefrontProConfig, StorefrontProCustomPage, StorefrontProFooterContact, StorefrontProProduct, StorefrontProSection, StorefrontProSocial } from "@/lib/storefront-pro/types";
import { CheckoutView } from "./checkout";
import { LiveCheckoutView } from "./live-checkout";
import { ProductImage } from "./product-art";
import { CatalogPage } from "./catalog";
import { ProductPage } from "./product-page";
import {
  CategoryBannersSection,
  FeaturedWithSidebarSection,
  FeaturesSection,
  HeroSection,
  ProductCarouselSection,
  TestimonialsSection,
  TickerSection,
} from "./sections";
import { TableBookingLink } from "@/components/checkout/product-appointment";
import { StoreProvider, cartLineCents, cartLineSummary, formatBRL, parseStoreLink, useStore, type StoreLiveOptions } from "./store-state";
import { FoodComposer } from "./food-composer";
import { LiveAgentCartBridge } from "./live-bridge";
import type { PublicStorefrontProduct } from "@/components/checkout/public-storefront";
import styles from "./storefront-pro.module.css";

export const sectionLabels: Record<StorefrontProSection["type"], string> = {
  hero: "Carrossel principal",
  ticker: "Faixa de avisos",
  "category-banners": "Banners de categoria",
  "featured-with-sidebar": "Destaques + coluna lateral",
  features: "Vantagens",
  "product-carousel": "Carrossel de produtos",
  testimonials: "Depoimentos",
};

const fontStacks: Record<StorefrontProConfig["theme"]["font"], string> = {
  geist: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
  system: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
};

type StorefrontProProps = {
  config: StorefrontProConfig;
  products: StorefrontProProduct[];
  /** Editor do painel: mostra o botão "Editar" sobre cada parte da loja. */
  onEdit?: ((target: string) => void) | null;
  /** Editor do painel: pede para a prévia abrir um link (ex.: "/loja"). */
  navRequest?: { href: string; key: number } | null;
  /** Atalho para o editor (só na demonstração local). */
  editorHref?: string | null;
  /** Loja real: carrinho persistente e pedido no checkout da ConnectyHub. */
  live?: StoreLiveOptions | null;
  /** Produtos originais do catálogo (para o agente de vendas mexer no carrinho). */
  rawProducts?: PublicStorefrontProduct[];
};

export function StorefrontPro({ config, products, onEdit = null, navRequest = null, editorHref = null, live = null, rawProducts }: StorefrontProProps) {
  const theme = config.theme;
  const vars = {
    "--sp-primary": theme.primary,
    "--sp-primary-text": theme.primaryText,
    "--sp-heading": theme.heading,
    "--sp-text": theme.text,
    "--sp-radius": `${theme.radius}px`,
    fontFamily: fontStacks[theme.font],
    color: theme.text,
    background: theme.pageBackgroundImage ? `${theme.pageBackground} url("${theme.pageBackgroundImage}") center/cover fixed` : theme.pageBackground,
  } as CSSProperties;

  return (
    <StoreProvider products={products} onEdit={onEdit} live={live}>
      {live && rawProducts ? <LiveAgentCartBridge rawProducts={rawProducts} /> : null}
      <div data-commerce-organization={live?.organizationId}>
        <StorefrontShell live={config} vars={vars} navRequest={navRequest} editorHref={editorHref} />
      </div>
    </StoreProvider>
  );
}

function NavBridge({ request }: { request: { href: string; key: number } | null }) {
  const { navigate } = useStore();
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!request || last.current === request.key) return;
    last.current = request.key;
    navigate(request.href);
  }, [request, navigate]);
  return null;
}

/** Contorno com botão "Editar" usado só dentro do editor do painel. */
export function Editable({ target, label, children, className = "" }: { target: string; label: string; children: ReactNode; className?: string }) {
  const { onEdit } = useStore();
  if (!onEdit) return <>{children}</>;
  return (
    <div className={`group/edit relative ${className}`}>
      {children}
      <div className="pointer-events-none absolute inset-0 z-[45] rounded-sm outline-2 -outline-offset-2 outline-sky-500/0 transition group-hover/edit:outline-sky-500 group-hover/edit:outline" />
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onEdit(target); }}
        className="absolute left-2 top-2 z-[46] flex items-center gap-1.5 rounded-md bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white opacity-0 shadow-lg transition group-hover/edit:opacity-100 focus:opacity-100"
        style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif" }}
      >
        <Pencil className="size-3" /> Editar {label}
      </button>
    </div>
  );
}

function StorefrontShell({ live, vars, navRequest, editorHref }: { live: StorefrontProConfig; vars: CSSProperties; navRequest: { href: string; key: number } | null; editorHref: string | null }) {
  const { view, productId, products, pageSlug, live: liveStore } = useStore();
  const product = productId ? products.get(productId) : undefined;
  const theme = live.theme;
  const customPage = view === "page" ? live.customPages.find((p) => p.slug === pageSlug && p.enabled) : undefined;

  if (view === "checkout") {
    return (
      <div style={{ ...vars, background: undefined }}>
        <NavBridge request={navRequest} />
        <Editable target="page:checkout" label="checkout">{liveStore ? <LiveCheckoutView config={live} /> : <CheckoutView config={live} />}</Editable>
        {live.whatsapp.enabled && <WhatsAppFloat config={live.whatsapp} />}
      </div>
    );
  }

  let content: ReactNode;
  if (view === "product" && product) {
    content = <Editable target="page:product" label="página de produto"><ProductPage product={product} config={live} /></Editable>;
  } else if (view === "catalog") {
    content = live.pages.catalog.enabled
      ? <Editable target="page:catalog" label="página da loja"><CatalogPage config={live} /></Editable>
      : <UnavailablePage title="Página indisponível" text="Esta página não está disponível no momento." />;
  } else if (view === "page") {
    content = customPage
      ? <Editable target={`custom:${customPage.id}`} label="página"><CustomPageView page={customPage} /></Editable>
      : <UnavailablePage title="Página não encontrada" text="O conteúdo que você procurou não existe ou foi ocultado." />;
  } else {
    content = live.sections.filter((s) => s.enabled).map((section) => (
      <Editable key={section.id} target={`section:${section.id}`} label={sectionLabels[section.type].toLowerCase()}>
        <SectionRenderer section={section} />
      </Editable>
    ));
  }

  return (
    <>
      <NavBridge request={navRequest} />
      <div className={`min-h-screen ${live.header.mobileBottomBar ? "pb-16 lg:pb-0" : ""}`} style={vars}>
        <div
          className={`mx-auto bg-[var(--sp-surface,#fff)] ${theme.layout === "boxed" ? "lg:my-0 lg:shadow-[0_0_60px_-20px_rgba(15,23,42,0.25)]" : ""}`}
          style={{ maxWidth: theme.layout === "boxed" ? theme.containerWidth : undefined, background: theme.surface }}
        >
          <Header config={live} />
          {(view === "store" || view === "catalog") && <TableBookingLink href={liveStore?.tableHref} />}
          <main className="pb-12">{content}</main>
          {live.footer.enabled && <Editable target="footer" label="rodapé"><Footer config={live} /></Editable>}
        </div>
        <MiniCartDrawer config={live} />
        <AddedToast />
        <FoodComposer />
        {live.whatsapp.enabled && <WhatsAppFloat config={live.whatsapp} />}
        {live.header.backToTop && <BackToTop />}
        {live.header.mobileBottomBar && <MobileBottomBar config={live} />}
        {editorHref && (
          <a href={editorHref} className="fixed right-0 top-1/3 z-[55] flex items-center gap-2 rounded-l-xl bg-gray-900 px-3 py-3 text-xs font-semibold text-white shadow-xl [writing-mode:vertical-rl] max-lg:bottom-36 max-lg:top-auto">
            <Settings2 className="size-4 rotate-90" /> Abrir editor
          </a>
        )}
      </div>
    </>
  );
}

function UnavailablePage({ title, text }: { title: string; text: string }) {
  const { setView } = useStore();
  return (
    <div className="flex flex-col items-center px-6 py-24 text-center">
      <p className="text-2xl font-bold text-[var(--sp-heading)]">{title}</p>
      <p className="mt-2 text-sm text-gray-500">{text}</p>
      <button type="button" onClick={() => setView("store")} className="mt-6 rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--sp-primary-text)]">Voltar ao início</button>
    </div>
  );
}

function CustomPageView({ page }: { page: StorefrontProCustomPage }) {
  const { setView } = useStore();
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (key: string) => {
    if (!list.length) return;
    blocks.push(
      <ul key={key} className="my-4 space-y-2">
        {list.map((item, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-7 text-gray-600">
            <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-[var(--sp-primary)]" />{item}
          </li>
        ))}
      </ul>,
    );
    list = [];
  };
  page.content.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith("- ")) return void list.push(t.slice(2));
    flush(`l${i}`);
    if (!t) return;
    if (t.startsWith("## ")) blocks.push(<h2 key={i} className="mt-8 text-xl font-semibold text-[var(--sp-heading)]">{t.slice(3)}</h2>);
    else blocks.push(<p key={i} className="my-3 text-[15px] leading-7 text-gray-600">{t}</p>);
  });
  flush("end");

  return (
    <article>
      <div className="border-b border-gray-100 bg-gray-50/70 px-4 py-10 sm:px-8 lg:px-12">
        <nav className="flex items-center gap-1.5 text-xs text-gray-400">
          <button type="button" onClick={() => setView("store")} className="hover:text-[var(--sp-primary)]">Início</button>
          <span>/</span>
          <span className="text-gray-600">{page.title}</span>
        </nav>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--sp-heading)] sm:text-4xl">{page.title}</h1>
      </div>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8">{blocks}</div>
    </article>
  );
}

/** Remove os itens marcados como ocultos no editor. */
function withoutHidden(section: StorefrontProSection): StorefrontProSection {
  switch (section.type) {
    case "hero":
      return { ...section, slides: section.slides.filter((x) => !x.hidden) };
    case "category-banners":
      return { ...section, banners: section.banners.filter((x) => !x.hidden) };
    case "features":
    case "testimonials":
      return { ...section, items: section.items.filter((x) => !x.hidden) } as StorefrontProSection;
    case "ticker":
      return { ...section, items: section.items.filter((x) => x.trim()) };
    case "featured-with-sidebar":
      return {
        ...section,
        tabs: section.tabs.filter((t) => t.productIds.length),
        wideBanner: section.wideBanner && !section.wideBanner.hidden ? section.wideBanner : null,
        sidebar: { ...section.sidebar, verticalBanner: section.sidebar.verticalBanner && !section.sidebar.verticalBanner.hidden ? section.sidebar.verticalBanner : null },
      };
    default:
      return section;
  }
}

function SectionRenderer({ section: original }: { section: StorefrontProSection }) {
  const section = withoutHidden(original);
  const inner = (() => {
    switch (section.type) {
      case "hero":
        return <HeroSection section={section} />;
      case "ticker":
        return <TickerSection section={section} />;
      case "category-banners":
        return <CategoryBannersSection section={section} />;
      case "featured-with-sidebar":
        return <FeaturedWithSidebarSection section={section} />;
      case "features":
        return <FeaturesSection section={section} />;
      case "product-carousel":
        return <ProductCarouselSection section={section} />;
      case "testimonials":
        return <TestimonialsSection section={section} />;
    }
  })();
  // Carrossel principal e faixa de avisos ocupam a largura toda da caixa.
  if (section.type === "hero" || section.type === "ticker") return inner;
  return <div className="mt-10 px-4 sm:mt-14 sm:px-8 lg:px-12">{inner}</div>;
}

/* ---------------- Cabeçalho ---------------- */

function Logo({ config }: { config: StorefrontProConfig }) {
  const { setView } = useStore();
  return (
    <a href="#" onClick={(e) => { e.preventDefault(); setView("store"); }} className="flex items-center gap-2" aria-label={config.storeName}>
      {config.logoImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={config.logoImage} alt={config.storeName} className="h-10 w-auto max-w-[180px] object-contain" />
      ) : (
        <>
          {config.logoMark && <span className="grid size-10 place-items-center rounded-xl bg-[var(--sp-primary)] text-lg font-black text-[var(--sp-primary-text)] shadow-sm">{config.logoMark}</span>}
          <span className="leading-none">
            <span className="block text-xl font-black tracking-[0.12em] text-[var(--sp-heading)]">{config.logoText}</span>
            {config.logoSubtitle && <span className="block text-[9px] font-semibold uppercase tracking-[0.35em] text-gray-400">{config.logoSubtitle}</span>}
          </span>
        </>
      )}
    </a>
  );
}

function SearchBox({ placeholder }: { placeholder: string }) {
  const { products, openProduct, openCatalog } = useStore();
  const [query, setQuery] = useState("");
  const submit = () => {
    if (!query.trim()) return;
    setOpen(false);
    openCatalog({ query: query.trim() });
  };
  const [open, setOpen] = useState(false);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return [...products.values()].filter((p) => `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)).slice(0, 5);
  }, [query, products]);

  return (
    <div className="relative w-full">
      <div className="flex items-center rounded-[var(--sp-radius)] border border-gray-200 bg-gray-50 transition focus-within:border-[var(--sp-primary)] focus-within:bg-white">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={placeholder}
          className="w-full bg-transparent px-4 py-2.5 text-sm text-gray-800 outline-none placeholder:text-gray-400"
          aria-label="Buscar produtos"
        />
        <button type="button" aria-label="Buscar" onClick={submit} className="m-1 grid size-9 shrink-0 place-items-center rounded-[calc(var(--sp-radius)-3px)] bg-[var(--sp-primary)] text-[var(--sp-primary-text)]">
          <Search className="size-4" />
        </button>
      </div>
      {open && query.trim().length >= 2 && (
        <div className={`absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[var(--sp-radius)] border border-gray-100 bg-white shadow-xl ${styles.dropIn}`}>
          {results.length === 0 ? (
            <p className="p-4 text-sm text-gray-500">Nenhum produto encontrado.</p>
          ) : (
            results.map((p) => (
              <button key={p.id} type="button" onMouseDown={() => openProduct(p.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-50">
                <span className="size-11 shrink-0 rounded-md bg-gray-50"><ProductImage product={p} className="size-full p-1" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-gray-800">{p.name}</span>
                  <span className="text-xs text-gray-400">{p.category}</span>
                </span>
                <span className="text-sm font-semibold text-[var(--sp-primary)]">{p.priceLabel ?? formatBRL(p.priceCents)}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function HeaderIcons({ header }: { header: StorefrontProConfig["header"] }) {
  const { cartCount, cartTotalCents, setCartOpen, wishlist } = useStore();
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {header.account && (
        <a href="#" aria-label="Minha conta" className="hidden size-10 place-items-center rounded-full text-gray-600 transition hover:bg-gray-100 sm:grid">
          <User className="size-5" />
        </a>
      )}
      {header.wishlist && (
        <a href="#" aria-label="Favoritos" className="relative hidden size-10 place-items-center rounded-full text-gray-600 transition hover:bg-gray-100 sm:grid">
          <Heart className="size-5" />
          <span className="absolute right-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-[var(--sp-primary)] text-[10px] font-semibold text-[var(--sp-primary-text)]">{wishlist.size}</span>
        </a>
      )}
      {header.cart && <button type="button" onClick={() => setCartOpen(true)} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 transition hover:bg-gray-100 sm:pr-3" aria-label="Abrir carrinho">
        <span className="relative grid size-10 place-items-center text-gray-700">
          <ShoppingBag className="size-5" />
          <span className="absolute right-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-[var(--sp-primary)] text-[10px] font-semibold text-[var(--sp-primary-text)]">{cartCount}</span>
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-[11px] text-gray-400">Carrinho</span>
          <span className="block text-sm font-semibold text-[var(--sp-heading)]">{formatBRL(cartTotalCents)}</span>
        </span>
      </button>}
    </div>
  );
}

function Header({ config }: { config: StorefrontProConfig }) {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 160);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const h = config.header;
  return (
    <Editable target="header" label="cabeçalho">
      {config.topBar.enabled && (
        <div className="px-4 py-2 text-center text-[12px] font-semibold tracking-wide" style={{ background: config.topBar.background, color: config.topBar.color }}>
          {config.topBar.text}
        </div>
      )}
      <header className={`${h.sticky ? "sticky" : "relative"} top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur transition-shadow ${stuck ? "shadow-[0_6px_24px_-12px_rgba(15,23,42,0.25)]" : ""}`}>
        <div className="flex items-center gap-3 px-4 py-3 sm:px-8 lg:gap-8 lg:px-12 lg:py-4">
          <button type="button" aria-label="Abrir menu" onClick={() => setMobileMenu(true)} className="grid size-10 place-items-center rounded-full text-gray-700 hover:bg-gray-100 lg:hidden">
            <Menu className="size-5" />
          </button>
          <div className="flex-1 lg:flex-none">
            <div className="flex justify-center lg:block"><Logo config={config} /></div>
          </div>
          <div className="hidden max-w-xl flex-1 lg:block">
            {h.search && <SearchBox placeholder={config.searchPlaceholder} />}
          </div>
          <HeaderIcons header={h} />
        </div>
        {h.search && (
          <div className="px-4 pb-3 lg:hidden">
            <SearchBox placeholder={config.searchPlaceholder} />
          </div>
        )}
        <MegaMenu config={config} />
      </header>
      {mobileMenu && <MobileMenu config={config} onClose={() => setMobileMenu(false)} />}
    </Editable>
  );
}

function MegaMenu({ config }: { config: StorefrontProConfig }) {
  const { recentlyViewed, products, openProduct, view, navigate } = useStore();
  const go = (href: string) => {
    setOpen(null);
    navigate(href);
  };
  const activeFor = (href: string) => {
    const t = parseStoreLink(href).kind;
    return (t === "home" && view === "store") || (t === "catalog" && view === "catalog");
  };
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const openNow = (id: string | null) => {
    if (timer.current) window.clearTimeout(timer.current);
    setOpen(id);
  };
  const closeSoon = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(null), 120);
  };

  return (
    <nav className="relative hidden border-t border-gray-100 px-12 lg:block" onMouseLeave={closeSoon}>
      <ul className="flex items-center gap-1">
        {visibleMenu(config.menu).map((item) => {
          const hasSub = Boolean(item.columns?.length);
          return (
            <li key={item.id} className="relative" onMouseEnter={() => openNow(hasSub ? item.id : null)}>
              <a
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  go(item.href);
                }}
                className={`flex items-center gap-1 px-3 py-3.5 text-[13px] font-medium transition hover:text-[var(--sp-primary)] ${activeFor(item.href) || open === item.id ? "text-[var(--sp-primary)]" : "text-gray-700"}`}
              >
                {item.label}
                {hasSub && <ChevronDown className={`size-3.5 transition ${open === item.id ? "rotate-180" : ""}`} />}
              </a>
              {hasSub && open === item.id && (
                <div className={`absolute left-0 top-full z-50 flex gap-8 rounded-b-[var(--sp-radius)] border border-gray-100 bg-white p-6 shadow-2xl ${styles.dropIn}`} onMouseEnter={() => openNow(item.id)}>
                  {item.columns!.map((col) => (
                    <div key={col.title} className="min-w-[160px]">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--sp-heading)]">{col.title}</p>
                      <ul className="space-y-2">
                        {col.links.map((link) => (
                          <li key={link.label}>
                            <a href={link.href} onClick={(e) => { e.preventDefault(); go(link.href); }} className="text-[13px] text-gray-500 transition hover:pl-1 hover:text-[var(--sp-primary)]">{link.label}</a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {item.promo && (
                    <a href={item.promo.href} onClick={(e) => { e.preventDefault(); go(item.promo!.href); }} className="group relative block w-56 overflow-hidden rounded-[var(--sp-radius)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.promo.image} alt="" className="h-40 w-full object-cover transition duration-500 group-hover:scale-105" />
                      <span className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                      <span className="absolute inset-x-4 bottom-4 text-sm font-semibold text-white">{item.promo.title}</span>
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {config.header.recentlyViewed && <li className="relative ml-auto" onMouseEnter={() => openNow("recent")}>
          <span className="flex cursor-default items-center gap-1.5 px-3 py-3.5 text-[13px] font-medium text-gray-700">
            <Clock className="size-3.5" /> Vistos recentemente <ChevronDown className="size-3.5" />
          </span>
          {open === "recent" && (
            <div className={`absolute right-0 top-full z-50 w-[420px] rounded-b-[var(--sp-radius)] border border-gray-100 bg-white p-4 shadow-2xl ${styles.dropIn}`} onMouseEnter={() => openNow("recent")}>
              <div className="grid grid-cols-3 gap-3">
                {recentlyViewed.map((id) => products.get(id)).filter(Boolean).slice(0, 6).map((p) => (
                  <button key={p!.id} type="button" onClick={() => { setOpen(null); openProduct(p!.id); }} className="text-center">
                    <div className="aspect-square rounded-md bg-gray-50 transition hover:bg-gray-100"><ProductImage product={p!} className="size-full p-2" /></div>
                    <p className="mt-1 line-clamp-1 text-[11px] text-gray-600">{p!.name}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </li>}
      </ul>
    </nav>
  );
}

function MobileMenu({ config, onClose }: { config: StorefrontProConfig; onClose: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const { navigate } = useStore();
  const go = (href: string) => {
    onClose();
    navigate(href);
  };
  return (
    <div className="fixed inset-0 z-[60] lg:hidden">
      <button type="button" aria-label="Fechar menu" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-4">
          <Logo config={config} />
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-9 place-items-center rounded-full hover:bg-gray-100"><X className="size-5" /></button>
        </div>
        <ul className="flex-1 overflow-y-auto p-2">
          {visibleMenu(config.menu).map((item) => (
            <li key={item.id} className="border-b border-gray-50">
              <div className="flex items-center">
                <a href={item.href} onClick={(e) => { e.preventDefault(); go(item.href); }} className="flex-1 px-3 py-3 text-[15px] font-medium text-gray-800">{item.label}</a>
                {item.columns?.length ? (
                  <button type="button" aria-label={`Abrir ${item.label}`} onClick={() => setExpanded(expanded === item.id ? null : item.id)} className="grid size-10 place-items-center text-gray-500">
                    <ChevronDown className={`size-4 transition ${expanded === item.id ? "rotate-180" : ""}`} />
                  </button>
                ) : null}
              </div>
              {expanded === item.id && (
                <div className="space-y-3 px-5 pb-4">
                  {item.columns!.map((col) => (
                    <div key={col.title}>
                      <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{col.title}</p>
                      {col.links.map((l) => <a key={l.label} href={l.href} onClick={(e) => { e.preventDefault(); go(l.href); }} className="block py-1.5 text-sm text-gray-600">{l.label}</a>)}
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------------- Carrinho lateral e aviso ---------------- */

function MiniCartDrawer({ config }: { config: StorefrontProConfig }) {
  const { cart, cartOpen, setCartOpen, setQuantity, cartTotalCents, setView, live } = useStore();
  const freeShippingCents = config.freeShippingCents;
  // Na loja real o frete é calculado no checkout, então a barra de frete grátis fica só na demonstração.
  const showBar = !live && config.pages.cart.freeShippingBar && freeShippingCents > 0;
  const missing = Math.max(0, freeShippingCents - cartTotalCents);
  const progress = freeShippingCents > 0 ? Math.min(100, (cartTotalCents / freeShippingCents) * 100) : 100;

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCartOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartOpen, setCartOpen]);

  return (
    <div className={`fixed inset-0 z-[70] ${cartOpen ? "" : "pointer-events-none"}`} aria-hidden={!cartOpen}>
      <button type="button" aria-label="Fechar carrinho" tabIndex={cartOpen ? 0 : -1} onClick={() => setCartOpen(false)} className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${cartOpen ? "opacity-100" : "opacity-0"}`} />
      <aside className={`absolute inset-y-0 right-0 flex w-full max-w-[400px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${cartOpen ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="text-base font-semibold text-[var(--sp-heading)]">Seu carrinho</h2>
          <button type="button" onClick={() => setCartOpen(false)} aria-label="Fechar" className="grid size-9 place-items-center rounded-full hover:bg-gray-100"><X className="size-5" /></button>
        </div>

        {showBar && <div className="border-b border-gray-100 px-5 py-3">
          <p className="flex items-center gap-2 text-[13px] text-gray-600">
            <Truck className="size-4 text-[var(--sp-primary)]" />
            {missing > 0 ? <>Faltam <strong className="text-[var(--sp-heading)]">{formatBRL(missing)}</strong> para frete grátis</> : <strong className="text-emerald-600">Você ganhou frete grátis!</strong>}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full transition-all duration-500 ${missing > 0 ? "bg-[var(--sp-primary)]" : "bg-emerald-500"}`} style={{ width: `${progress}%` }} />
          </div>
        </div>}

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-gray-50 text-gray-300"><ShoppingBag className="size-8" /></span>
            <p className="text-sm text-gray-500">Seu carrinho está vazio.</p>
            <button type="button" onClick={() => setCartOpen(false)} className="text-sm font-semibold text-[var(--sp-primary)]">Continuar comprando</button>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-gray-100 overflow-y-auto px-5">
            {cart.map((line) => { const { product, quantity } = line; const summary = cartLineSummary(line); return (
              <li key={product.id} className="flex gap-3 py-4">
                <span className="size-20 shrink-0 rounded-md bg-gray-50"><ProductImage product={product} className="size-full p-1.5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex gap-2">
                    <p className="line-clamp-2 flex-1 text-[13px] leading-5 text-[var(--sp-heading)]">{product.name}</p>
                    <button type="button" aria-label="Remover" onClick={() => setQuantity(product.id, 0)} className="h-fit text-gray-300 transition hover:text-[var(--sp-primary)]"><Trash2 className="size-4" /></button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center rounded-full border border-gray-200">
                      <button type="button" aria-label="Diminuir" onClick={() => setQuantity(product.id, quantity - 1)} className="grid size-7 place-items-center text-gray-500 hover:text-gray-900"><Minus className="size-3.5" /></button>
                      <span className="w-6 text-center text-sm tabular-nums">{quantity}</span>
                      <button type="button" aria-label="Aumentar" onClick={() => setQuantity(product.id, quantity + 1)} className="grid size-7 place-items-center text-gray-500 hover:text-gray-900"><Plus className="size-3.5" /></button>
                    </div>
                    <span className="text-sm font-semibold text-[var(--sp-primary)]">{formatBRL(cartLineCents(line))}</span>
                  </div>
                  {summary.length ? <ul className="mt-2 space-y-1 text-[11px] leading-4 text-gray-500">{summary.map((row, index) => <li key={index}>{row}</li>)}</ul> : null}
                </div>
              </li>
            ); })}
          </ul>
        )}

        {cart.length > 0 && (
          <div className="space-y-3 border-t border-gray-100 bg-gray-50/60 p-5">
            <div className="flex justify-between text-sm"><span className="text-gray-500">Subtotal</span><span className="text-lg font-semibold text-[var(--sp-heading)]">{formatBRL(cartTotalCents)}</span></div>
            {config.pages.cart.note && <p className="text-xs text-gray-400">{config.pages.cart.note}</p>}
            <button type="button" onClick={() => setView("checkout")} className="w-full rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-3 text-sm font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110">Finalizar compra</button>
            <button type="button" onClick={() => setCartOpen(false)} className="w-full rounded-[var(--sp-radius)] border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 transition hover:border-gray-300">Continuar comprando</button>
          </div>
        )}
      </aside>
    </div>
  );
}

function AddedToast() {
  const { toast, dismissToast, setCartOpen, setView } = useStore();
  if (!toast) return null;
  return (
    <div key={toast.id} className={`fixed bottom-20 left-1/2 z-[65] flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-[var(--sp-radius)] bg-gray-900 p-3 text-white shadow-2xl lg:bottom-6 ${styles.toastIn}`} role="status">
      <span className="size-12 shrink-0 rounded-md bg-white/10"><ProductImage product={toast.product} className="size-full p-1" /></span>
      <p className="min-w-0 flex-1 text-[13px] leading-5"><span className="line-clamp-1 font-semibold">{toast.product.name}</span><span className="text-white/70">foi adicionado ao carrinho</span></p>
      <button type="button" onClick={() => { dismissToast(); setCartOpen(true); }} className="shrink-0 rounded-md border border-white/25 px-3 py-2 text-xs font-semibold text-white">Ver carrinho</button>
      <button type="button" onClick={() => { dismissToast(); setView("checkout"); }} className="shrink-0 rounded-md bg-[var(--sp-primary)] px-3 py-2 text-xs font-semibold text-[var(--sp-primary-text)]">Checkout</button>
    </div>
  );
}

/* ---------------- Flutuantes e rodapé ---------------- */

function waHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}` : "#";
}

function WhatsAppFloat({ config }: { config: StorefrontProConfig["whatsapp"] }) {
  return (
    // Um só botão de atendimento: quando o assistente do agente está na tela, ele substitui este.
    <div className={`fixed bottom-20 left-4 z-50 flex items-end gap-2 transition-[bottom] duration-300 lg:bottom-6 [html[data-sp-sticky]_&]:bottom-36 lg:[html[data-sp-sticky]_&]:bottom-24 [html[data-commerce-agent]_&]:hidden ${styles.waEnter}`} style={{ ["--sp-wa-cycle" as string]: `${config.bubbleEverySeconds}s` }}>
      <a href={waHref(config.phone)} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (!config.phone.replace(/\D/g, "")) e.preventDefault(); }} className={`relative isolate grid size-14 place-items-center rounded-full bg-[#25d366] text-white shadow-lg ${styles.waPulse}`} aria-label={`Falar com ${config.agentName} no WhatsApp`}>
        <svg viewBox="0 0 24 24" className="size-7 fill-current" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
      </a>
      <div className={`mb-2 rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 shadow-xl ring-1 ring-black/5 ${styles.waBubble}`}>
        <p className="text-[13px] font-semibold text-gray-900">{config.greeting}</p>
        <p className="text-xs text-gray-500">Fale com {config.agentName} agora</p>
      </div>
    </div>
  );
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 700);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      aria-label="Voltar ao topo"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`fixed bottom-20 right-4 z-50 grid size-11 place-items-center rounded-full bg-[var(--sp-heading)] text-white shadow-lg transition-all lg:bottom-6 [html[data-sp-sticky]_&]:bottom-36 lg:[html[data-sp-sticky]_&]:bottom-24 ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
    >
      <ArrowUp className="size-5" />
    </button>
  );
}

function MobileBottomBar({ config }: { config: StorefrontProConfig }) {
  const { cartCount, setCartOpen, wishlist, setView, openCatalog } = useStore();
  const items = [
    { label: "Início", icon: Home, badge: 0, onClick: () => setView("store") },
    ...(config.pages.catalog.enabled ? [{ label: "Loja", icon: LayoutGrid, badge: 0, onClick: () => openCatalog() }] : []),
    ...(config.header.wishlist ? [{ label: "Favoritos", icon: Heart, badge: wishlist.size }] : []),
    ...(config.header.cart ? [{ label: "Carrinho", icon: ShoppingBag, badge: cartCount, onClick: () => setCartOpen(true) }] : []),
    ...(config.header.account ? [{ label: "Conta", icon: User, badge: 0 }] : []),
  ];
  return (
    <nav style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }} className="fixed inset-x-0 bottom-0 z-50 grid border-t border-gray-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {items.map(({ label, icon: Icon, badge, onClick }) => (
        <button key={label} type="button" onClick={onClick} className="relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-gray-500">
          <span className="relative">
            <Icon className="size-5" />
            {badge > 0 && <span className="absolute -right-2 -top-1.5 grid size-4 place-items-center rounded-full bg-[var(--sp-primary)] text-[9px] font-semibold text-[var(--sp-primary-text)]">{badge}</span>}
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}

const contactIcons = { whatsapp: MessageCircle, phone: Phone, email: Mail, address: MapPin, hours: Clock, text: Info } as const;

function contactHref(c: StorefrontProFooterContact) {
  const digits = c.value.replace(/\D/g, "");
  if (c.type === "whatsapp" && digits) return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
  if (c.type === "phone" && digits) return `tel:+${digits.length <= 11 ? `55${digits}` : digits}`;
  if (c.type === "email" && c.value.includes("@")) return `mailto:${c.value.trim()}`;
  return null;
}

function Footer({ config }: { config: StorefrontProConfig }) {
  const { navigate } = useStore();
  const f = config.footer;
  const contacts = f.contacts.filter((c) => !c.hidden && c.value.trim());
  const socials = f.socials.filter((s) => !s.hidden && s.url.trim());
  const columns = f.columns.filter((c) => !c.hidden).map((c) => ({ ...c, links: c.links.filter((l) => !l.hidden) })).filter((c) => c.links.length);
  const showBrand = f.showLogo || f.about || f.newsletter.enabled || socials.length > 0;
  const blocks = (showBrand ? 1 : 0) + columns.length + (contacts.length ? 1 : 0);
  const open = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    const t = parseStoreLink(href).kind;
    if (t === "external") return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <footer className="border-t border-gray-100" style={{ background: f.background }}>
      {blocks > 0 && (
        <div className={`grid gap-8 px-4 py-12 sm:grid-cols-2 sm:px-8 lg:px-12 ${blocks >= 4 ? "lg:grid-cols-[1.3fr_repeat(3,1fr)]" : blocks === 3 ? "lg:grid-cols-[1.3fr_1fr_1fr]" : ""}`}>
          {showBrand && (
            <div>
              {f.showLogo && <Logo config={config} />}
              {f.about && <p className={`${f.showLogo ? "mt-4" : ""} max-w-xs text-sm leading-6 text-gray-500`}>{f.about}</p>}
              {f.newsletter.enabled && (
                <div className="mt-5 max-w-xs">
                  {f.newsletter.title && <p className="mb-2 text-xs font-semibold text-[var(--sp-heading)]">{f.newsletter.title}</p>}
                  <form className="flex overflow-hidden rounded-[var(--sp-radius)] border border-gray-200 bg-white" onSubmit={(e) => e.preventDefault()}>
                    <input type="email" placeholder={f.newsletter.placeholder} className="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none" aria-label={f.newsletter.placeholder || "E-mail"} />
                    <button type="submit" className="bg-[var(--sp-primary)] px-4 text-xs font-semibold text-[var(--sp-primary-text)]">{f.newsletter.buttonLabel}</button>
                  </form>
                </div>
              )}
              {socials.length > 0 && (
                <div className="mt-5 flex gap-2">
                  {socials.map((s) => (
                    <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={socialLabels[s.network]} className="grid size-9 place-items-center rounded-full border border-gray-200 bg-white text-gray-600 transition hover:border-[var(--sp-primary)] hover:text-[var(--sp-primary)]">
                      <SocialIcon network={s.network} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
          {columns.map((col, i) => (
            <div key={`${col.title}-${i}`}>
              <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--sp-heading)]">{col.title}</p>
              <ul className="space-y-2.5">
                {col.links.map((l, j) => <li key={`${l.label}-${j}`}><a href={l.href} onClick={(e) => open(e, l.href)} className="text-sm text-gray-500 transition hover:text-[var(--sp-primary)]">{l.label}</a></li>)}
              </ul>
            </div>
          ))}
          {contacts.length > 0 && (
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--sp-heading)]">{f.contactsTitle}</p>
              <ul className="space-y-3">
                {contacts.map((c) => {
                  const Icon = contactIcons[c.type] ?? Info;
                  const href = contactHref(c);
                  const body = (
                    <>
                      <Icon className="mt-0.5 size-4 shrink-0 text-[var(--sp-primary)]" />
                      <span><span className="block text-[11px] uppercase tracking-wide text-gray-400">{c.label}</span>{c.value}</span>
                    </>
                  );
                  return (
                    <li key={c.id}>
                      {href ? (
                        <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="flex gap-2.5 text-sm text-gray-600 transition hover:text-[var(--sp-primary)]">{body}</a>
                      ) : (
                        <p className="flex gap-2.5 text-sm text-gray-600">{body}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-200/70 px-4 py-5 sm:flex-row sm:px-8 lg:px-12">
        <div className="text-center sm:text-left">
          {f.copyright && <p className="text-xs text-gray-400">{f.copyright}</p>}
          {f.legalText && <p className="mt-0.5 text-[11px] text-gray-400">{f.legalText}</p>}
        </div>
        {f.showPaymentBadges && f.paymentBadges.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {f.paymentBadges.map((b) => <span key={b} className="rounded border border-gray-200 bg-white px-2 py-1 text-[10px] font-semibold text-gray-600">{b}</span>)}
          </div>
        )}
      </div>
    </footer>
  );
}

const socialLabels: Record<StorefrontProSocial["network"], string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  pinterest: "Pinterest",
};

export function SocialIcon({ network, className = "size-4" }: { network: StorefrontProSocial["network"]; className?: string }) {
  const common = { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (network) {
    case "instagram":
      return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" /></svg>;
    case "facebook":
      return <svg {...common}><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8.5a.5.5 0 0 1 .5-.5Z" /></svg>;
    case "tiktok":
      return <svg {...common}><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" /><path d="M14 3c.5 2.5 2.3 4.2 5 4.5" /></svg>;
    case "youtube":
      return <svg {...common}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="m10 9 5 3-5 3Z" fill="currentColor" /></svg>;
    case "x":
      return <svg {...common}><path d="M4 4l16 16M20 4 4 20" /></svg>;
    case "linkedin":
      return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" /></svg>;
    case "pinterest":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M11 8.5c3-1 5 .5 5 2.8 0 2.4-1.7 4-3.6 3.4M11.5 10l-2.5 11" /></svg>;
  }
}

function visibleMenu(menu: StorefrontProConfig["menu"]) {
  return menu
    .filter((item) => !item.hidden)
    .map((item) => ({
      ...item,
      columns: item.columns
        ?.filter((c) => !c.hidden)
        .map((c) => ({ ...c, links: c.links.filter((l) => !l.hidden) }))
        .filter((c) => c.links.length),
    }));
}
