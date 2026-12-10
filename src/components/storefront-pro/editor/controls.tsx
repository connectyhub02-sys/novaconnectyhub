"use client";

import { ChevronDown, ChevronUp, Copy, Eye, EyeOff, ImageIcon, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { isSafeImageUrl } from "@/lib/storefront-pro/normalize";
import type { StorefrontProCustomPage, StorefrontProProduct } from "@/lib/storefront-pro/types";

// Campos do editor da loja. Visual neutro, independente das cores da loja.

export const inputCls =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5" id={id}>
      <p className="text-[12px] font-medium text-slate-600">{label}</p>
      {children}
      {hint && <p className="text-[11px] leading-4 text-slate-400">{hint}</p>}
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, hint, maxLength = 300 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string; maxLength?: number }) {
  return (
    <Field label={label} hint={hint}>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} className={inputCls} />
    </Field>
  );
}

export function TextArea({ label, value, onChange, rows = 3, hint, placeholder, maxLength = 4000 }: { label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: string; placeholder?: string; maxLength?: number }) {
  return (
    <Field label={label} hint={hint}>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} maxLength={maxLength} className={`${inputCls} resize-y leading-5`} />
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 py-1">
      <span>
        <span className="block text-[13px] text-slate-700">{label}</span>
        {hint && <span className="block text-[11px] leading-4 text-slate-400">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-sky-600" : "bg-slate-300"}`}
      >
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (lastValue !== value) {
    setLastValue(value);
    setDraft(value);
  }
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" aria-label={label} />
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value.trim())) onChange(e.target.value.trim().toLowerCase());
          }}
          className={`${inputCls} font-mono uppercase`}
          maxLength={7}
        />
      </div>
    </Field>
  );
}

export function RangeField({ label, value, onChange, min, max, step = 1, format }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string }) {
  return (
    <Field label={`${label}: ${format ? format(value) : value}`}>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-sky-600" />
    </Field>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className={inputCls}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }> }) {
  return (
    <Field label={label}>
      <div className="grid gap-1 rounded-lg bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button key={o.value} type="button" onClick={() => onChange(o.value)} className={`rounded-md px-2 py-1.5 text-[12px] font-medium transition ${value === o.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </Field>
  );
}

/** Envio de imagens do computador. Só existe no editor do painel (a demonstração usa apenas links). */
export const ImageUploadContext = createContext<((file: File) => Promise<string>) | null>(null);

