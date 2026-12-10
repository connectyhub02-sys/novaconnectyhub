export function leadContactMessage(text: string, url: string, choices: string[] = []) {
  // The common transport separates navigation buttons from quick replies.
  // Keep the exit action explicit; never depend on a URL in the prose.
  return { text, choices: [...choices, `Sair da lista|${url}`] };
}

export function isExplicitLeadOptOut(text: string | null) {
  return /^(sair[ _]da[ _]lista|descadastrar|cancelar[ _]inscricao|stop|unsubscribe)[.!]?$/i.test(text?.trim() ?? "");
}

export function leadOptOutButtonReply(value: unknown): string | null {
  const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
  const root = record(value);
  // Inspect selected replies only. Quoted messages and their available buttons are not a decision.
  for (const item of [root, record(root.content), record(root.message)]) {
    const button = record(item.buttonsResponseMessage);
    const row = record(record(item.listResponseMessage).singleSelectReply);
    const interactive = record(item.interactiveResponseMessage);
    let native: Record<string, unknown> = {};
    try { native = record(JSON.parse(String(record(interactive.nativeFlowResponseMessage).paramsJson ?? "{}"))); } catch { /* malformed reply */ }
    if ([item.selectedButtonId, item.selectedRowId, button.selectedButtonId, row.selectedRowId, native.id].some(id => id === "sair_da_lista")) return "sair_da_lista";
  }
  // Quick replies of approved templates (official API on a coexistence number) arrive as
  // TemplateButtonReplyMessage, e.g. "cartao_1:Sair da lista". The stop choice is a decision.
  const selection = templateButtonSelection(value);
  if (selection && templateStopChoice.test(normalizeChoice(selection.text))) return "sair_da_lista";
  return null;
}

const templateStopChoice = /^(sair(?: da lista)?|parar|pare|stop|descadastrar|remover|nao quero receber(?: mais)?(?: mensagens)?)[.!\s]*$/i;
const normalizeChoice = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** The button a lead chose in a template, with the carousel card it belongs to when there is one. */
export function templateButtonSelection(value: unknown): { text: string; card: number | null; cardText: string | null } | null {
  const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
  const root = record(value);
  for (const item of [root, record(root.content), record(root.message), record(record(root.message).content)]) {
    const reply = record(item.templateButtonReplyMessage);
    const raw = [item.selectedID, item.selectedId, reply.selectedId, reply.selectedID, item.selectedDisplayText, reply.selectedDisplayText]
      .find((v): v is string => typeof v === "string" && v.trim().length > 0);
    if (!raw) continue;
    const match = raw.trim().match(/^cartao_(\d{1,2}):(.+)$/);
    const quoted = record(record(record(item.contextInfo).quotedMessage).interactiveMessage);
    const cardText = typeof record(quoted.body).text === "string" ? (record(quoted.body).text as string).trim().slice(0, 120) || null : null;
    return { text: (match ? match[2] : raw).trim().slice(0, 200), card: match ? Number(match[1]) : null, cardText };
  }
  return null;
}

/** Readable text for a template button reply, so people and agents see what was chosen and where. */
export function templateButtonReplyText(value: unknown) {
  const selection = templateButtonSelection(value);
  if (!selection) return null;
  if (!selection.card) return selection.text;
  return `${selection.text} · cartão ${selection.card}${selection.cardText ? ` (${selection.cardText})` : ""}`;
}

// Required actions must survive every delivery. A rejection is not permission
// to degrade the message or silently remove the unsubscribe action.
export async function sendLeadContactMessage<T extends { ok: boolean; status: number }>(
  send: (path: string, body: Record<string, unknown>) => Promise<T>,
  body: Record<string, unknown> & { text: string; choices: string[]; hideButtonLinks?: boolean },
  stillAllowed: () => Promise<boolean>,
) {
  if (!await stillAllowed()) throw new Error("Contato automático não autorizado.");
  const { hideButtonLinks: _legacy, ...payload } = body;
  void _legacy;
  return send("/send/menu", { ...payload, type: "button" });
}
