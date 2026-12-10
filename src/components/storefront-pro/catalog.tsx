"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Heart, LayoutGrid, List, Search, ShoppingBag, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import { ProductImage } from "./product-art";
import { Price, ProductCard, Stars, discountPercent } from "./product-card";
import { formatBRL, normalizeText, useStore } from "./store-state";
import styles from "./storefront-pro.module.css";

// Página da loja com filtros, ordenação, grade/lista e paginação.

type Sort = "relevance" | "price-asc" | "price-desc" | "best-sellers" | "rating" | "discount";

const sortLabels: Record<Sort, string> = {
  relevance: "Mais relevantes",
  "best-sellers": "Mais vendidos",
  "price-asc": "Menor preço",
  "price-desc": "Maior preço",
  rating: "Melhor avaliados",
  discount: "Maiores descontos",
};


type Filters = {
  categories: string[];
  brands: string[];
  minCents: number;
  maxCents: number;
  minRating: number;
  onSale: boolean;
  query: string;
};

export function CatalogPage({ config }: { config: StorefrontProConfig }) {
  const { products, catalogPreset, setView } = useStore();
  const opts = config.pages.catalog;
  const PAGE_SIZE = opts.pageSize;
  const show = opts.filters;
  const hasFilters = opts.sidebar !== "none" && Object.values(show).some(Boolean);
  const all = useMemo(() => [...products.values()], [products]);
  const priceBounds = useMemo(() => {
    const prices = all.map((p) => p.priceCents);
    if (!prices.length) return { min: 0, max: 0 };
    return { min: Math.floor(Math.min(...prices) / 1000) * 1000, max: Math.ceil(Math.max(...prices) / 1000) * 1000 };
  }, [all]);
  const categories = useMemo(() => [...new Set(all.map((p) => p.category))].sort(), [all]);
  const brands = useMemo(() => [...new Set(all.map((p) => p.brand).filter(Boolean))].sort(), [all]);

  const initialFilters = (): Filters => ({
    categories: catalogPreset.category ? [catalogPreset.category] : [],
    brands: catalogPreset.brand ? [catalogPreset.brand] : [],
    minCents: priceBounds.min,
    maxCents: priceBounds.max,
    minRating: 0,
    onSale: Boolean(catalogPreset.onSale),
    query: catalogPreset.query ?? "",
  });

  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [presetKey, setPresetKey] = useState(catalogPreset.key);
  const [sort, setSort] = useState<Sort>("relevance");
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [drawer, setDrawer] = useState(false);

  // Novo atalho (menu, banner) reaplica os filtros.
  if (presetKey !== catalogPreset.key) {
    setPresetKey(catalogPreset.key);
    setFilters(initialFilters());
    setPage(1);
  }

  const update = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const toggle = (key: "categories" | "brands", value: string) =>
    update({ [key]: filters[key].includes(value) ? filters[key].filter((v) => v !== value) : [...filters[key], value] });

  const matches = (p: StorefrontProProduct, f: Filters, ignore?: "categories" | "brands") =>
    (ignore === "categories" || f.categories.length === 0 || f.categories.includes(p.category)) &&
    (ignore === "brands" || f.brands.length === 0 || f.brands.includes(p.brand)) &&
    p.priceCents >= f.minCents &&
    p.priceCents <= f.maxCents &&
    p.rating >= f.minRating &&
    (!f.onSale || discountPercent(p) !== null) &&
    (!f.query.trim() || normalizeText(`${p.name} ${p.brand} ${p.category}`).includes(normalizeText(f.query.trim())));

  const results = useMemo(() => {
    const list = all.filter((p) => matches(p, filters));
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.priceCents - b.priceCents);
    if (sort === "price-desc") sorted.sort((a, b) => b.priceCents - a.priceCents);
    if (sort === "best-sellers") sorted.sort((a, b) => b.reviews - a.reviews);
    if (sort === "rating") sorted.sort((a, b) => b.rating - a.rating);
    if (sort === "discount") sorted.sort((a, b) => (discountPercent(b) ?? 0) - (discountPercent(a) ?? 0));
    return sorted;
  }, [all, filters, sort]);

  const countBy = (key: "categories" | "brands", value: string) =>
    all.filter((p) => matches(p, filters, key) && (key === "categories" ? p.category === value : p.brand === value)).length;

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const visible = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const chips: Array<{ label: string; clear: () => void }> = [
    ...filters.categories.map((c) => ({ label: c, clear: () => toggle("categories", c) })),
    ...filters.brands.map((b) => ({ label: b, clear: () => toggle("brands", b) })),
    ...(filters.minCents > priceBounds.min || filters.maxCents < priceBounds.max
      ? [{ label: `${formatBRL(filters.minCents)} – ${formatBRL(filters.maxCents)}`, clear: () => update({ minCents: priceBounds.min, maxCents: priceBounds.max }) }]
      : []),
    ...(filters.minRating ? [{ label: `${filters.minRating}★ ou mais`, clear: () => update({ minRating: 0 }) }] : []),
    ...(filters.onSale ? [{ label: "Em promoção", clear: () => update({ onSale: false }) }] : []),
    ...(filters.query ? [{ label: `“${filters.query}”`, clear: () => update({ query: "" }) }] : []),
  ];
  const clearAll = () => update({ categories: [], brands: [], minCents: priceBounds.min, maxCents: priceBounds.max, minRating: 0, onSale: false, query: "" });

  const title = filters.categories.length === 1 ? filters.categories[0] : filters.brands.length === 1 ? filters.brands[0] : filters.onSale ? "Ofertas" : opts.title || "Loja";

  const filterPanel = (
    <div className="space-y-1">
      {show.search && (
      <FilterGroup title="Buscar nesta lista">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-300" />
          <input value={filters.query} onChange={(e) => update({ query: e.target.value })} placeholder="Nome, marca…" className="w-full rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[var(--sp-primary)]" />
        </div>
      </FilterGroup>
      )}

      {show.categories && (
      <FilterGroup title="Categorias">
        <ul className="space-y-1">
          {categories.map((c) => {
            const count = countBy("categories", c);
            const active = filters.categories.includes(c);
            return (
              <li key={c}>
                <button type="button" onClick={() => toggle("categories", c)} disabled={!count && !active} className={`flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left text-sm transition disabled:opacity-40 ${active ? "text-[var(--sp-heading)]" : "text-gray-600 hover:text-gray-900"}`}>
                  <Check active={active} />
                  <span className={`flex-1 ${active ? "font-semibold" : ""}`}>{c}</span>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </FilterGroup>
      )}

      {show.price && (
      <FilterGroup title="Faixa de preço">
        <PriceRange
          min={priceBounds.min}
          max={priceBounds.max}
          valueMin={filters.minCents}
          valueMax={filters.maxCents}
          onChange={(minCents, maxCents) => update({ minCents, maxCents })}
        />
      </FilterGroup>
      )}

      {show.brands && (
      <FilterGroup title="Marcas">
        <ul className="space-y-1">
          {brands.map((b) => {
            const count = countBy("brands", b);
            const active = filters.brands.includes(b);
            return (
              <li key={b}>
                <button type="button" onClick={() => toggle("brands", b)} disabled={!count && !active} className={`flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left text-sm transition disabled:opacity-40 ${active ? "text-[var(--sp-heading)]" : "text-gray-600 hover:text-gray-900"}`}>
                  <Check active={active} />
                  <span className={`flex-1 ${active ? "font-semibold" : ""}`}>{b}</span>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </FilterGroup>
      )}

      {show.rating && (
      <FilterGroup title="Avaliação">
        <div className="space-y-1">
          {[4.5, 4, 0].map((r) => (
            <button key={r} type="button" onClick={() => update({ minRating: r })} className={`flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-sm ${filters.minRating === r ? "font-semibold text-[var(--sp-heading)]" : "text-gray-600"}`}>
              <span className={`grid size-4 place-items-center rounded-full border-2 ${filters.minRating === r ? "border-[var(--sp-primary)]" : "border-gray-300"}`}>{filters.minRating === r && <span className="size-1.5 rounded-full bg-[var(--sp-primary)]" />}</span>
              {r ? (<><Stars rating={r} size="xs" /> {r.toLocaleString("pt-BR")} ou mais</>) : "Todas"}
            </button>
          ))}
        </div>
      </FilterGroup>
      )}

      {show.sale && (
      <FilterGroup title="Ofertas" last>
        <label className="flex cursor-pointer items-center justify-between gap-3 px-1.5 py-1 text-sm text-gray-700">
          Só produtos em promoção
          <button type="button" role="switch" aria-checked={filters.onSale} onClick={() => update({ onSale: !filters.onSale })} className={`relative h-6 w-11 rounded-full transition ${filters.onSale ? "bg-[var(--sp-primary)]" : "bg-gray-200"}`}>
            <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${filters.onSale ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </label>
      </FilterGroup>
      )}
    </div>
  );

  return (
    <div className="pb-16">
      {/* Topo da página */}
      <section className="relative overflow-hidden bg-gray-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {opts.bannerImage && <img src={opts.bannerImage} alt="" className="absolute inset-0 size-full object-cover opacity-40" />}
        <div className="absolute inset-0 bg-gradient-to-r from-gray-950/80 to-gray-900/20" />
        <div className="relative px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
          <nav className="flex items-center gap-1.5 text-xs text-white/60">
            <button type="button" onClick={() => setView("store")} className="hover:text-white">Início</button>
            <ChevronRight className="size-3" />
            <span className="text-white/90">{title}</span>
          </nav>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h1>
          <p className="mt-1.5 text-sm text-white/70">{results.length} {results.length === 1 ? "produto encontrado" : "produtos encontrados"}</p>
        </div>
      </section>

      {/* Atalhos de categoria */}
      {opts.quickCategories && <div className="flex gap-2 overflow-x-auto border-b border-gray-100 px-4 py-3 [scrollbar-width:none] sm:px-8 lg:px-12">
        <QuickChip active={filters.categories.length === 0} onClick={() => update({ categories: [] })}>Tudo</QuickChip>
        {categories.map((c) => (
          <QuickChip key={c} active={filters.categories.length === 1 && filters.categories[0] === c} onClick={() => update({ categories: [c] })}>{c}</QuickChip>
        ))}
      </div>}

      <div className={`grid gap-8 px-4 pt-6 sm:px-8 lg:px-12 ${!hasFilters ? "" : opts.sidebar === "right" ? "lg:grid-cols-[minmax(0,1fr)_260px]" : "lg:grid-cols-[260px_minmax(0,1fr)]"}`}>
        {hasFilters && <aside className={`hidden lg:block ${opts.sidebar === "right" ? "lg:order-2" : ""}`}>
          <div className="sticky top-36 max-h-[calc(100vh-10rem)] overflow-y-auto pr-1 [scrollbar-width:none]">{filterPanel}</div>
        </aside>}

        <div className="min-w-0">
          {/* Barra de ferramentas */}
          <div className="flex flex-wrap items-center gap-3">
            {hasFilters && <button type="button" onClick={() => setDrawer(true)} className="flex items-center gap-2 rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 px-3.5 py-2.5 text-sm font-medium text-gray-700 lg:hidden">
              <SlidersHorizontal className="size-4" /> Filtros
              {chips.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-[var(--sp-primary)] text-[10px] font-semibold text-[var(--sp-primary-text)]">{chips.length}</span>}
            </button>}
            <p className="hidden text-sm text-gray-500 lg:block">
              Mostrando <strong className="text-gray-800">{visible.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{(page - 1) * PAGE_SIZE + visible.length}</strong> de {results.length}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <label className="relative">
                <span className="sr-only">Ordenar por</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="appearance-none rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 bg-white py-2.5 pl-3.5 pr-9 text-sm text-gray-700 outline-none focus:border-[var(--sp-primary)]">
                  {(Object.keys(sortLabels) as Sort[]).map((s) => <option key={s} value={s}>{sortLabels[s]}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              </label>
              <div className="hidden rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 p-0.5 sm:flex">
                {([["grid", LayoutGrid], ["list", List]] as const).map(([m, Icon]) => (
                  <button key={m} type="button" aria-label={m === "grid" ? "Ver em grade" : "Ver em lista"} onClick={() => setMode(m)} className={`grid size-9 place-items-center rounded-[calc(var(--sp-radius)-4px)] transition ${mode === m ? "bg-[var(--sp-heading)] text-white" : "text-gray-400 hover:text-gray-700"}`}>
                    <Icon className="size-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button key={c.label} type="button" onClick={c.clear} className={`flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--sp-primary)_10%,white)] py-1.5 pl-3 pr-2 text-xs font-medium text-[var(--sp-primary)] ${styles.dropIn}`}>
                  {c.label} <X className="size-3.5" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="px-2 text-xs font-medium text-gray-500 underline-offset-2 hover:underline">Limpar tudo</button>
            </div>
          )}

          {/* Resultados */}
          {visible.length === 0 ? (
            <div className="mt-10 flex flex-col items-center rounded-[var(--sp-radius)] border border-dashed border-gray-200 px-6 py-16 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-gray-50 text-gray-300"><Search className="size-6" /></span>
              <p className="mt-4 font-semibold text-gray-800">Nenhum produto com esses filtros</p>
              <p className="mt-1 text-sm text-gray-500">Tente remover algum filtro ou buscar por outro termo.</p>
              <button type="button" onClick={clearAll} className="mt-5 rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--sp-primary-text)]">Limpar filtros</button>
            </div>
          ) : mode === "grid" ? (
            <div key={`${page}-${sort}`} className={`mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${hasFilters ? "" : "xl:grid-cols-4"} ${styles.dropIn}`}>
              {visible.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <div key={`${page}-${sort}-list`} className={`mt-5 space-y-3 ${styles.dropIn}`}>
              {visible.map((p) => <ProductRow key={p.id} product={p} />)}
            </div>
          )}

          {/* Paginação */}
          {pages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Páginas">
              <PageButton disabled={page === 1} onClick={() => { setPage(page - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} label="Página anterior"><ChevronLeft className="size-4" /></PageButton>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <PageButton key={n} active={n === page} onClick={() => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); }} label={`Página ${n}`}>{n}</PageButton>
              ))}
              <PageButton disabled={page === pages} onClick={() => { setPage(page + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} label="Próxima página"><ChevronRight className="size-4" /></PageButton>
            </nav>
          )}
        </div>
      </div>

      {/* Filtros no celular */}
      <div className={`fixed inset-0 z-[70] lg:hidden ${drawer ? "" : "pointer-events-none"}`} aria-hidden={!drawer}>
        <button type="button" tabIndex={drawer ? 0 : -1} aria-label="Fechar filtros" onClick={() => setDrawer(false)} className={`absolute inset-0 bg-black/40 transition-opacity ${drawer ? "opacity-100" : "opacity-0"}`} />
        <div className={`absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-white shadow-2xl transition-transform duration-300 ${drawer ? "translate-y-0" : "translate-y-full"}`}>
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <p className="font-semibold text-[var(--sp-heading)]">Filtrar produtos</p>
            <button type="button" onClick={() => setDrawer(false)} aria-label="Fechar" className="grid size-9 place-items-center rounded-full hover:bg-gray-100"><X className="size-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-2">{filterPanel}</div>
          <div className="grid grid-cols-[auto_1fr] gap-3 border-t border-gray-100 p-4">
            <button type="button" onClick={clearAll} className="rounded-[var(--sp-radius)] border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700">Limpar</button>
            <button type="button" onClick={() => setDrawer(false)} className="rounded-[var(--sp-radius)] bg-[var(--sp-primary)] py-3 text-sm font-semibold text-[var(--sp-primary-text)]">Ver {results.length} produtos</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children, last }: { title: string; children: ReactNode; last?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={`py-4 ${last ? "" : "border-b border-gray-100"}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="mb-1 flex w-full items-center justify-between text-left">
        <span className="text-[13px] font-semibold uppercase tracking-wider text-[var(--sp-heading)]">{title}</span>
        <ChevronDown className={`size-4 text-gray-400 transition ${open ? "" : "-rotate-90"}`} />
      </button>
      {open && <div className="pt-2">{children}</div>}
    </section>
  );
}

function Check({ active }: { active: boolean }) {
  return (
    <span className={`grid size-[18px] shrink-0 place-items-center rounded-[5px] border-2 transition ${active ? "border-[var(--sp-primary)] bg-[var(--sp-primary)] text-[var(--sp-primary-text)]" : "border-gray-300"}`}>
      {active && <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M2 6.5 4.8 9 10 3" /></svg>}
    </span>
  );
}

function QuickChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-[13px] font-medium transition ${active ? "border-[var(--sp-heading)] bg-[var(--sp-heading)] text-white" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
      {children}
    </button>
  );
}

function PageButton({ children, active, disabled, onClick, label }: { children: ReactNode; active?: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} aria-current={active ? "page" : undefined} disabled={disabled} onClick={onClick} className={`grid size-10 place-items-center rounded-[calc(var(--sp-radius)-2px)] text-sm font-medium transition disabled:opacity-30 ${active ? "bg-[var(--sp-primary)] text-[var(--sp-primary-text)]" : "border border-gray-200 text-gray-600 hover:border-gray-300"}`}>
      {children}
    </button>
  );
}

function PriceRange({ min, max, valueMin, valueMax, onChange }: { min: number; max: number; valueMin: number; valueMax: number; onChange: (a: number, b: number) => void }) {
  const step = 500;
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  const thumb =
    "pointer-events-none absolute inset-x-0 top-0 h-5 w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-[var(--sp-primary)] [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-[var(--sp-primary)] [&::-moz-range-thumb]:bg-white";
  return (
    <div className="px-1.5">
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-2 h-1 rounded-full bg-gray-200" />
        <div className="absolute top-2 h-1 rounded-full bg-[var(--sp-primary)]" style={{ left: `${pct(valueMin)}%`, right: `${100 - pct(valueMax)}%` }} />
        <input type="range" aria-label="Preço mínimo" min={min} max={max} step={step} value={valueMin} onChange={(e) => onChange(Math.min(Number(e.target.value), valueMax - step), valueMax)} className={thumb} />
        <input type="range" aria-label="Preço máximo" min={min} max={max} step={step} value={valueMax} onChange={(e) => onChange(valueMin, Math.max(Number(e.target.value), valueMin + step))} className={thumb} />
      </div>
      <div className="mt-3 flex items-center gap-2 text-sm">
        <span className="flex-1 rounded-md border border-gray-200 px-2.5 py-1.5 text-center text-gray-700">{formatBRL(valueMin)}</span>
        <span className="text-gray-300">—</span>
        <span className="flex-1 rounded-md border border-gray-200 px-2.5 py-1.5 text-center text-gray-700">{formatBRL(valueMax)}</span>
      </div>
    </div>
  );
}

function ProductRow({ product }: { product: StorefrontProProduct }) {
  const { addToCart, openProduct, wishlist, toggleWishlist } = useStore();
  const off = discountPercent(product);
  const liked = wishlist.has(product.id);
  return (
    <article className="group flex gap-4 rounded-[var(--sp-radius)] border border-gray-100 bg-white p-3 transition hover:shadow-[0_12px_32px_-14px_rgba(15,23,42,0.25)] sm:gap-6 sm:p-4">
      <button type="button" onClick={() => openProduct(product.id)} className="relative size-28 shrink-0 overflow-hidden rounded-[calc(var(--sp-radius)-4px)] bg-gradient-to-b from-gray-50 to-gray-100 sm:size-40">
        <ProductImage product={product} className="size-full p-3 transition duration-500 group-hover:scale-105" />
        {off && <span className="absolute left-2 top-2 rounded bg-[var(--sp-primary)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--sp-primary-text)]">-{off}%</span>}
      </button>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{[product.brand, product.category].filter(Boolean).join(" · ")}</p>
        <button type="button" onClick={() => openProduct(product.id)} className="mt-0.5 text-left text-[15px] font-medium leading-snug text-[var(--sp-heading)] hover:text-[var(--sp-primary)]">{product.name}</button>
        <div className="mt-1.5 flex items-center gap-1.5"><Stars rating={product.rating} reviews={product.reviews} size="xs" /></div>
        <p className="mt-2 hidden text-sm leading-6 text-gray-500 md:line-clamp-2">{product.live ? product.description : `Fórmula de alta pureza da ${product.brand}, com laudo por lote, ótima solubilidade e sabor aprovado por quem treina todo dia.`}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
          <div>
            <Price product={product} large />
            {!product.live && <p className="text-[11px] text-gray-500">ou 10x de {formatBRL(product.priceCents / 10)} · <span className="font-medium text-emerald-600">{formatBRL(Math.round(product.priceCents * 0.95))} no Pix</span></p>}
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="Favoritar" onClick={() => toggleWishlist(product.id)} className={`grid size-10 place-items-center rounded-[calc(var(--sp-radius)-2px)] border border-gray-200 ${liked ? "text-[var(--sp-primary)]" : "text-gray-400"}`}>
              <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
            </button>
            <button type="button" onClick={() => addToCart(product)} className="flex items-center gap-2 rounded-[calc(var(--sp-radius)-2px)] bg-[var(--sp-primary)] px-4 text-sm font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110">
              <ShoppingBag className="size-4" /> <span className="hidden sm:inline">{product.purchaseLabel ?? "Adicionar"}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

