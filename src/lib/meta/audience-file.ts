/**
 * Customer spreadsheet for a Meta audience, read and hashed in the browser: only SHA-256 values leave the computer.
 * Phone: digits with country code (Brazilian numbers without it get 55). E-mail: trimmed and lowercase.
 */
export function normalizePhone(raw: string) {
  let p = raw.replace(/\D/g, "").replace(/^0+/, "");
  if (p.length === 10 || p.length === 11) p = "55" + p;
  return /^\d{12,15}$/.test(p) ? p : "";
}
export const normalizeEmail = (raw: string) => { const e = raw.trim().toLowerCase(); return /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(e) ? e : ""; };
/** One contact per line; columns separated by comma, semicolon or tab, in any order. */
export function readContacts(text: string) {
  const rows: [string, string][] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/).slice(0, 60000)) {
    if (!line.trim()) continue;
    const cells = line.split(/[,;\t]/).map(c => c.replace(/^"|"$/g, "").trim());
    const email = cells.map(normalizeEmail).find(Boolean) ?? "";
    const phone = cells.filter(c => !c.includes("@")).map(normalizePhone).find(Boolean) ?? "";
    if (phone || email) rows.push([phone, email]); else skipped++;
  }
  const unique = [...new Map(rows.map(r => [r.join("|"), r])).values()];
  return { rows: unique.slice(0, 50000), skipped, tooMany: unique.length > 50000 };
}
export async function sha256(value: string) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function hashContacts(rows: [string, string][]) {
  const out: [string, string][] = [];
  for (const [p, e] of rows) out.push([p ? await sha256(p) : "", e ? await sha256(e) : ""]);
  return out;
}
