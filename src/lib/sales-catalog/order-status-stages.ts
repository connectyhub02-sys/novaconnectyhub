// Stages the responsible person reports with one tap after a sale. The tap is a fact the
// system records; the agent then tells the customer in its own words.

type JsonRecord = Record<string, unknown>;

export type OrderStatusStageId = "preparing" | "out_for_delivery" | "shipped" | "ready_for_pickup" | "delivered" | "picked_up";
export type OrderStatusStage = { id: OrderStatusStageId; label: string; event: string; fulfillmentStatus: "in_progress" | "fulfilled" };
export type OrderStatusKind = "local_delivery" | "freight" | "pickup";

const record = (value: unknown): JsonRecord => value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};

const stagesByKind: Record<OrderStatusKind, OrderStatusStage[]> = {
  local_delivery: [
    { id: "preparing", label: "Em preparo", event: "o pedido está em preparo", fulfillmentStatus: "in_progress" },
    { id: "out_for_delivery", label: "Saiu para entrega", event: "o pedido saiu para entrega", fulfillmentStatus: "in_progress" },
    { id: "delivered", label: "Entregue", event: "o pedido foi entregue", fulfillmentStatus: "fulfilled" },
  ],
  freight: [
    { id: "preparing", label: "Em separação", event: "o pedido está sendo separado para envio", fulfillmentStatus: "in_progress" },
    { id: "shipped", label: "Enviado", event: "o pedido foi enviado", fulfillmentStatus: "in_progress" },
    { id: "delivered", label: "Entregue", event: "o pedido foi entregue", fulfillmentStatus: "fulfilled" },
  ],
  pickup: [
    { id: "preparing", label: "Em preparo", event: "o pedido está em preparo", fulfillmentStatus: "in_progress" },
    { id: "ready_for_pickup", label: "Pronto p/ retirada", event: "o pedido está pronto para retirada na loja", fulfillmentStatus: "in_progress" },
    { id: "picked_up", label: "Retirado", event: "o pedido foi retirado", fulfillmentStatus: "fulfilled" },
  ],
};

export const orderStatusButtonPrefix = "chs";
/** Marker the responsible's text fallback relies on; the digit reply is only read right after it. */
export const orderStatusDigitHint = "ou responda 1, 2 ou 3";

/** Physical orders only: digital products and services have no delivery to report. */
export function resolveOrderStatusKind(input: { items: Array<{ fulfillment?: unknown }>; metadata?: unknown; shippingMethod?: string | null }): OrderStatusKind | null {
  if (!input.items.some(item => record(item.fulfillment).mode === "physical")) return null;
  const metadata = record(input.metadata);
  const quote = record(metadata.shipping_quote ?? metadata.initial_shipping);
  const method = `${input.shippingMethod ?? ""} ${typeof quote.name === "string" ? quote.name : ""}`;
  if (quote.pickup === true || /retirad[ao]|pickup/i.test(method)) return "pickup";
  if (Number(quote.maxDays) > 0) return "freight";
  return "local_delivery";
}

export function orderStatusStages(kind: OrderStatusKind) {
  return stagesByKind[kind];
}

export function findOrderStatusStage(id: string): OrderStatusStage | null {
  for (const stages of Object.values(stagesByKind)) {
    const stage = stages.find(item => item.id === id);
    if (stage) return stage;
  }
  return null;
}

export function buildOrderStatusChoices(orderId: string, kind: OrderStatusKind) {
  return orderStatusStages(kind).map(stage => `${stage.label}|${orderStatusButtonPrefix}:${orderId}:${stage.id}`);
}

export function buildOrderStatusPromptFooter(kind: OrderStatusKind) {
  const labels = orderStatusStages(kind).map((stage, index) => `${index + 1}. ${stage.label}`).join("\n");
  return `Quando o pedido avançar, toque no botão (${orderStatusDigitHint}) e eu aviso o cliente:\n${labels}`;
}

const buttonIdPattern = new RegExp(`^${orderStatusButtonPrefix}:([0-9a-f-]{36}):([a-z_]+)$`);

