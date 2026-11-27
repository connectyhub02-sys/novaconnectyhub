import "server-only";
export type GoogleWebStream = { id: string; name: string; measurementId: string; url: string };
export async function googleRead(token: string, url: string) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`O Google não disponibilizou este recurso (HTTP ${r.status}). Confira a autorização e a ativação do serviço.`);
  return r.json();
}
export async function analyticsStreams(token: string, propertyId: string): Promise<GoogleWebStream[]> {
  if (!/^\d{1,20}$/.test(propertyId)) throw new Error("Propriedade inválida.");
  const data = await googleRead(token, `https://analyticsadmin.googleapis.com/v1beta/properties/${propertyId}/dataStreams?pageSize=200`);
  if (data.nextPageToken) throw new Error("Esta propriedade excede o limite de fluxos. Selecione uma propriedade específica desta operação.");
  return (data.dataStreams ?? []).filter((s: { type: string }) => s.type === "WEB_DATA_STREAM")
    .map((s: { name: string; displayName: string; webStreamData: { measurementId: string; defaultUri: string } }) => ({ id: s.name, name: s.displayName, measurementId: s.webStreamData.measurementId, url: s.webStreamData.defaultUri || "" }));
}
export function hasGoogleScope(scopes: string[], scope: string) { return scopes.includes(scope) || scopes.includes(`https://www.googleapis.com/auth/${scope}`); }

/** These are discovery reads. Permission does not prove website/product approval or active serving. */
export const additionalGoogleServices = {
  merchant: { label: "Merchant Center", scope: "content", url: "https://merchantapi.googleapis.com/accounts/v1/accounts?pageSize=100", key: "accounts" },
  adsense: { label: "AdSense", scope: "adsense.readonly", url: "https://adsense.googleapis.com/v2/accounts?pageSize=100", key: "accounts" },
  tagmanager: { label: "Tag Manager", scope: "tagmanager.readonly", url: "https://tagmanager.googleapis.com/tagmanager/v2/accounts", key: "account" },
} as const;
export async function discoverAdditionalGoogleServices(token: string, scopes: string[]) {
  return Promise.all(Object.entries(additionalGoogleServices).map(async ([id, service]) => {
    if (!hasGoogleScope(scopes, service.scope)) return { id, label: service.label, status: "permission_required" as const, accounts: [], detail: "Esta conexão ainda não autoriza este serviço." };
    try {
      const data = await googleRead(token, service.url);
      const accounts = (data[service.key] ?? []).map((a: { name?: string; accountName?: string; displayName?: string; accountId?: string }) => ({ id: a.accountId || a.name || "", name: a.accountName || a.displayName || a.name || a.accountId || "" }));
      return { id, label: service.label, status: "available" as const, accounts, detail: `${accounts.length} conta(s) acessível(is).${data.nextPageToken ? " Há mais contas no Google." : ""}` };
    } catch (error) { return { id, label: service.label, status: "unavailable" as const, accounts: [], detail: error instanceof Error ? error.message : "Consulta indisponível." }; }
  }));
}
