"use client";

import { Eye, Heart, ShoppingBag, Star } from "lucide-react";
import type { StorefrontProProduct } from "@/lib/storefront-pro/types";
import { ProductImage } from "./product-art";
import { formatBRL, useStore } from "./store-state";

export function Stars({ rating, reviews, size = "sm" }: { rating: number; reviews?: number; size?: "sm" | "xs" }) {
  if (!rating && !reviews) return null;
  const cls = size === "sm" ? "size-3.5" : "size-3";
  return (
    <div className="flex items-center gap-1">
      <div className="flex">
        {Array.from({ length: 5 }, (_, i) => (
          <Star key={i} className={`${cls} ${i < Math.round(rating) ? "fill-amber-400 text-amber-400" : "fill-gray-200 text-gray-200"}`} />
        ))}
      </div>
      {reviews !== undefined && <span className="text-[11px] text-gray-400">({reviews})</span>}
    </div>
  );
}

export function discountPercent(product: StorefrontProProduct) {
  if (!product.compareAtCents || product.compareAtCents <= product.priceCents) return null;
  return Math.round((1 - product.priceCents / product.compareAtCents) * 100);
}

export function Price({ product, large }: { product: StorefrontProProduct; large?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-semibold text-[var(--sp-primary)] ${large ? "text-xl" : product.priceLabel ? "text-[13px]" : "text-[15px]"}`}>{product.priceLabel ?? formatBRL(product.priceCents)}</span>
      {product.compareAtCents && <span className="text-xs text-gray-400 line-through">{formatBRL(product.compareAtCents)}</span>}
    </div>
  );
}

export function ProductCard({ product }: { product: StorefrontProProduct }) {
  const { addToCart, wishlist, toggleWishlist, openProduct } = useStore();
  const off = discountPercent(product);
  const liked = wishlist.has(product.id);
  const installment = product.priceCents / 10;

  return (
    <article className="group relative flex h-full flex-col rounded-[var(--sp-radius)] border border-gray-100 bg-white p-3 transition duration-300 hover:-translate-y-0.5 hover:border-transparent hover:shadow-[0_12px_32px_-12px_rgba(15,23,42,0.25)] sm:p-4">
      <div className="absolute left-3 top-3 z-10 flex flex-col gap-1">
        {off && <span className="rounded bg-[var(--sp-primary)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--sp-primary-text)]">-{off}%</span>}
        {product.badge === "featured" && <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-semibold text-gray-900">Destaque</span>}
        {product.badge === "new" && <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[11px] font-semibold text-white">Novo</span>}
      </div>

      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5 transition md:translate-x-2 md:opacity-0 md:group-hover:translate-x-0 md:group-hover:opacity-100">
        <button
          type="button"
          aria-label={liked ? "Remover dos favoritos" : "Adicionar aos favoritos"}
          onClick={() => toggleWishlist(product.id)}
          className={`grid size-8 place-items-center rounded-full bg-white shadow-sm ring-1 ring-black/5 transition hover:scale-105 ${liked ? "text-[var(--sp-primary)]" : "text-gray-500"}`}
        >
          <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
        </button>
        <button
          type="button"
          aria-label="Visualização rápida"
          onClick={() => openProduct(product.id)}
          className="hidden size-8 place-items-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-black/5 transition hover:scale-105 md:grid"
        >
          <Eye className="size-4" />
        </button>
      </div>

      <button type="button" onClick={() => openProduct(product.id)} className="mb-3 block aspect-square w-full overflow-hidden rounded-[calc(var(--sp-radius)-4px)] bg-gradient-to-b from-gray-50 to-gray-100/70">
        <ProductImage product={product} className="size-full p-4 transition duration-500 group-hover:scale-105" />
      </button>

      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{product.brand || product.category}</p>
      <h3 className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-[13px] font-medium leading-5 text-[var(--sp-heading)] sm:text-sm"><button type="button" onClick={() => openProduct(product.id)} className="text-left hover:text-[var(--sp-primary)]">{product.name}</button></h3>
      <div className="mt-1.5">
        <Stars rating={product.rating} reviews={product.reviews} size="xs" />
      </div>
      <div className="mt-auto pt-2">
        <Price product={product} />
        {!product.live && <p className="mt-0.5 text-[11px] text-gray-500">ou 10x de {formatBRL(installment)}</p>}
      </div>
      {product.purchaseUrl?.startsWith("https://wa.me/") ? (
        <a href={product.purchaseUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex min-h-11 w-full items-center justify-center rounded-[var(--sp-radius)] bg-emerald-800 px-2 py-2 text-center text-[13px] font-semibold text-white hover:bg-emerald-900">
          {product.purchaseLabel}
        </a>
      ) : <button
        type="button"
        onClick={() => addToCart(product)}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-[calc(var(--sp-radius)-4px)] bg-[var(--sp-primary)] px-3 py-2.5 text-[13px] font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110 active:scale-[0.98]"
      >
        <ShoppingBag className="size-4" />
        {product.purchaseLabel ? <span className="truncate whitespace-nowrap">{product.purchaseLabel}</span> : <>
        <span className="hidden whitespace-nowrap 2xl:inline">Adicionar ao carrinho</span>
        <span className="whitespace-nowrap 2xl:hidden">Comprar</span></>}
      </button>}
    </article>
  );
}

export function ProductMini({ product }: { product: StorefrontProProduct }) {
  const { openProduct } = useStore();
  return (
    <button type="button" onClick={() => openProduct(product.id)} className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition hover:bg-gray-50">
      <div className="size-16 shrink-0 overflow-hidden rounded-md bg-gray-50">
        <ProductImage product={product} className="size-full p-1.5" />
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-[13px] leading-5 text-[var(--sp-heading)]">{product.name}</p>
        <Stars rating={product.rating} size="xs" />
        <Price product={product} />
      </div>
    </button>
  );
}
