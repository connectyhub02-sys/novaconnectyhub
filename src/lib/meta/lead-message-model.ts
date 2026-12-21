/** First WhatsApp message to a form lead: the owner's choices and the pure helpers. */
export type LeadMessageSettings = {
  enabled: boolean;
  channel: "official" | "scanned";
  /** Official number: an approved template, its language and the values of its variables ({nome}, {empresa}). */
  templateName: string; language: string; parameters: string[];
  /** Scanned WhatsApp: free text with {nome} and {empresa}. */
  text: string;
  /** How the form told the person they would be contacted on WhatsApp (kept with every send). */
  consentNote: string;
  /** Empty: every form of the Page. */
  forms: string[];
};
export const defaultLeadMessage: LeadMessageSettings = { enabled: false, channel: "scanned", templateName: "", language: "pt_BR", parameters: [],
  text: "Oi, {nome}! Aqui é da {empresa}. Recebemos seu cadastro e já vamos te atender por aqui. Como podemos ajudar?", consentNote: "", forms: [] };
const rec = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

export function readLeadMessage(raw: unknown): LeadMessageSettings {
  const r = rec(raw);
  return { enabled: r.enabled === true, channel: r.channel === "official" ? "official" : "scanned", templateName: str(r.templateName, 512), language: str(r.language, 15) || "pt_BR",
    parameters: (Array.isArray(r.parameters) ? r.parameters : []).map(p => str(p, 200)).slice(0, 10), text: str(r.text, 1000) || defaultLeadMessage.text,
    consentNote: str(r.consentNote, 500), forms: (Array.isArray(r.forms) ? r.forms : []).map(String).filter(f => /^\d{5,30}$/.test(f)).slice(0, 100) };
}
/** Checks before saving: nothing is sent without the consent note and the message itself. */
export function parseLeadMessage(raw: unknown): LeadMessageSettings {
  const s = readLeadMessage(raw);
  if (!s.enabled) return s;
  if (s.consentNote.length < 10) throw Error("Conte como o formulário avisa que a pessoa será chamada no WhatsApp (pelo menos 10 letras).");
  if (s.channel === "official" && !s.templateName) throw Error("Escolha um modelo aprovado do número oficial.");
  if (s.channel === "scanned" && s.text.length < 10) throw Error("Escreva a mensagem (pelo menos 10 letras).");
  return s;
}
/** {nome} is the first name the person typed; {empresa} the company name. */
export function fillLeadText(text: string, values: { name: string; company: string }) {
  const first = values.name.trim().split(/\s+/)[0] || "tudo bem";
  return text.replace(/\{nome\}/gi, first.slice(0, 60)).replace(/\{empresa\}/gi, values.company.slice(0, 120));
}
/** Brazilian numbers typed in the form (with or without 55, with or without the leading zero). */
export function leadPhone(raw: string | null | undefined) {
  let d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return /^[1-9]\d{11,14}$/.test(d) ? d : null;
}
