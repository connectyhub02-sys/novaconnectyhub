/**
 * Orkesio error contract: `{ error: <code>, message, ... }`. Which codes are worth repeating
 * comes from the Orkesio "Códigos de erro" page: repeat only temporary conditions,
 * never WhatsApp restrictions (repeating those makes a ban more likely).
 */
export type OrkesioErrorCode =
  | "rate_limited"
  | "unavailable"
  | "send_failed"
  | "disconnected"
  | "account_restricted"
  | "new_chat_limit"
  | "reachout_timelock"
  | "not_admin"
  | "not_found"
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "one_change_per_request"
  | (string & {});

const retryable = new Set<string>(["rate_limited", "unavailable"]);
/** Conditions that mean "stop sending new conversations from this number for now". */
const restriction = new Set<string>(["account_restricted", "new_chat_limit", "reachout_timelock"]);

export class OrkesioError extends Error {
  readonly status: number;
  readonly code: OrkesioErrorCode;
  readonly retryAfterSeconds: number | null;
  readonly data: unknown;

  constructor(input: { status: number; code: string; message: string; retryAfterSeconds?: number | null; data?: unknown }) {
    super(input.message);
    this.name = "OrkesioError";
    this.status = input.status;
    this.code = input.code;
    this.retryAfterSeconds = input.retryAfterSeconds ?? null;
    this.data = input.data;
  }

  get retryable() {
    return retryable.has(this.code) || (this.status >= 500 && this.status !== 501 && !restriction.has(this.code));
  }

  get isRestriction() {
    return restriction.has(this.code) || readProviderCode(this.data) === 463;
  }
}

function readProviderCode(data: unknown) {
  if (!data || typeof data !== "object") return null;
  const value = (data as Record<string, unknown>).provider_code;
  return typeof value === "number" ? value : null;
}

export function isOrkesioRestrictionCode(code: string | null | undefined) {
  return Boolean(code && restriction.has(code));
}

export function parseOrkesioError(status: number, data: unknown, retryAfterHeader: string | null): OrkesioError {
  const record = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  const code = typeof record.error === "string" && record.error ? record.error
    : typeof record.code === "string" && record.code ? record.code
      : status === 401 ? "unauthorized"
        : status === 403 ? "forbidden"
          : status === 404 ? "not_found"
            : status === 429 ? "rate_limited"
              : status >= 500 ? "unavailable"
                : "invalid_request";
  const message = typeof record.message === "string" && record.message ? record.message : `Orkesio respondeu ${status} (${code}).`;
  const retryAfter = retryAfterHeader && /^\d+$/.test(retryAfterHeader.trim()) ? Number(retryAfterHeader.trim()) : null;
  return new OrkesioError({ status, code, message, retryAfterSeconds: retryAfter, data });
}

/** Short Portuguese explanation for panel notices. */
export function describeOrkesioRestriction(code: string, until?: string | null) {
  const when = until ? ` até ${new Date(until).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}` : "";
  if (code === "new_chat_limit") return `O WhatsApp limitou novas conversas deste número${when}. Responda só quem já conversa com você.`;
  if (code === "reachout_timelock") return `O WhatsApp pausou o início de novas conversas deste número${when}. Responda só quem já conversa com você.`;
  if (code === "account_restricted") return `O WhatsApp restringiu este número para novas conversas${when}. Não envie mensagens a contatos novos.`;
  return `O WhatsApp restringiu este número${when}.`;
}
