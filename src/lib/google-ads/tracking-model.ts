/** Codes added to the end of the links, so other reports know the click came from this campaign (pure code). */
export const standardSuffix = "utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}";
export function cleanSuffix(raw: unknown) { return String(raw ?? "").trim().replace(/^[?&]+/, "").slice(0, 2048); }
export function suffixProblem(v: string): string | null {
  if (!v) return null;
  if (/\s/.test(v)) return "O código não pode ter espaço. Use hífen no lugar.";
  if (/[#?<>"]/.test(v) || /^https?:/i.test(v)) return "Coloque só os códigos, sem o endereço da página. Ex.: utm_source=google";
  if (v.split("&").some(p => !/^[^=&]+=[^=&]*$/.test(p))) return "Cada código precisa de nome e valor, separados por &. Ex.: utm_source=google&utm_medium=cpc";
  return null;
}
/** The page with the codes, as the visitor would see it. */
export function linkWith(url: string, suffix: string) {
  const sample: Record<string, string> = { campaignid: "123456", creative: "789", keyword: "dentista", adgroupid: "456", device: "m", matchtype: "p", network: "g" };
  const codes = suffix.replace(/\{(\w+)\}/g, (all, k: string) => sample[k] ?? all); if (!codes) return url; return `${url}${url.includes("?") ? "&" : "?"}${codes}`;
}
