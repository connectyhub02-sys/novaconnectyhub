/* Quality of an official WhatsApp number and of a Pixel, in the panel's words. Pure: used by the server, the screens and the tests. */

export type QualityTone = "good" | "warn" | "bad" | "none";
const ratings: Record<string, { label: string; tone: QualityTone; hint: string }> = {
  GREEN: { label: "Alta", tone: "good", hint: "As pessoas estão recebendo bem as suas mensagens." },
  YELLOW: { label: "Média", tone: "warn", hint: "Parte das pessoas bloqueou ou denunciou mensagens. Diminua o ritmo e envie só para quem pediu contato." },
  RED: { label: "Baixa", tone: "bad", hint: "Muita gente bloqueou ou denunciou. A Meta pode pausar modelos, recusar mensagens e segurar o aumento do limite. Pare as campanhas frias e revise a lista e o texto." },
};
/** Meta answers UNKNOWN (or NA) while the number has too few recent messages to be rated. */
export function numberQuality(rating: unknown) {
  const key = String(rating ?? "");
  if (Object.hasOwn(ratings, key)) return ratings[key];
  if (key === "UNKNOWN" || key === "NA") return { label: "Sem nota ainda", tone: "none" as const, hint: "A Meta dá a nota depois que o número envia mensagens suficientes. Não é um problema." };
  return { label: "Indisponível", tone: "none" as const, hint: "A Meta não informou a qualidade agora. Atualize em alguns minutos." };
}
export function sendingState(state: unknown): { label: string; tone: QualityTone } {
  if (state === "AVAILABLE") return { label: "Liberado", tone: "good" };
  if (state === "LIMITED") return { label: "Limitado", tone: "warn" };
  if (state === "BLOCKED") return { label: "Bloqueado", tone: "bad" };
  return { label: "Não informado", tone: "none" };
}

const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const rows = (v: unknown) => (Array.isArray(v) ? v : []).map(record);
const percent = (v: unknown) => { const n = Number(record(v).percentage); return record(v).percentage != null && Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null; };

const keys: Record<string, string> = { email: "E-mail", phone: "Telefone", phone_number: "Telefone", external_id: "Código do visitante", ip_address: "Endereço de internet (IP)", client_ip_address: "Endereço de internet (IP)", user_agent: "Navegador", client_user_agent: "Navegador", fbp: "Cookie do navegador (fbp)", fbc: "Clique no anúncio (fbc)", first_name: "Nome", last_name: "Sobrenome", city: "Cidade", state: "Estado", zip: "CEP", zip_code: "CEP", country: "País", date_of_birth: "Nascimento", gender: "Gênero", fb_login_id: "Login do Facebook" };
export type PixelEventQuality = { event: string; score: number | null; keys: { id: string; label: string; coverage: number | null }[]; issues: { name: string; percent: number | null }[]; serverCoverage: number | null; serverGoal: number | null; realTime: boolean | null };

/** Events that say the most about sales come first. */
const priority = ["Purchase", "Lead", "CompleteRegistration", "InitiateCheckout", "AddToCart", "ViewContent", "PageView"];
export function parsePixelQuality(body: unknown): PixelEventQuality[] {
  return rows(record(body).web).filter(e => typeof e.event_name === "string" && e.event_name).map(e => {
    const match = record(e.event_match_quality), score = Number(match.composite_score), coverage = record(e.event_coverage), goal = Number(coverage.goal_percentage), pace = record(e.data_freshness).upload_frequency;
    return { event: String(e.event_name).slice(0, 80), score: match.composite_score != null && Number.isFinite(score) ? Math.round(Math.max(0, Math.min(10, score)) * 10) / 10 : null,
      keys: rows(match.match_key_feedback).filter(k => typeof k.identifier === "string").slice(0, 20).map(k => ({ id: String(k.identifier), label: keys[String(k.identifier)] ?? String(k.identifier).replace(/_/g, " ").slice(0, 40), coverage: percent(k.coverage) })),
      issues: rows(match.diagnostics).filter(d => d.name).slice(0, 6).map(d => ({ name: String(d.name).slice(0, 160), percent: percent(d) })),
      serverCoverage: percent(coverage), serverGoal: coverage.goal_percentage != null && Number.isFinite(goal) ? goal : null, realTime: typeof pace === "string" ? pace === "real_time" : null };
  }).sort((a, b) => rank(a.event) - rank(b.event));
}
const rank = (event: string) => { const i = priority.indexOf(event); return i < 0 ? priority.length : i; };
/** The panel's own bands for Meta's 0 to 10 score. */
export function pixelScore(score: number | null): { label: string; tone: QualityTone } {
  if (score === null) return { label: "Sem nota ainda", tone: "none" };
  return score >= 8 ? { label: "Ótima", tone: "good" } : score >= 6 ? { label: "Boa", tone: "good" } : score >= 4 ? { label: "Regular", tone: "warn" } : { label: "Baixa", tone: "bad" };
}
/** Customer details that most help Meta recognize who bought and are missing in part of the events. */
export function missingKeys(event: PixelEventQuality) {
  return (["email", "phone", "fbc"] as const).filter(id => { const k = event.keys.find(x => x.id === id || (id === "phone" && x.id === "phone_number")); return !k || (k.coverage ?? 0) < 50; }).map(id => keys[id]);
}
