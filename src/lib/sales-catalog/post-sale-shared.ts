/** Pure post-sale request data: read by the agent memory and by the request handler. */

type JsonRecord = Record<string, unknown>;
const record = (value: unknown): JsonRecord => value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;

export type PostSaleRequestType = "cancelamento" | "reembolso" | "troca" | "problema";
export type PostSaleRequestStatus = "open" | "approved" | "declined" | "human";
export type PostSaleRequest = {
  id: string; type: PostSaleRequestType; reason: string; summary: string | null; status: PostSaleRequestStatus;
  requested_at: string; decided_at?: string | null; decided_by?: string | null; notified_phones: string[]; run_id: string | null;
};
export const postSaleRequestTypes: PostSaleRequestType[] = ["cancelamento", "reembolso", "troca", "problema"];
export const postSaleTypeLabels: Record<PostSaleRequestType, string> = { cancelamento: "cancelamento", reembolso: "reembolso", troca: "troca", problema: "problema com o pedido" };
export const postSaleStatusLabels: Record<PostSaleRequestStatus, string> = {
  open: "aguardando o responsável", approved: "aprovado pelo responsável", declined: "não aprovado pelo responsável", human: "o responsável vai falar com o cliente",
};
export function readPostSaleRequests(metadata: unknown): PostSaleRequest[] {
  const list = record(metadata).post_sale_requests;
  if (!Array.isArray(list)) return [];
  return list.map(record).filter(item => text(item.id) && postSaleRequestTypes.includes(item.type as PostSaleRequestType)).map(item => ({
    id: String(item.id), type: item.type as PostSaleRequestType, reason: text(item.reason) ?? "", summary: text(item.summary),
    status: (["open", "approved", "declined", "human"].includes(String(item.status)) ? item.status : "open") as PostSaleRequestStatus,
    requested_at: text(item.requested_at) ?? "", decided_at: text(item.decided_at), decided_by: text(item.decided_by),
    notified_phones: Array.isArray(item.notified_phones) ? item.notified_phones.filter((phone): phone is string => typeof phone === "string") : [],
    run_id: text(item.run_id),
  }));
}

/** One line per request for the agent's memory of the order. */
export function describePostSaleRequests(requests: PostSaleRequest[], formatDate: (iso: string) => string) {
  return requests.slice(-3).map(request => `pos-venda: ${postSaleTypeLabels[request.type]} pedido em ${formatDate(request.requested_at)} (${postSaleStatusLabels[request.status]})`);
}
