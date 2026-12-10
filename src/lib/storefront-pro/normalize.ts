import { storefrontProDemoConfig } from "./demo-config";
import type { StorefrontProConfig, StorefrontProSection } from "./types";

// Normaliza a configuração da Vitrine Pro vinda do editor ou do banco.
// Mantém a estrutura enviada, completa campos ausentes com o modelo padrão
// e descarta valores perigosos (links javascript:, cores inválidas, textos enormes).

const MAX_DEPTH = 8;
const MAX_ARRAY = 60;
const MAX_TEXT = 600;
const LONG_TEXT_KEYS = new Set(["content", "about", "legalText"]);
const MAX_LONG_TEXT = 12000;
const IMAGE_KEYS = new Set(["image", "mobileImage", "bannerImage", "logoImage", "pageBackgroundImage"]);
const LINK_KEYS = new Set(["href", "buttonHref", "url"]);
const COLOR_KEYS = new Set(["primary", "primaryText", "heading", "text", "muted", "surface", "pageBackground", "background", "color", "accent"]);
const SAFE_KEY = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/;

export const storefrontProSectionTypes: StorefrontProSection["type"][] = [
  "hero",
  "ticker",
  "category-banners",
  "featured-with-sidebar",
  "features",
  "product-carousel",
  "testimonials",
];

export function isSafeImageUrl(value: string) {
  return /^https:\/\/[^\s"'()<>\\]+$/i.test(value) || /^\/[^\s"'()<>\\]*$/.test(value);
}

export function isSafeLink(value: string) {
  const v = value.trim();
  if (!v) return false;
  if (v.startsWith("#") || (v.startsWith("/") && !v.startsWith("//"))) return true;
  return /^(https?:\/\/|mailto:|tel:)/i.test(v) && !/[\s"'<>\\]/.test(v);
}

function isHexColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function sanitize(key: string, value: unknown, fallback: unknown, depth: number): Json | undefined {
  if (depth > MAX_DEPTH) return undefined;

  if (value === null) {
    return fallback === null || typeof fallback === "string" || fallback === undefined ? null : undefined;
  }

  if (typeof value === "string") {
    if (fallback !== undefined && fallback !== null && typeof fallback !== "string") return undefined;
    const text = value.replace(/\u0000/g, "").slice(0, LONG_TEXT_KEYS.has(key) ? MAX_LONG_TEXT : MAX_TEXT);
    if (IMAGE_KEYS.has(key)) return text.trim() && isSafeImageUrl(text.trim()) ? text.trim() : null;
    if (LINK_KEYS.has(key)) return isSafeLink(text) ? text.trim() : "#";
    // Só valida como cor onde o modelo padrão guarda uma cor (ex.: "text" do tema, não o "text" de uma vantagem).
    if (COLOR_KEYS.has(key) && typeof fallback === "string" && isHexColor(fallback)) return isHexColor(text.trim()) ? text.trim().toLowerCase() : undefined;
    return text;
  }

  if (typeof value === "number") {
    if (fallback !== undefined && typeof fallback !== "number") return undefined;
    return Number.isFinite(value) ? Math.max(-1_000_000_000, Math.min(1_000_000_000, value)) : undefined;
  }

  if (typeof value === "boolean") {
    if (fallback !== undefined && typeof fallback !== "boolean") return undefined;
    return value;
  }

  if (Array.isArray(value)) {
    if (fallback !== undefined && fallback !== null && !Array.isArray(fallback)) return undefined;
    const itemFallback = Array.isArray(fallback) ? fallback[0] : undefined;
    const out: Json[] = [];
    for (const item of value.slice(0, MAX_ARRAY)) {
      const clean = sanitize(key, item, itemFallback, depth + 1);
      if (clean !== undefined) out.push(clean);
    }
    return out;
  }

  if (typeof value === "object") {
    if (fallback !== undefined && fallback !== null && (typeof fallback !== "object" || Array.isArray(fallback))) return undefined;
    const base = (fallback && typeof fallback === "object" ? fallback : {}) as Record<string, unknown>;
    const out: Record<string, Json> = {};
    // Campos que o modelo padrão tem e a entrada não tem são preenchidos.
    for (const [k, v] of Object.entries(base)) {
      if (!(k in (value as Record<string, unknown>))) out[k] = v as Json;
    }
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!SAFE_KEY.test(k)) continue;
      const clean = sanitize(k, v, base[k], depth + 1);
      if (clean !== undefined) out[k] = clean;
      else if (k in base) out[k] = base[k] as Json;
    }
    return out;
  }

  return undefined;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(value)));