/** A tapped button's id matching the pattern, wherever the provider puts it. Quoted buttons are never a choice. */
export function readButtonId(payload: unknown, pattern: RegExp): RegExpMatchArray | null {
  const seen = new Set<unknown>();
  const visit = (value: unknown, depth: number): RegExpMatchArray | null => {
    if (depth > 6 || !value || seen.has(value)) return null;
    if (typeof value === "string") return value.trim().match(pattern);
    if (typeof value !== "object") return null;
    seen.add(value);
    for (const [key, child] of Object.entries(value as JsonRecord)) {
      // The original message (with every available button) travels as quoted context.
      if (/^(quoted|contextInfo|quotedMessage|choices|buttons)$/i.test(key)) continue;
      if (key === "paramsJson" && typeof child === "string") {
        try { const found = visit(JSON.parse(child), depth + 1); if (found) return found; } catch { /* malformed reply */ }
        continue;
      }
      const found = visit(child, depth + 1);
      if (found) return found;
    }
    return null;
  };
  return visit(payload, 0);
}

/** A tapped status button, wherever the provider puts the selected id. Quoted buttons are never a choice. */
export function readOrderStatusButton(payload: unknown): { orderId: string; stage: OrderStatusStage } | null {
  const match = readButtonId(payload, buttonIdPattern);
  const stage = match ? findOrderStatusStage(match[2]) : null;
  return match && stage ? { orderId: match[1], stage } : null;
}

export function readOrderStatusDigit(text: string | null | undefined): 1 | 2 | 3 | null {
  const value = (text ?? "").trim().replace(/[.)!]+$/, "");
  return value === "1" || value === "2" || value === "3" ? Number(value) as 1 | 2 | 3 : null;
}

/** A carrier tracking code sent right after "Enviado": letters and digits, no spaces, at least one digit. */
export function readTrackingCode(text: string | null | undefined): string | null {
  const value = (text ?? "").trim().replace(/^(c[oó]digo|rastreio|rastreamento)\s*[:\-]?\s*/i, "");
  if (!/^[A-Za-z0-9-]{8,35}$/.test(value) || !/\d/.test(value)) return null;
  return value.toUpperCase();
}

export type OrderStatusTimelineEntry = { stage: OrderStatusStageId; label: string; at: string; by_phone: string | null; source: "responsible_button" | "responsible_digit" };

export function readOrderStatusTimeline(metadata: unknown): OrderStatusTimelineEntry[] {
  const value = record(metadata).fulfillment_timeline;
  return Array.isArray(value) ? value.filter((entry): entry is OrderStatusTimelineEntry => Boolean(entry && typeof entry === "object" && typeof (entry as JsonRecord).stage === "string" && typeof (entry as JsonRecord).at === "string")) : [];
}

/** Plain notice used only when the agent's own wording cannot be generated. */
export function fallbackOrderStatusLeadText(stage: OrderStatusStage, firstName: string | null, trackingCode?: string | null) {
  const greeting = firstName ? `${firstName}, ` : "";
  const texts: Record<OrderStatusStageId, string> = {
    preparing: `${greeting}seu pedido já está em preparo.`,
    out_for_delivery: `${greeting}seu pedido acabou de sair para entrega.`,
    shipped: `${greeting}seu pedido foi enviado.`,
    ready_for_pickup: `${greeting}seu pedido está pronto para retirada.`,
    delivered: `${greeting}seu pedido consta como entregue. Qualquer coisa, é só me chamar por aqui.`,
    picked_up: `${greeting}seu pedido consta como retirado. Obrigado pela preferência!`,
  };
  const text = texts[stage.id];
  return trackingCode ? `${text} Código de rastreio: ${trackingCode}.` : text;
}

/** The agent's message must be short, without links and without inventing a tracking code. */
export function validateOrderStatusLeadText(text: string | null | undefined, trackingCode?: string | null) {
  const value = (text ?? "").replace(/^["'\s]+|["'\s]+$/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!value || value.length > 500 || /https?:\/\/|www\./i.test(value)) return null;
  if (!trackingCode && /rastreio|rastreamento|c[oó]digo de/i.test(value)) return null;
  if (trackingCode && !value.toUpperCase().includes(trackingCode)) return `${value} Código de rastreio: ${trackingCode}.`;
  return value;
}
