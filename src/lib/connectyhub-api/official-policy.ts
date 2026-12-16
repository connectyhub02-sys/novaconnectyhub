export const officialApiScopes = ["whatsapp:read", "whatsapp:templates:write", "whatsapp:media:write", "whatsapp:messages:send", "whatsapp:authentication:send", "meta:read", "meta:connect", "meta:whatsapp:write", "meta:inbox:send", "meta:comments:moderate", "meta:publish", "meta:leads:write", "meta:events:write", "meta:ads:write", "meta:catalog:write", "webhooks:read", "webhooks:write"] as const;
export function officialIdempotency(value: string | null) {
  if (!value || !/^[A-Za-z0-9_.:-]{8,128}$/.test(value)) throw new Error("Idempotency-Key obrigatório: 8–128 letras, números, ponto, dois-pontos, traço ou sublinhado.");
  return value;
}
export function officialApiBody(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Informe um objeto JSON.");
  const body = value as Record<string, unknown>;
  if (typeof body.connection_id !== "string" || !/^\d{5,30}$/.test(body.connection_id)) throw new Error("connection_id obrigatório.");
  return body;
}
export function canonicalOfficialJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalOfficialJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${canonicalOfficialJson((value as Record<string,unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
