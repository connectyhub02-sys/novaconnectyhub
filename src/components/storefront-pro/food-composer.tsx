"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { deliveryMoneyCents } from "@/lib/sales-catalog/local-delivery";
import { foodCompositionSizePrices, foodLineQuote, type FoodCompositionPolicy, type FoodUnitSelection } from "@/lib/sales-catalog/food-composition";
import { ProductImage } from "./product-art";
import { formatBRL, useStore } from "./store-state";

// Montador de pizzas, lanches e combos dentro da loja: tamanho, sabores (meio a meio),
// bordas/adicionais e observação. O preço final é sempre recalculado no servidor.

/** Divide as frações do tamanho entre os sabores escolhidos (sobra vai para os primeiros). */
function splitPortions(flavorIds: string[], portions: number) {
  const base = Math.floor(portions / Math.max(1, flavorIds.length));
  let rest = portions - base * flavorIds.length;
  return flavorIds.map((flavorId) => ({ flavorId, portions: base + (rest-- > 0 ? 1 : 0) }));
}

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (value: number) => void; label: string }) {
  return (
    <div className="flex shrink-0 items-center rounded-full border border-gray-200 bg-white">
      <button type="button" aria-label={`Diminuir ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="grid size-8 place-items-center text-gray-500 disabled:opacity-30"><Minus className="size-3.5" /></button>
      <span className="w-6 text-center text-sm tabular-nums">{value}</span>
      <button type="button" aria-label={`Aumentar ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="grid size-8 place-items-center text-gray-500 disabled:opacity-30"><Plus className="size-3.5" /></button>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-gray-100 px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-[var(--sp-heading)]">{title}</h3>
        {hint ? <span className="text-xs text-gray-500">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

export function FoodComposer() {
  const { composerProductId, closeComposer, products, addFoodUnit } = useStore();
  const product = composerProductId ? products.get(composerProductId) : undefined;
  const policy = product?.foodComposition?.enabled ? product.foodComposition : null;

  useEffect(() => {
    if (!policy) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeComposer();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [policy, closeComposer]);

  if (!product || !policy) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-6" onClick={closeComposer}>
      <div role="dialog" aria-modal="true" aria-label={`Montar ${product.name}`} onClick={(event) => event.stopPropagation()} className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <ComposerBody key={product.id} policy={policy} productName={product.name} description={product.description ?? ""} image={<ProductImage product={product} className="size-full" />} onClose={closeComposer} onAdd={(unit) => addFoodUnit(product, unit)} />
      </div>
    </div>
  );
}

function ComposerBody({ policy, productName, description, image, onClose, onAdd }: { policy: FoodCompositionPolicy; productName: string; description: string; image: React.ReactNode; onClose: () => void; onAdd: (unit: FoodUnitSelection) => void }) {
  const sizes = useMemo(() => policy.sizes.filter((size) => size.active), [policy]);
  const sizePrices = useMemo(() => new Map(foodCompositionSizePrices(policy).map((row) => [row.sizeId, row.cents])), [policy]);
  const flavors = useMemo(() => policy.flavors.filter((flavor) => flavor.active), [policy]);
  const [sizeId, setSizeId] = useState(sizes.length === 1 ? sizes[0].id : "");
  const [unitFlavors, setUnitFlavors] = useState<Array<{ flavorId: string; portions: number }>>([]);
  const [options, setOptions] = useState<FoodUnitSelection["options"]>([]);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const size = sizes.find((row) => row.id === sizeId) ?? null;

  const unit: FoodUnitSelection = { sizeId, flavors: unitFlavors, options, note };
  const quote = foodLineQuote({ foodComposition: policy, priceCents: null }, 1, [unit]);

  const chooseSize = (id: string) => {
    const next = sizes.find((row) => row.id === id);
    setSizeId(id);
    // Mantém os sabores que cabem no novo tamanho e redistribui as frações.
    const kept = unitFlavors.map((row) => row.flavorId).slice(0, next?.maxFlavors ?? 0);
    setUnitFlavors(next ? splitPortions(kept, next.portions) : []);
    setOptions((current) => current.filter((row) => !row.flavorId || kept.includes(row.flavorId)));
  };

  const toggleFlavor = (id: string) => {
    if (!size) return;
    const current = unitFlavors.map((row) => row.flavorId);
    let next: string[];
    if (current.includes(id)) next = current.filter((row) => row !== id);
    else if (size.maxFlavors === 1) next = [id];
    else if (current.length >= size.maxFlavors) return;
    else next = [...current, id];
    setUnitFlavors(splitPortions(next, size.portions));
    setOptions((rows) => rows.filter((row) => !row.flavorId || next.includes(row.flavorId)));
  };

  const movePortion = (index: number, delta: number) => {
    // Ajusta "frações": tira de outro sabor para manter o total do tamanho.
    setUnitFlavors((rows) => {
      const target = rows[index];
      const donor = rows.findIndex((row, at) => at !== index && (delta > 0 ? row.portions > 1 : true));
      if (!target || donor < 0 || target.portions + delta < 1) return rows;
      return rows.map((row, at) => (at === index ? { ...row, portions: row.portions + delta } : at === donor ? { ...row, portions: row.portions - delta } : row));
    });
  };

  const setOption = (groupId: string, optionId: string, flavorId: string | null, quantity: number) => {
    setOptions((rows) => {
      const rest = rows.filter((row) => !(row.groupId === groupId && row.optionId === optionId && (row.flavorId ?? null) === flavorId));
      return quantity > 0 ? [...rest, { groupId, optionId, quantity, flavorId }] : rest;
    });
  };

  const selectedFlavorIds = unitFlavors.map((row) => row.flavorId);
  const blocked = new Set(selectedFlavorIds.flatMap((id) => [...(flavors.find((row) => row.id === id)?.incompatibleWith ?? []), ...flavors.filter((row) => row.incompatibleWith.includes(id)).map((row) => row.id)]));
  const flavorName = (id: string) => flavors.find((row) => row.id === id)?.name ?? "";

  const submit = () => {
    setTried(true);
    if (quote.error || !quote.snapshot) return;
    onAdd(quote.snapshot.units[0].selection);
  };

  return (
    <>
      <header className="flex gap-4 border-b border-gray-100 p-5">
        <span className="size-20 shrink-0 overflow-hidden rounded-xl bg-gray-50">{image}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold leading-tight text-[var(--sp-heading)]">{productName}</h2>
          {description ? <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">{description}</p> : null}
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-gray-100"><X className="size-5" /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <Section title="1. Escolha o tamanho" hint="Obrigatório">
          <div className="grid gap-2 sm:grid-cols-2">
            {sizes.map((row) => {
              const active = row.id === sizeId;
              const cents = sizePrices.get(row.id);
              return (
                <button key={row.id} type="button" onClick={() => chooseSize(row.id)} aria-pressed={active} className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 text-left transition ${active ? "border-[var(--sp-primary)] bg-[color-mix(in_srgb,var(--sp-primary)_6%,white)]" : "border-gray-200 hover:border-gray-300"}`}>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[var(--sp-heading)]">{row.name}</span>
                    <span className="block text-xs text-gray-500">{flavors.length ? (row.maxFlavors > 1 ? `Até ${row.maxFlavors} sabores` : "1 sabor") : `${row.portions} ${row.portions === 1 ? "porção" : "porções"}`}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-gray-600">{cents ? <>a partir de<strong className="block text-sm text-[var(--sp-heading)]">{formatBRL(cents)}</strong></> : null}</span>
                </button>
              );
            })}
          </div>
        </Section>

        {size && flavors.length ? (
          <Section title={size.maxFlavors > 1 ? `2. Escolha até ${size.maxFlavors} sabores` : "2. Escolha o sabor"} hint={`${selectedFlavorIds.length}/${size.maxFlavors}`}>
            <ul className="space-y-1.5">
              {flavors.map((flavor) => {
                const chosen = selectedFlavorIds.includes(flavor.id);
                const disabled = !chosen && (blocked.has(flavor.id) || (size.maxFlavors > 1 && selectedFlavorIds.length >= size.maxFlavors));
                const cents = policy.pricing === "fixed" ? null : deliveryMoneyCents(flavor.prices[size.id]);
                return (
                  <li key={flavor.id}>
                    <button type="button" disabled={disabled} onClick={() => toggleFlavor(flavor.id)} aria-pressed={chosen} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-40 ${chosen ? "border-[var(--sp-primary)] bg-[color-mix(in_srgb,var(--sp-primary)_6%,white)]" : "border-gray-200 hover:border-gray-300"}`}>
                      <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${chosen ? "border-[var(--sp-primary)] bg-[var(--sp-primary)] text-[var(--sp-primary-text)]" : "border-gray-300"}`}>{chosen ? <Check className="size-3" /> : null}</span>
                      <span className="min-w-0 flex-1 text-sm text-[var(--sp-heading)]">{flavor.name}{disabled && blocked.has(flavor.id) ? <span className="block text-[11px] text-gray-500">Não combina com o sabor escolhido</span> : null}</span>
                      {cents !== null ? <span className="shrink-0 text-xs text-gray-600">{formatBRL(cents)}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
            {unitFlavors.length > 1 && size.portions > unitFlavors.length ? (
              <div className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3">
                <p className="text-xs text-gray-600">Como dividir a pizza ({size.portions} partes):</p>
                {unitFlavors.map((row, index) => (
                  <div key={row.flavorId} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{flavorName(row.flavorId)} <span className="text-xs text-gray-500">{row.portions}/{size.portions}</span></span>
                    <Stepper label={`frações de ${flavorName(row.flavorId)}`} value={row.portions} min={1} max={size.portions - (unitFlavors.length - 1)} onChange={(value) => movePortion(index, value - row.portions)} />
                  </div>
                ))}
              </div>
            ) : null}
            {policy.pricing !== "fixed" && unitFlavors.length > 1 ? <p className="mt-2 text-[11px] text-gray-500">{policy.pricing === "highest" ? "Cobramos pelo sabor de maior valor." : "Cobramos a média proporcional dos sabores."}</p> : null}
          </Section>
        ) : null}

        {size ? policy.groups.map((group, groupIndex) => {
          const activeOptions = group.options.filter((option) => option.active);
          if (!activeOptions.length) return null;
          const targets: Array<string | null> = group.scope === "unit" ? [null] : selectedFlavorIds;
          if (!targets.length) return null;
          const step = (flavors.length ? 3 : 2) + groupIndex;
          const hint = group.min > 0 ? (group.min === group.max ? `Escolha ${group.min}` : `Escolha de ${group.min} a ${group.max}`) : group.max > 0 ? `Opcional · até ${group.max}` : "Opcional";
          return (
            <Section key={group.id} title={`${step}. ${group.name}`} hint={hint}>
              {targets.map((target) => {
                const count = options.filter((row) => row.groupId === group.id && (row.flavorId ?? null) === target).reduce((sum, row) => sum + row.quantity, 0);
                return (
                  <div key={target ?? "unit"} className="space-y-1.5">
                    {target ? <p className="pt-1 text-xs font-medium text-gray-600">Na parte {flavorName(target)}</p> : null}
                    {activeOptions.map((option) => {
                      const chosen = options.find((row) => row.groupId === group.id && row.optionId === option.id && (row.flavorId ?? null) === target)?.quantity ?? 0;
                      const cents = deliveryMoneyCents(option.price) ?? 0;
                      const single = group.max === 1 && option.maxQuantity === 1;
                      const max = Math.min(option.maxQuantity, chosen + group.max - count);
                      return (
                        <div key={option.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 py-2">
                          <span className="min-w-0 text-sm text-[var(--sp-heading)]">{option.name}<span className="block text-xs text-gray-500">{cents ? `+ ${formatBRL(cents)}` : "Sem custo"}</span></span>
                          {single ? (
                            <button type="button" aria-pressed={chosen > 0} onClick={() => { activeOptions.forEach((other) => other.id !== option.id && setOption(group.id, other.id, target, 0)); setOption(group.id, option.id, target, chosen ? 0 : 1); }} className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${chosen ? "border-[var(--sp-primary)] bg-[var(--sp-primary)] text-[var(--sp-primary-text)]" : "border-gray-300"}`}>{chosen ? <Check className="size-3.5" /> : null}</button>
                          ) : (
                            <Stepper label={option.name} value={chosen} min={0} max={Math.max(chosen, max)} onChange={(value) => setOption(group.id, option.id, target, value)} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </Section>
          );
        }) : null}

        {size ? (
          <Section title="Alguma observação?" hint="Opcional">
            <textarea value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Ex.: sem cebola, bem passada" className="min-h-20 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[var(--sp-primary)]" />
          </Section>
        ) : null}
      </div>

      <footer className="border-t border-gray-100 p-4">
        {tried && quote.error ? <p role="alert" className="mb-2 text-xs text-amber-700">{quote.error.replace(" da unidade 1", "").replace(" para a unidade 1", "")}</p> : null}
        <button type="button" onClick={submit} className={`flex w-full items-center justify-between gap-3 rounded-[var(--sp-radius)] bg-[var(--sp-primary)] px-5 py-3.5 text-sm font-semibold text-[var(--sp-primary-text)] transition hover:brightness-110 ${quote.error ? "opacity-60" : ""}`}>
          <span>Adicionar ao carrinho</span>
          <span>{quote.totalCents ? formatBRL(quote.totalCents) : size ? "" : "Escolha o tamanho"}</span>
        </button>
      </footer>
    </>
  );
}
