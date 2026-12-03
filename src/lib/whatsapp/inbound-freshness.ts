type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue => value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : {};

// Provider history can arrive with event=messages. Never interpret a sync batch
// as a new request, even when its timestamps happen to be recent.
export function historicalWhatsappPayload(payload: unknown, eventType = ""): boolean {
  if (/history|catchup|catch.up/i.test(eventType)) return true;
  const root = record(payload);
  const candidates = [root, record(root.data), record(root.message), record(root.raw)];
  return candidates.some(value =>
    ["batchHistoryStatus", "batch_history_status", "historySync", "history_sync", "reconnect_catchup"].some(key => value[key] !== undefined && value[key] !== null && value[key] !== false)
    || value.isHistory === true || value.is_history === true
    || /history|catchup|catch.up/i.test(String(value.event ?? value.EventType ?? value.eventType ?? "")),
  );
}

export const MAX_LIVE_INBOUND_AGE_MS = 15 * 60 * 1000;
export function whatsappInboundBlockReason(input: {
  payload?: unknown; eventType?: string; occurredAt?: string | null;
  instanceCreatedAt?: string | null; now?: number;
}): string | null {
  if (historicalWhatsappPayload(input.payload, input.eventType)) return "history_sync";
  const timestamp = Date.parse(input.occurredAt ?? "");
  const now = input.now ?? Date.now();
  if (!Number.isFinite(timestamp) || timestamp > now + 60_000) return "invalid_message_time";
  const created = Date.parse(input.instanceCreatedAt ?? "");
  if (Number.isFinite(created) && timestamp < created) return "before_instance_created";
  return now - timestamp > MAX_LIVE_INBOUND_AGE_MS ? "old_message" : null;
}
