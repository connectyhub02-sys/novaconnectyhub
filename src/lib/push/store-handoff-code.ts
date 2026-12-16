/** Short code a store visitor carries into WhatsApp, e.g. "(atendimento K7P2QX)". No 0/O/1/I to avoid typos. */
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const pattern = /\s*\(atendimento ([A-HJ-NP-Z2-9]{6}|[a-f0-9]{24})\)\s*$/;

export function createStoreHandoffCode(random: (max: number) => number = max => Math.floor(Math.random() * max)) {
  return Array.from({ length: 6 }, () => alphabet[random(alphabet.length)]).join("");
}

export function appendStoreHandoffCode(text: string, code: string) {
  return `${text.replace(pattern, "").trimEnd()} (atendimento ${code})`;
}

export function readStoreHandoffCode(text: string | null | undefined) {
  return text ? pattern.exec(text)?.[1] ?? null : null;
}

export function stripStoreHandoffCode(text: string) {
  return text.replace(pattern, "").trimEnd();
}
