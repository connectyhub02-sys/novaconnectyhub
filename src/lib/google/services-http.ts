import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
const deadline = new AsyncLocalStorage<number>();
export function withGoogleServiceDeadline<T>(task: () => Promise<T>) { return deadline.run(Date.now() + 180000, task); }
export class GoogleServiceError extends Error {
  constructor(message: string, public status: number, public reason: string) { super(message); }
}
const allowedHosts = new Set(["mybusinessaccountmanagement.googleapis.com", "mybusinessbusinessinformation.googleapis.com",
  "businessprofileperformance.googleapis.com", "mybusiness.googleapis.com", "merchantapi.googleapis.com", "adsense.googleapis.com", "tagmanager.googleapis.com"]);
export async function serviceRequest<T>(token: string, input: string, method = "GET", body?: unknown): Promise<T> {
  const url = new URL(input);
  const remaining = (deadline.getStore() ?? Date.now() + 20000) - Date.now();
  if (remaining <= 0) throw new Error("Tempo desta execução concluído. Os próximos itens continuam na próxima sincronização.");
  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) || url.port || url.username || url.password) throw new Error("Destino Google inválido.");
  const response = await fetch(url, { method, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(Math.max(1, Math.min(20000, remaining))), headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const info = data.error?.details?.find((d: { reason?: string }) => d.reason);
    const reason = String(info?.metadata?.REASON || info?.reason || data.error?.status || "GOOGLE_ERROR");
    const detail = reason === "GCP_NOT_REGISTERED" ? "A autorização Google está válida. Falta concluir o registro único do projeto da ConnectyHub na Merchant API." : reason === "SERVICE_DISABLED" ? "Esta API ainda precisa ser ativada no projeto Google da ConnectyHub." : response.status === 401 ? "Reconecte a conta Google." : response.status === 403 ? "O Google não autorizou esta operação. Confira a permissão concedida, o acesso à conta e o cadastro do serviço." : response.status === 429 ? "Limite de consultas do Google atingido. Tente novamente mais tarde." : `O Google recusou a operação (${response.status}, ${reason}). Revise a configuração do serviço.`;
    throw new GoogleServiceError(detail, response.status, reason);
  }
  return data as T;
}
export async function serviceList<T>(token: string, input: string, key: string): Promise<T[]> {
  const result: T[] = [], url = new URL(input);
  for (let page = 0; page < 50; page++) {
    const data = await serviceRequest<Record<string, unknown>>(token, url.toString());
    const entries = data[key];
    if (entries !== undefined && !Array.isArray(entries)) throw new Error("Resposta inesperada do Google.");
    result.push(...(entries as T[] || []));
    if (!data.nextPageToken) return result;
    url.searchParams.set("pageToken", String(data.nextPageToken));
  }
  throw new Error("A consulta excedeu o limite de páginas. Nenhuma sincronização parcial foi aplicada.");
}
