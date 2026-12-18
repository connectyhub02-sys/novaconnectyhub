import { clientPresentationPath } from "./operation-routes";
import type { CSSProperties } from "react";
import { panelNavigation } from "./panel-navigation";

/** Shared semantic palette for both authenticated panels. Keep storefront branding separate. */
export const panelColors = {
  canvas: "#F3F5F9", surface: "#FFFFFF", subtle: "#FFFFFF", inset: "#F2F4F7",
  border: "#E4E7EC", borderStrong: "#D0D5DD",
  text: "#101828", muted: "#475467",
  primary: "#2F5BEA", primaryHover: "#2449C8", primarySoft: "#EEF3FF",
  success: "#18765D", successSoft: "#EBF5F0",
  warning: "#916215", warningSoft: "#FBF4E7",
  danger: "#B33C4A", dangerSoft: "#FAECEE",
} as const;

/** Area colors identify destinations, never success/failure or availability. */
export const panelAreas = {
  overview: { color: "#2858C4", soft: "#EAF1FF", label: "Início e navegação" },
  service: { color: "#08757A", soft: "#E4F5F3", label: "Atendimento e clientes" },
  automation: { color: "#7046B8", soft: "#F0EAFB", label: "Agentes e automações" },
  business: { color: "#895C19", soft: "#FBF1DC", label: "Vendas e financeiro" },
  system: { color: "#486485", soft: "#EBF0F7", label: "Conta e sistema" },
} as const;
export type PanelArea = keyof typeof panelAreas;
export function panelAreaForHref(href: string): PanelArea {
  const path = clientPresentationPath(href);
  if (["/dashboard/whatsapp", "/dashboard/automacoes", "/admin/agentes", "/admin/automacoes", "/admin/inteligencia", "/dashboard/voz", "/admin/voz"].includes(path)) return "automation";
  const group = panelNavigation[path]?.group;
  if (["Atendimento", "Clientes", "Operação"].includes(group)) return "service";
  if (["Vendas", "Comercial", "Financeiro"].includes(group)) return "business";
  if (["Sistema", "Conta", "Ferramentas", "Desenvolvimento"].includes(group)) return "system";
  return "overview";
}
/**
 * Cor de cada grupo do menu. Um grupo = uma cor, para o ícone dizer onde a pessoa está.
 * color: ícone no fundo claro; soft: quadradinho no fundo claro; onDark: ícone no menu escuro.
 */
