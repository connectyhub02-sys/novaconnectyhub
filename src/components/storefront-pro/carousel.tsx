"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { StorefrontProCarouselOptions } from "@/lib/storefront-pro/types";

// Carrossel genérico do modelo: itens por tela, troca automática, setas,
// pontos e retorno ao início. Pausa com o mouse em cima e ao tocar.

function usePerView(perView: StorefrontProCarouselOptions["perView"]) {
  const [value, setValue] = useState(perView.desktop);
  useEffect(() => {
    const read = () => {
      const w = window.innerWidth;
      setValue(w < 640 ? perView.mobile : w < 1024 ? perView.tablet : perView.desktop);
    };
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [perView.mobile, perView.tablet, perView.desktop]);
  return value;
}

export function Carousel({
  options,
  children,
  gap = 16,
  className,
  dotsClassName,
}: {
  options: StorefrontProCarouselOptions;
  children: ReactNode;
  gap?: number;
  className?: string;
  dotsClassName?: string;
}) {
  const items = Children.toArray(children);
  const perView = Math.max(1, Math.min(usePerView(options.perView), items.length));
  const pages = Math.max(1, items.length - perView + 1);
  const [rawIndex, setIndex] = useState(0);
  const index = Math.min(rawIndex, pages - 1);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (next: number) => {
      if (options.loop) setIndex(((next % pages) + pages) % pages);
      else setIndex(Math.max(0, Math.min(pages - 1, next)));
    },
    [options.loop, pages],
  );

  useEffect(() => {
    if (!options.autoplayMs || paused || pages <= 1) return;
    const timer = window.setInterval(() => go(index + 1), options.autoplayMs);
    return () => window.clearInterval(timer);
  }, [options.autoplayMs, paused, pages, index, go]);

  const itemWidth = `calc((100% - ${gap * (perView - 1)}px) / ${perView})`;
  const offset = `calc(-${index} * (${itemWidth} + ${gap}px))`;

  return (
    <div
      className={`group/carousel relative ${className ?? ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        setPaused(true);
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        setPaused(false);
        if (start === null) return;
        const delta = e.changedTouches[0].clientX - start;
        if (Math.abs(delta) > 40) go(index + (delta < 0 ? 1 : -1));
      }}
    >
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ gap, transform: `translateX(${offset})` }}
        >
          {items.map((child, i) => (
            <div key={i} className="shrink-0" style={{ width: itemWidth }} aria-hidden={i < index || i >= index + perView}>
              {child}
            </div>
          ))}
        </div>
      </div>

      {options.arrows && pages > 1 && (
        <>
          <button
            type="button"
            aria-label="Anterior"
            onClick={() => go(index - 1)}
            className="absolute left-0 top-1/2 z-10 hidden size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-black/5 bg-white text-gray-700 shadow-md transition hover:bg-[var(--sp-primary)] hover:text-[var(--sp-primary-text)] md:grid md:opacity-0 md:group-hover/carousel:opacity-100"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Próximo"
            onClick={() => go(index + 1)}
            className="absolute right-0 top-1/2 z-10 hidden size-9 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full border border-black/5 bg-white text-gray-700 shadow-md transition hover:bg-[var(--sp-primary)] hover:text-[var(--sp-primary-text)] md:grid md:opacity-0 md:group-hover/carousel:opacity-100"
          >
            <ChevronRight className="size-4" />
          </button>
        </>
      )}

      {options.dots && pages > 1 && (
        <div className={`mt-4 flex justify-center gap-1.5 ${dotsClassName ?? ""}`}>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Ir para ${i + 1}`}
              onClick={() => go(i)}
              className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-[var(--sp-primary)]" : "w-1.5 bg-gray-300 hover:bg-gray-400"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
