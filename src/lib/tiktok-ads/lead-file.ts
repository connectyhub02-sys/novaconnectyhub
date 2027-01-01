/** The file of leads TikTok delivers (pure code). */
export function parseCsv(text: string) {
  const out: string[][] = []; let row: string[] = [], cell = "", quoted = false; const t = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some(Boolean)) out.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some(Boolean)) out.push(row); return out;
}
const known: Record<string, string> = { name: "full_name", "full name": "full_name", nome: "full_name", "nome completo": "full_name", "first name": "first_name", surname: "last_name", "last name": "last_name", sobrenome: "last_name", email: "email", "e-mail": "email", "phone number": "phone_number", phone: "phone_number", telefone: "phone_number", "número de telefone": "phone_number", city: "city", cidade: "city" };
const system = ["lead id", "created_time", "ad_id", "ad_name", "adgroup_id", "adgroup_name", "campaign_id", "campaign_name", "form_id", "form_name"];
export type FormLead = { id: string; at: string | null; campaignId: string | null; campaignName: string | null; formName: string | null; data: { display_name: string; email: string | null; phone: string | null; city: string | null; field_data: Record<string, string[]> } };
export function parseLeads(text: string): FormLead[] {
  const [head = [], ...list] = parseCsv(text), titles = head.map(h => h.trim()), at = (r: string[], name: string) => r[titles.findIndex(t => t.toLowerCase().replace(/_/g, " ") === name.replace(/_/g, " "))]?.trim() || null;
  return list.flatMap(r => {
    const id = at(r, "lead id"); if (!id || id.length > 100) return [];
    const fields: Record<string, string[]> = {}; titles.forEach((t, i) => { const v = r[i]?.trim(), low = t.toLowerCase(); if (t && v && !system.some(k => k.replace(/_/g, " ") === low.replace(/_/g, " "))) fields[(known[low] ?? t).slice(0, 200)] ??= [v.slice(0, 4000)]; });
    const one = (k: string) => fields[k]?.[0] ?? null, when = Date.parse((at(r, "created_time") ?? "").replace(/\(UTC([+-]\d\d:\d\d)\)/, "$1").replace(" ", "T"));
    return [{ id, at: Number.isNaN(when) ? null : new Date(when).toISOString(), campaignId: at(r, "campaign_id"), campaignName: at(r, "campaign_name")?.slice(0, 200) ?? null, formName: at(r, "form_name")?.slice(0, 200) ?? null,
      data: { display_name: (one("full_name") ?? ([one("first_name"), one("last_name")].filter(Boolean).join(" ") || "Lead TikTok")).slice(0, 200), email: one("email"), phone: one("phone_number"), city: one("city"), field_data: fields } }];
  });
}
