/** How a browser without a name is called in every screen. */
export const siteVisitorName = (id: string) => `Visitante ${id.replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase()}`;
const brands: Record<string, string> = { android: "Android", ios: "iPhone ou iPad", windows: "Windows", macos: "Mac", linux: "Linux", chrome: "Chrome", safari: "Safari", edge: "Edge", firefox: "Firefox" };
export function siteVisitorDevice(row: { device_type: string | null; os: string | null; browser: string | null }) {
  const kind = row.device_type === "mobile" ? "Celular" : row.device_type === "tablet" ? "Tablet" : row.device_type ? "Computador" : null;
  return [kind, ...[row.os, row.browser].map(v => v && v !== "unknown" ? brands[v] ?? v : null)].filter(Boolean).join(" · ") || "—";
}
