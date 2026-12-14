"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PanelTabs } from "./panel-tabs";

/*
 * Substitui as sanfonas do painel.
 * - Seções dentro de um <SectionGroup> viram opções de um submenu horizontal: uma aparece por vez.
 * - Fora de um grupo, a seção aparece sempre aberta (sem clicar em "abrir").
 * - Dentro de uma opção já aberta, as seções internas também aparecem abertas.
 */

type SectionGroupValue = {
  active: string | null;
  register: (id: string, label: string, marker: HTMLElement) => () => void;
};

const SectionGroupContext = createContext<SectionGroupValue | null>(null);
const SectionFlatContext = createContext(false);

export function SectionGroup({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const [items, setItems] = useState<Array<{ id: string; label: string; marker: HTMLElement }>>([]);
  const [active, setActive] = useState<string | null>(null);
  const register = useCallback((id: string, tabLabel: string, marker: HTMLElement) => {
    setItems((current) => [...current.filter((item) => item.marker !== marker && item.id !== id), { id, label: tabLabel, marker }]
      // Mantém a ordem em que as seções aparecem na tela.
      .sort((a, b) => (a.marker.compareDocumentPosition(b.marker) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)));
    return () => setItems((current) => current.filter((item) => item.marker !== marker));
  }, []);
  const current = items.some((item) => item.id === active) ? active : items[0]?.id ?? null;
  const value = useMemo(() => ({ active: current, register }), [current, register]);
  return (
    <SectionGroupContext.Provider value={value}>
      <div className={className ?? "grid min-w-0 content-start gap-4"}>
        <PanelTabs variant="sub" label={label} value={current ?? ""} onChange={setActive} items={items.map((item) => ({ id: item.id, label: item.label }))} />
        {children}
      </div>
    </SectionGroupContext.Provider>
  );
}

/** Registra a seção no grupo e diz se ela é a opção aberta. */
export function useSectionSlot(id: string, label: string) {
  const group = useContext(SectionGroupContext);
  const flat = useContext(SectionFlatContext);
  const marker = useRef<HTMLSpanElement>(null);
  const register = group?.register;
  useLayoutEffect(() => {
    if (!register || !marker.current) return;
    return register(id, label, marker.current);
  }, [register, id, label]);
  return [{ inGroup: Boolean(group), active: group ? group.active === id : true, flat }, marker] as const;
}

/** Conteúdo de uma opção aberta: seções internas aparecem abertas. */
export function SectionBody({ children }: { children: ReactNode }) {
  return (
    <SectionGroupContext.Provider value={null}>
      <SectionFlatContext.Provider value>{children}</SectionFlatContext.Provider>
    </SectionGroupContext.Provider>
  );
}

/**
 * Seção que antes era sanfona. Em grupo, vira opção do submenu; sozinha, aparece aberta.
 * `title` é o título do cartão; `tabLabel` é o nome curto no submenu.
 */
export function SubSection({
  title,
  tabLabel,
  description,
  children,
  className,
  bare = false,
}: {
  title: ReactNode;
  tabLabel?: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Sem cartão em volta quando aparece aberta fora de grupo. */
  bare?: boolean;
}) {
  const label = tabLabel ?? (typeof title === "string" ? title : "Seção");
  const [slot, marker] = useSectionSlot(label, label);
  if (slot.inGroup) {
    return (
      <>
        <span ref={marker} hidden />
        {slot.active ? (
          <SectionBody>
            <div className={className ?? "grid min-w-0 content-start gap-3"}>
              {description ? <div className="text-sm leading-5 text-slate-500">{description}</div> : null}
              {children}
            </div>
          </SectionBody>
        ) : null}
      </>
    );
  }
  if (bare) {
    return (
      <div className={className ?? "grid min-w-0 content-start gap-3"}>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description ? <div className="text-sm leading-5 text-slate-500">{description}</div> : null}
        {children}
      </div>
    );
  }
  return (
    <section className={className ?? "rounded-xl border border-slate-200 bg-white p-3 sm:p-4"}>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description ? <div className="mt-1 text-sm leading-5 text-slate-500">{description}</div> : null}
      <div className="mt-3 grid min-w-0 gap-3">{children}</div>
    </section>
  );
}

/** Envolve um bloco pronto (como um Panel) para ele virar opção de submenu dentro de um grupo. */
export function SectionSlot({ label, children }: { label: string; children: ReactNode }) {
  const [slot, marker] = useSectionSlot(label, label);
  if (!slot.inGroup) return <>{children}</>;
  return (
    <>
      <span ref={marker} hidden />
      {slot.active ? <SectionBody>{children}</SectionBody> : null}
    </>
  );
}