export const panelGroupTones = {
  "Início": { color: "#2563EB", soft: "#EFF6FF", onDark: "#93C5FD" },
  "Conta": { color: "#475569", soft: "#F1F5F9", onDark: "#CBD5E1" },
  "Atendimento": { color: "#0D9488", soft: "#F0FDFA", onDark: "#5EEAD4" },
  "Vendas": { color: "#D97706", soft: "#FFFBEB", onDark: "#FCD34D" },
  "Redes sociais": { color: "#DB2777", soft: "#FDF2F8", onDark: "#F9A8D4" },
  "Anúncios e resultados": { color: "#7C3AED", soft: "#F5F3FF", onDark: "#C4B5FD" },
  "Automações": { color: "#4F46E5", soft: "#EEF2FF", onDark: "#A5B4FC" },
  "Ferramentas de IA": { color: "#C026D3", soft: "#FDF4FF", onDark: "#F0ABFC" },
  "Desenvolvimento": { color: "#0284C7", soft: "#F0F9FF", onDark: "#7DD3FC" },
} as const;
export type PanelGroupTone = (typeof panelGroupTones)[keyof typeof panelGroupTones];
const adminGroupAlias: Record<string, keyof typeof panelGroupTones> = { Clientes: "Atendimento", "Operação": "Atendimento", Comercial: "Vendas", Financeiro: "Vendas", "Divulgação": "Anúncios e resultados", Sistema: "Desenvolvimento" };
export function panelGroupToneForHref(href: string): PanelGroupTone {
  const path = href.split(/[?#]/)[0];
  const group = panelNavigation[path]?.group ?? (path.startsWith("/admin") ? "Sistema" : "Desenvolvimento");
  const key = (group in panelGroupTones ? group : adminGroupAlias[group] ?? "Início") as keyof typeof panelGroupTones;
  return panelGroupTones[key];
}
/** Fundo translúcido do quadradinho do ícone no menu escuro. */
export function toneTint(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
export function panelAreaStyle(area: PanelArea): CSSProperties {
  return { "--ch-area": panelAreas[area].color, "--ch-area-soft": panelAreas[area].soft } as CSSProperties;
}

export const panelColorGrid = [
  { role: "Fundo", color: panelColors.canvas, foreground: panelColors.text, usage: "Área de trabalho" },
  { role: "Superfície", color: panelColors.surface, foreground: panelColors.text, usage: "Cards, menus e formulários" },
  { role: "Ação principal", color: panelColors.primary, foreground: "#FFFFFF", usage: "Salvar, responder e seleção principal" },
  { role: "Ação em foco", color: panelColors.primaryHover, foreground: "#FFFFFF", usage: "Hover e ação pressionada" },
  { role: "Seleção suave", color: panelColors.primarySoft, foreground: panelColors.primary, usage: "Abas, item selecionado e informação" },
  { role: "Texto secundário", color: panelColors.surface, foreground: panelColors.muted, usage: "Descrição, metadados e ajuda" },
  { role: "Sucesso", color: panelColors.successSoft, foreground: panelColors.success, usage: "Concluído e conectado" },
  { role: "Atenção", color: panelColors.warningSoft, foreground: panelColors.warning, usage: "Pendente e exige revisão" },
  { role: "Erro", color: panelColors.dangerSoft, foreground: panelColors.danger, usage: "Falha, crítico e ação destrutiva" },
  ...Object.values(panelAreas).map(area => ({ role: area.label, color: area.soft, foreground: area.color, usage: "Ícones e destinos; o rótulo sempre acompanha a cor" })),
] as const;

const c = panelColors;
// Compatibility bridge for existing Tailwind surfaces while new code uses semantic tokens.
const blueScale = ["#F5F7FF", "#EDF2FF", "#DCE5FF", "#B7C9F8", "#87A2ED", "#5C7BE3", c.primary, c.primaryHover, "#253B83", "#20305E", "#172341"];
const greenScale = ["#F4FAF7", c.successSoft, "#D6EAE0", "#B1D6C5", "#7DB9A0", "#479A7D", c.success, "#125B48", "#144B3D", "#163E34", "#102B24"];
const amberScale = ["#FDFBF6", c.warningSoft, "#F2E5C8", "#E7D09F", "#D2B16D", "#B48B3C", c.warning, "#785014", "#624217", "#503718", "#342413"];
const redScale = ["#FDF7F8", c.dangerSoft, "#F2D8DD", "#E6B8C1", "#D38A97", "#C26576", c.danger, "#942E3D", "#782A35", "#602731", "#401B22"];
const steps = [50,100,200,300,400,500,600,700,800,900,950];
const utilityTokens = Object.fromEntries([
  ...["blue", "sky", "cyan", "indigo", "violet", "purple", "fuchsia"].flatMap(family => steps.map((step,i) => [`--color-${family}-${step}`, blueScale[i]])),
  ...["green", "emerald", "teal"].flatMap(family => steps.map((step,i) => [`--color-${family}-${step}`, greenScale[i]])),
  ...["amber", "orange", "yellow"].flatMap(family => steps.map((step,i) => [`--color-${family}-${step}`, amberScale[i]])),
  ...["red", "rose"].flatMap(family => steps.map((step,i) => [`--color-${family}-${step}`, redScale[i]])),
]);
export const panelTheme = {
  ...utilityTokens,
  // White working surfaces and strong neutral text; area colors remain in icons.
  ...Object.fromEntries(["slate", "gray", "zinc"].flatMap(family => Object.entries({ 50: "#F9FAFB", 100: "#F2F4F7", 400: "#667085", 500: c.muted, 600: "#344054", 700: "#1D2939", 800: "#101828", 900: "#101828" }).map(([step, value]) => [`--color-${family}-${step}`, value]))),
  background: c.canvas, colorScheme: "light",
  "--ch-bg": c.canvas, "--ch-surface": c.surface, "--ch-surface-2": c.subtle, "--ch-surface-3": c.inset,
  "--ch-border": c.border, "--ch-border-soft": "#EEF0F3", "--ch-border-strong": c.borderStrong,
  "--ch-brand-blue": c.primary, "--ch-brand-blue-rgb": "47,91,234",
  "--ch-brand-primary": c.primary, "--ch-brand-primary-rgb": "47,91,234",
  "--ch-brand-action": c.primary, "--ch-brand-action-rgb": "47,91,234", "--ch-brand-soft": c.primarySoft,
  "--ch-whatsapp": c.success, "--ch-whatsapp-rgb": "24,118,93", "--ch-whatsapp-deep": "#125B48", "--ch-whatsapp-deep-rgb": "18,91,72", "--ch-whatsapp-soft": c.successSoft,
  "--ch-ai": panelAreas.automation.color, "--ch-ai-rgb": "112,70,184", "--ch-ai-cyan": panelAreas.service.color, "--ch-ai-cyan-rgb": "8,117,122", "--ch-ai-soft": panelAreas.automation.soft,
  "--ch-accent": c.primary, "--ch-accent-rgb": "47,91,234", "--ch-accent-2": c.primaryHover, "--ch-accent-2-rgb": "36,73,200",
  "--ch-panel": c.surface, "--ch-panel-2": c.surface,
  "--ch-text": c.text, "--ch-text-rgb": "16,24,40", "--ch-muted": c.muted, "--ch-subtle": c.muted,
  "--ch-hover": "#F5F7FA",
  // Menu lateral marinho (paleta B, escolhida pelo titular em 19/11/2026).
  "--ch-sidebar-bg": "#0F1B33", "--ch-sidebar-fg": "#C5CEE0", "--ch-sidebar-strong": "#FFFFFF", "--ch-sidebar-muted": "#8492AE",
  "--ch-sidebar-hover": "rgba(255,255,255,0.06)", "--ch-sidebar-active-bg": "rgba(255,255,255,0.11)", "--ch-sidebar-active-fg": "#FFFFFF",
  "--ch-sidebar-border": "#1C2A47", "--ch-brand-mark-bg": "rgba(255,255,255,0.08)", "--ch-dropdown-bg": c.surface,
  "--ch-success": c.success, "--ch-success-rgb": "24,118,93", "--ch-success-soft": c.successSoft,
  "--ch-warning": c.warning, "--ch-warning-rgb": "145,98,21", "--ch-warning-soft": c.warningSoft,
  "--ch-danger": c.danger, "--ch-danger-rgb": "179,60,74", "--ch-danger-soft": c.dangerSoft,
  "--ch-info": c.primary, "--ch-info-rgb": "47,91,234", "--ch-info-soft": c.primarySoft,
  "--ch-chart-1": c.primary, "--ch-chart-2": "#338574", "--ch-chart-3": "#8070A8", "--ch-chart-4": "#A67E42", "--ch-chart-5": "#54728F",
  "--ch-chart-warning": c.warning, "--ch-chart-danger": c.danger, "--ch-chart-grid": c.border, "--ch-chart-axis": c.muted,
  "--background": c.canvas, "--foreground": c.text, "--card": c.surface, "--card-foreground": c.text,
  "--popover": c.surface, "--popover-foreground": c.text,
  "--primary": c.primary, "--primary-foreground": "#FFFFFF", "--secondary": c.inset, "--secondary-foreground": c.text,
  "--muted": c.inset, "--muted-foreground": c.muted, "--accent": c.primarySoft, "--accent-foreground": c.primary,
  "--destructive": c.danger, "--border": c.border, "--input": c.borderStrong, "--ring": c.primary,
  "--chart-1": "var(--ch-chart-1)", "--chart-2": "var(--ch-chart-2)", "--chart-3": "var(--ch-chart-3)", "--chart-4": "var(--ch-chart-4)", "--chart-5": "var(--ch-chart-5)",
} as CSSProperties;