export function normalizeStorefrontProConfig(input: unknown, defaults: StorefrontProConfig = storefrontProDemoConfig): StorefrontProConfig {
  const record = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const { sections: rawSections, ...rest } = record;
  const { sections: defaultSections, ...defaultRest } = defaults;

  const base = sanitize("root", rest, defaultRest, 0) as unknown as Omit<StorefrontProConfig, "sections">;

  const sections: StorefrontProSection[] = [];
  const seen = new Set<string>();
  const list = Array.isArray(rawSections) ? rawSections : defaultSections;
  for (const raw of list.slice(0, 30)) {
    if (!raw || typeof raw !== "object") continue;
    const type = (raw as { type?: unknown }).type;
    if (!storefrontProSectionTypes.includes(type as StorefrontProSection["type"])) continue;
    const template = defaultSections.find((s) => s.type === type);
    const clean = sanitize("section", raw, template, 1) as unknown as StorefrontProSection | undefined;
    if (!clean) continue;
    let id = String(clean.id || type).slice(0, 40);
    while (seen.has(id)) id = `${id}-${seen.size}`;
    seen.add(id);
    sections.push({ ...clean, id, type } as StorefrontProSection);
  }

  const config = { ...base, sections } as StorefrontProConfig;

  // Limites numéricos que afetam a experiência.
  config.theme.radius = clamp(config.theme.radius, 0, 28);
  config.theme.containerWidth = clamp(config.theme.containerWidth, 960, 1920);
  config.freeShippingCents = clamp(config.freeShippingCents, 0, 10_000_000);
  config.whatsapp.bubbleEverySeconds = clamp(config.whatsapp.bubbleEverySeconds, 5, 120);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(config.whatsapp.agentId ?? "")) config.whatsapp.agentId = "";
  config.pages.catalog.pageSize = clamp(config.pages.catalog.pageSize, 4, 48);
  config.pages.checkout.pixDiscountPercent = clamp(config.pages.checkout.pixDiscountPercent, 0, 30);
  if (!["left", "right", "none"].includes(config.pages.catalog.sidebar)) config.pages.catalog.sidebar = "left";
  if (!["boxed", "full"].includes(config.theme.layout)) config.theme.layout = "boxed";
  if (!["geist", "system", "serif"].includes(config.theme.font)) config.theme.font = "geist";
  config.customPages = config.customPages
    .map((p) => ({ ...p, slug: slugify(p.slug || p.title) || p.id }))
    .filter((p, i, all) => all.findIndex((x) => x.slug === p.slug) === i);
  for (const section of config.sections) {
    if (section.type === "hero") {
      section.autoplayMs = clamp(section.autoplayMs, 0, 30000);
      section.height.desktop = clamp(section.height.desktop, 240, 900);
      section.height.mobile = clamp(section.height.mobile, 200, 800);
      for (const slide of section.slides) slide.overlay = Math.max(0, Math.min(0.85, slide.overlay));
    }
    if (section.type === "ticker") section.speedSeconds = clamp(section.speedSeconds, 5, 180);
    if (section.type === "testimonials") section.autoplayMs = clamp(section.autoplayMs, 0, 30000);
  }
  return config;
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
