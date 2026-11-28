export type PreparedAdsConversion = {
  customerId: string; resourceName: string; name: string; category: string;
  event: "sign_up" | "begin_checkout"; adsConversionId: string; label: string;
  primary: boolean; status: string;
};

/** Parse identifiers, never execute or render Google's returned HTML. */
export function conversionDestination(snippets: { eventSnippet?: string }[] = []) {
  const targets = new Set(snippets.flatMap(s => [...(s.eventSnippet || "").matchAll(/['"]send_to['"]\s*:\s*['"](AW-\d{6,15}\/([A-Za-z0-9_-]{4,64}))['"]/g)].map(m => m[1])));
  if (targets.size !== 1) return null;
  const [adsConversionId, label] = [...targets][0].split("/");
  return { adsConversionId, label };
}

export function preparedConversionName(org: string, platform: boolean) {
  if (!/^[a-f0-9-]{36}$/i.test(org)) throw new Error("Organização inválida.");
  return `ConnectyHub ${platform ? "Cadastro" : "Pedido iniciado"} ${org}`;
}

export function conversionCreate(org: string, platform: boolean) {
  return { name: preparedConversionName(org, platform), type: "WEBPAGE", category: platform ? "SIGNUP" : "BEGIN_CHECKOUT",
    status: "ENABLED", primaryForGoal: false, countingType: "ONE_PER_CLICK",
    valueSettings: { defaultValue: 0, alwaysUseDefaultValue: true } };
}

export function sameWebPage(first: string, second: string) {
  try {
    const a = new URL(first), b = new URL(second);
    return a.origin === b.origin && a.pathname.replace(/\/$/, "") === b.pathname.replace(/\/$/, "") && !a.username && !a.password;
  } catch { return false; }
}

export function savedConversion(value: unknown, customerId: string): PreparedAdsConversion | null {
  const v = value as PreparedAdsConversion | null;
  if (!v || v.customerId !== customerId || !new RegExp(`^customers/${customerId}/conversionActions/\\d+$`).test(v.resourceName)
    || !/^AW-\d{6,15}$/.test(v.adsConversionId) || !/^[A-Za-z0-9_-]{4,64}$/.test(v.label)
    || !["sign_up", "begin_checkout"].includes(v.event)) return null;
  return v;
}