export function ImageField({ label, value, onChange, hint, allowEmpty = true }: { label: string; value: string | null | undefined; onChange: (v: string | null) => void; hint?: string; allowEmpty?: boolean }) {
  const upload = useContext(ImageUploadContext);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [draft, setDraft] = useState(value ?? "");
  const [lastValue, setLastValue] = useState(value ?? "");
  if (lastValue !== (value ?? "")) {
    setLastValue(value ?? "");
    setDraft(value ?? "");
  }
  const invalid = draft.trim() !== "" && !isSafeImageUrl(draft.trim());
  return (
    <Field label={label} hint={uploadError ?? (invalid ? "Use um endereço que comece com https://" : hint ?? (upload ? "Envie do computador ou cole o endereço (https://) de uma imagem." : "Cole o endereço (https://) de uma imagem."))}>
      <div className="flex gap-2">
        <span className="grid size-[38px] shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-slate-300">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="size-full object-cover" /> : <ImageIcon className="size-4" />}
        </span>
        <input
          value={draft}
          placeholder="https://…"
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            if (!v.trim()) {
              if (allowEmpty) onChange(null);
            } else if (isSafeImageUrl(v.trim())) onChange(v.trim());
          }}
          className={`${inputCls} ${invalid ? "border-rose-300 focus:border-rose-400 focus:ring-rose-400/15" : ""}`}
        />
        {upload && (
          <label title="Enviar imagem do computador" className={`inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
            {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            {uploading ? "Enviando" : "Enviar"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (!file) return;
                setUploading(true);
                setUploadError(null);
                try {
                  onChange(await upload(file));
                } catch (error) {
                  setUploadError(error instanceof Error ? error.message : "Não foi possível enviar a imagem.");
                } finally {
                  setUploading(false);
                }
              }}
            />
          </label>
        )}
      </div>
    </Field>
  );
}

/* ---------------- Destino de link ---------------- */

type LinkKind = "home" | "catalog" | "offers" | "category" | "brand" | "product" | "page" | "checkout" | "external" | "none";

function readLink(href: string): { kind: LinkKind; value: string } {
  const raw = (href ?? "").trim();
  if (!raw || raw === "#") return { kind: "none", value: "" };
  if (/^(https?:|mailto:|tel:)/i.test(raw)) return { kind: "external", value: raw };
  const [path, ...rest] = raw.replace(/^\/+/, "").split("/");
  const value = decodeURIComponent(rest.join("/"));
  const map: Record<string, LinkKind> = { "": "home", loja: "catalog", ofertas: "offers", categoria: "category", marca: "brand", produto: "product", pagina: "page", checkout: "checkout" };
  return { kind: map[path] ?? "none", value };
}

function writeLink(kind: LinkKind, value: string) {
  switch (kind) {
    case "home":
      return "/";
    case "catalog":
      return "/loja";
    case "offers":
      return "/ofertas";
    case "checkout":
      return "/checkout";
    case "category":
      return `/categoria/${value}`;
    case "brand":
      return `/marca/${value}`;
    case "product":
      return `/produto/${value}`;
    case "page":
      return `/pagina/${value}`;
    case "external":
      return value || "https://";
    default:
      return "#";
  }
}

export type LinkOptions = { categories: string[]; brands: string[]; products: StorefrontProProduct[]; pages: StorefrontProCustomPage[] };

export function LinkField({ label = "Leva para", value, onChange, options }: { label?: string; value: string; onChange: (v: string) => void; options: LinkOptions }) {
  const link = readLink(value);
  const kinds: Array<{ value: LinkKind; label: string }> = [
    { value: "home", label: "Página inicial" },
    { value: "catalog", label: "Loja (todos os produtos)" },
    { value: "offers", label: "Ofertas" },
    { value: "category", label: "Uma categoria" },
    { value: "brand", label: "Uma marca" },
    { value: "product", label: "Um produto" },
    { value: "page", label: "Uma página extra" },
    { value: "checkout", label: "Checkout" },
    { value: "external", label: "Endereço externo (https://)" },
    { value: "none", label: "Nenhum (só texto)" },
  ];
  const first = (kind: LinkKind) =>
    kind === "category" ? options.categories[0] ?? "" : kind === "brand" ? options.brands[0] ?? "" : kind === "product" ? options.products[0]?.id ?? "" : kind === "page" ? options.pages[0]?.slug ?? "" : "";
  const sub =
    link.kind === "category" ? options.categories.map((c) => ({ value: c, label: c }))
    : link.kind === "brand" ? options.brands.map((b) => ({ value: b, label: b }))
    : link.kind === "product" ? options.products.map((p) => ({ value: p.id, label: p.name }))
    : link.kind === "page" ? options.pages.map((p) => ({ value: p.slug, label: p.title }))
    : null;
  return (
    <Field label={label}>
      <div className="space-y-1.5">
        <select value={link.kind} onChange={(e) => { const k = e.target.value as LinkKind; onChange(writeLink(k, first(k))); }} className={inputCls}>
          {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
        {sub && (
          <select value={link.value} onChange={(e) => onChange(writeLink(link.kind, e.target.value))} className={inputCls}>
            {!sub.some((o) => o.value === link.value) && <option value={link.value}>{link.value || "Escolha…"}</option>}
            {sub.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        )}
        {link.kind === "external" && (
          <input value={link.value} onChange={(e) => onChange(e.target.value)} placeholder="https://" className={inputCls} />
        )}
      </div>
    </Field>
  );
}

/* ---------------- Produtos ---------------- */

export function ProductPicker({ label, value, onChange, products, hint }: { label: string; value: string[]; onChange: (v: string[]) => void; products: StorefrontProProduct[]; hint?: string }) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rest = products.filter((p) => !value.includes(p.id));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <Field label={label} hint={hint}>
      <ul className="space-y-1">
        {value.map((id, i) => (
          <li key={`${id}-${i}`} className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white py-1 pl-2.5 pr-1 text-[12px] text-slate-700">
            <span className="min-w-0 flex-1 truncate">{byId.get(id)?.name ?? "Produto removido"}</span>
            <IconButton label="Subir" onClick={() => move(i, -1)}><ChevronUp className="size-3.5" /></IconButton>
            <IconButton label="Descer" onClick={() => move(i, 1)}><ChevronDown className="size-3.5" /></IconButton>
            <IconButton label="Tirar" onClick={() => onChange(value.filter((_, k) => k !== i))}><X className="size-3.5" /></IconButton>
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <select value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])} className={`${inputCls} text-slate-500`}>
          <option value="">+ Adicionar produto…</option>
          {rest.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
    </Field>
  );
}

/* ---------------- Listas ---------------- */

export function IconButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); onClick(); }} className={`grid size-7 shrink-0 place-items-center rounded-md transition hover:bg-slate-100 ${active ? "text-sky-600" : "text-slate-400 hover:text-slate-700"}`}>
      {children}
    </button>
  );
}

type ListEditorProps<T> = {
  items: T[];
  onChange: (items: T[]) => void;
  title: (item: T, index: number) => string;
  render: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode;
  create?: () => T;
  addLabel?: string;
  /** Quando o item tem a propriedade "hidden", mostra o olho para ocultar. */
  hideable?: boolean;
  duplicable?: boolean;
  minItems?: number;
  maxItems?: number;
  empty?: string;
};

export function ListEditor<T>({ items, onChange, title, render, create, addLabel = "Adicionar", hideable = true, duplicable = false, minItems = 0, maxItems = 40, empty }: ListEditorProps<T>) {
  const [open, setOpen] = useState<number | null>(null);
  const update = (i: number, patch: Partial<T>) => onChange(items.map((item, k) => (k === i ? { ...item, ...patch } : item)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    if (open === i) setOpen(j);
  };
  return (
    <div className="space-y-1.5">
      {items.length === 0 && empty && <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-center text-[12px] text-slate-400">{empty}</p>}
      {items.map((item, i) => {
        const hidden = Boolean((item as { hidden?: boolean }).hidden);
        const expanded = open === i;
        return (
          <div key={i} className={`rounded-lg border bg-white transition ${expanded ? "border-sky-300 shadow-sm" : "border-slate-200"} ${hidden ? "opacity-60" : ""}`}>
            <div className="flex items-center gap-0.5 py-1 pl-1 pr-1">
              <button type="button" onClick={() => setOpen(expanded ? null : i)} className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[12.5px] text-slate-700 hover:bg-slate-50">
                <ChevronDown className={`size-3.5 shrink-0 text-slate-400 transition ${expanded ? "" : "-rotate-90"}`} />
                <span className={`truncate ${hidden ? "line-through decoration-slate-300" : ""}`}>{title(item, i) || "Sem título"}</span>
              </button>
              {hideable && (
                <IconButton label={hidden ? "Mostrar" : "Ocultar"} onClick={() => update(i, { hidden: !hidden } as unknown as Partial<T>)}>
                  {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </IconButton>
              )}
              <IconButton label="Subir" onClick={() => move(i, -1)}><ChevronUp className="size-3.5" /></IconButton>
              <IconButton label="Descer" onClick={() => move(i, 1)}><ChevronDown className="size-3.5" /></IconButton>
              {duplicable && items.length < maxItems && (
                <IconButton label="Duplicar" onClick={() => onChange([...items.slice(0, i + 1), structuredClone(item), ...items.slice(i + 1)])}><Copy className="size-3.5" /></IconButton>
              )}
              {items.length > minItems && (
                <IconButton label="Excluir" onClick={() => { onChange(items.filter((_, k) => k !== i)); setOpen(null); }}><Trash2 className="size-3.5" /></IconButton>
              )}
            </div>
            {expanded && <div className="space-y-3 border-t border-slate-100 px-3 pb-3 pt-3">{render(item, (patch) => update(i, patch), i)}</div>}
          </div>
        );
      })}
      {create && items.length < maxItems && (
        <button type="button" onClick={() => { onChange([...items, create()]); setOpen(items.length); }} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-[12px] font-medium text-slate-500 transition hover:border-sky-400 hover:text-sky-600">
          <Plus className="size-3.5" /> {addLabel}
        </button>
      )}
    </div>
  );
}

export function StringList({ label, items, onChange, placeholder, addLabel = "Adicionar", hint }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder?: string; addLabel?: string; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="flex gap-1">
            <input value={item} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} placeholder={placeholder} className={inputCls} />
            <IconButton label="Subir" onClick={() => { if (i === 0) return; const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }}><ChevronUp className="size-3.5" /></IconButton>
            <IconButton label="Excluir" onClick={() => onChange(items.filter((_, k) => k !== i))}><Trash2 className="size-3.5" /></IconButton>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...items, ""])} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-[12px] font-medium text-slate-500 transition hover:border-sky-400 hover:text-sky-600">
          <Plus className="size-3.5" /> {addLabel}
        </button>
      </div>
    </Field>
  );
}

export function Group({ title, children, description }: { title: string; children: ReactNode; description?: string }) {
  return (
    <section className="space-y-3 border-b border-slate-100 px-4 py-4 last:border-b-0">
      <div>
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{title}</h3>
        {description && <p className="mt-0.5 text-[11.5px] leading-4 text-slate-400">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function newId(prefix: string) {
  return `${prefix}${Math.random().toString(36).slice(2, 8)}`;
}
