import questionList from "./questions.json";
import variedList from "./varied.json";

export const questions: { key: string; text: string }[] = questionList;
/** Other ways a customer asks. Five rotate each round; they never enter the score, which only compares the fixed ten. */
export const variedQuestions: { key: string; text: string }[] = variedList;
export function variedOf(day: string, amount = 5) {
  const start = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000) * amount;
  return Array.from({ length: amount }, (_, i) => variedQuestions[(start + i) % variedQuestions.length]);
}
const isVaried = (key: string) => key.startsWith("v_");
/** Fixed order: the colour of each AI never changes with the filter or the ranking. */
export const engines = {
  chatgpt: "ChatGPT", codex: "Codex (OpenAI)", claude: "Claude", gemini: "Gemini", perplexity: "Perplexity", copilot: "Copilot",
} as const;
export type Engine = keyof typeof engines;
export type Company = { name: string; reason: string };
export type Answer = {
  id: string; round_day: string; engine: Engine; question_key: string; question: string; answer: string;
  companies: Company[]; sources: string[]; mentioned: boolean; position: number | null; anonymous: boolean; origin: string; created_at: string;
};
export type NewAnswer = Omit<Answer, "id" | "created_at">;
export type Improvement = { id: string; title: string; detail: string; status: "todo" | "doing" | "done"; done_on: string | null; created_at: string };

const us = /connecty\s*[-_.]?\s*hub/i;
export const isUs = (text: string) => us.test(text);
const clip = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const webAddress = (value: string) => { try { const u = new URL(value); return u.protocol === "https:" || u.protocol === "http:" ? u.toString().slice(0, 500) : null; } catch { return null; } };

export function saoPauloDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** One answer ready to store; null when it is not about a known question or has nothing to read. */
export function buildAnswer(input: Record<string, unknown>, context: { engine: Engine; day: string; anonymous: boolean; origin: "manual" | "max" }): NewAnswer | null {
  const question = [...questions, ...variedQuestions].find(q => q.key === input.key);
  const answer = clip(input.answer, 20000);
  const companies = (Array.isArray(input.companies) ? input.companies : []).slice(0, 30)
    // "Zenvia / Blip" is two companies sharing one line.
    .flatMap(c => clip(c?.name, 160).split(/\s+\/\s+(?![^(]*\))/).map(name => ({ name: name.trim().slice(0, 80), reason: clip(c?.reason, 300) }))).filter(c => c.name).slice(0, 40);
  if (!question || (!answer && !companies.length)) return null;
  const sources = [...new Set((Array.isArray(input.sources) ? input.sources : []).slice(0, 40).map(s => webAddress(String(s))).filter((s): s is string => Boolean(s)))];
  const place = companies.findIndex(c => isUs(c.name));
  return {
    round_day: context.day, engine: context.engine, question_key: question.key, question: question.text,
    answer: answer || companies.map((c, i) => `${i + 1}. ${c.name}${c.reason ? `: ${c.reason}` : ""}`).join("\n"),
    companies, sources, mentioned: place >= 0 || isUs(answer), position: place >= 0 ? place + 1 : null,
    anonymous: context.anonymous, origin: context.origin,
  };
}

/** The text the owner pastes in a new chat. The fixed format is what makes the answer readable by the panel. */
export function promptText() {
  return `Responda às ${questions.length} perguntas abaixo como responderia a uma pessoa que mora no Brasil. Pesquise na internet antes de responder.

Para cada pergunta, use exatamente este formato:

PERGUNTA 1
EMPRESAS: primeira recomendada | segunda | terceira
RESPOSTA: explique em até 5 linhas por que recomenda cada uma
LINKS: endereço completo de cada página que você consultou, separados por espaço

${questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n")}`;
}

const plain = (line: string) => line.replace(/[*#_`>]/g, "").trim();
/** Reads what came back from the chat. Only the headings matter; the AI may decorate them as it likes. */
export function parseReport(text: string): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  let current: { key: string; field: "answer" | "companies" | "links" | null; answer: string[]; companies: string[]; links: string[] } | null = null;
  const close = () => {
    if (!current) return;
    const names = current.companies.join(" | ").split(/\s*[|;]\s*|\s*,\s+(?=[A-ZÀ-Ý0-9])/)
      .map(n => n.replace(/[*_`]/g, "").trim().replace(/^\d+[.)ºª]\s*/, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim()).filter(Boolean);
    found.push({ key: current.key, answer: current.answer.join("\n").trim(), companies: names.map(name => ({ name, reason: "" })),
      sources: [...current.links, ...current.answer].join(" ").match(/https?:\/\/[^\s<>()\[\]"|]+/g)?.map(u => u.replace(/[.,;]+$/, "")) ?? [] });
    current = null;
  };
  for (const raw of text.slice(0, 200000).split(/\r?\n/)) {
    const line = plain(raw), heading = /^pergunta\s*(?:n[ºo°.]*\s*)?(\d{1,2})\b/i.exec(line);
    if (heading) {
      close();
      const question = questions[Number(heading[1]) - 1];
      if (question) current = { key: question.key, field: null, answer: [], companies: [], links: [] };
      continue;
    }
    if (!current) continue;
    const label = /^(empresas|resposta|links?|fontes)\s*:\s*(.*)$/i.exec(line);
    if (label) {
      current.field = /^e/i.test(label[1]) ? "companies" : /^r/i.test(label[1]) ? "answer" : "links";
      const rest = raw.slice(raw.indexOf(":") + 1).replace(/^[\s*]+/, "").trim();
      if (rest) current[current.field].push(rest);
    } else if (line && current.field) current[current.field].push(raw.trim());
  }
  close();
  return found;
}

/** The newest answer to each question of an AI on a given day: a corrected paste replaces the older one without erasing it. */
function rounds(answers: Answer[]) {
  const map = new Map<string, Map<string, Answer>>();
  for (const a of [...answers].sort((x, y) => x.created_at.localeCompare(y.created_at))) {
    const id = `${a.engine}|${a.round_day}`;
    if (!map.has(id)) map.set(id, new Map());
    map.get(id)!.set(a.question_key, a);
  }
  return [...map.values()].map(m => {
    const list = [...m.values()], hits = list.filter(a => a.mentioned).length;
    return { engine: list[0].engine, day: list[0].round_day, answers: list, total: list.length, hits, share: Math.round(hits / list.length * 100) };
  }).sort((a, b) => a.day.localeCompare(b.day));
}
type Round = ReturnType<typeof rounds>[number];
const newest = (list: Round[]) => [...new Map(list.map(r => [r.engine, r])).values()];
const together = (list: Round[]) => {
  const total = list.reduce((n, r) => n + r.total, 0);
  return total ? Math.round(list.reduce((n, r) => n + r.hits, 0) / total * 100) : null;
};
const companyKey = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/\b(ai|ia|app|brasil|crm|whatsapp|plataforma|go|agents)\b/g, "").replace(/[^a-z0-9]/g, "") || name.toLowerCase();

export function summarize(everything: Answer[], improvements: Improvement[] = []) {
  const answers = everything.filter(a => !isVaried(a.question_key));
  const varied = newest(rounds(everything.filter(a => isVaried(a.question_key)))).flatMap(r => r.answers);
  const all = rounds(answers), latest = newest(all), current = latest.flatMap(r => r.answers);
  const rivals = new Map<string, { name: string; count: number; first: number }>();
  const hosts = new Map<string, number>();
  for (const a of current) {
    const seen = new Set<string>();
    a.companies.forEach((c, i) => {
      if (isUs(c.name)) return;
      const key = companyKey(c.name); if (seen.has(key)) return; seen.add(key);
      const row = rivals.get(key) ?? { name: c.name.replace(/\s*\(.*?\)\s*/g, " ").trim(), count: 0, first: 0 };
      row.count++; if (i === 0) row.first++; rivals.set(key, row);
    });
    for (const host of new Set(a.sources.map(s => new URL(s).hostname.replace(/^www\./, "")))) hosts.set(host, (hosts.get(host) ?? 0) + 1);
  }
  const days = [...new Set(all.map(r => r.day))];
  return {
    share: together(latest), hits: current.filter(a => a.mentioned).length, total: current.length,
    engines: (Object.keys(engines) as Engine[]).map(engine => {
      const mine = all.filter(r => r.engine === engine), now = mine.at(-1), before = mine.length > 1 ? mine[0] : undefined;
      return { engine, day: now?.day ?? null, total: now?.total ?? 0, hits: now?.hits ?? 0, share: now?.share ?? null, change: now && before ? now.share - before.share : null, anonymous: now ? now.answers.every(a => a.anonymous) : true };
    }),
    questions: questions.map(q => ({ ...q, answers: current.filter(a => a.question_key === q.key) })),
    varied: { total: varied.length, hits: varied.filter(a => a.mentioned).length,
      questions: variedQuestions.map(q => ({ ...q, answers: varied.filter(a => a.question_key === q.key) })).filter(q => q.answers.length) },
    rivals: [...rivals.values()].sort((a, b) => b.count - a.count || b.first - a.first || a.name.localeCompare(b.name)),
    hosts: [...hosts].map(([host, count]) => ({ host, count })).sort((a, b) => b.count - a.count || a.host.localeCompare(b.host)),
    evolution: days.map(day => ({ day, ...Object.fromEntries(all.filter(r => r.day === day).map(r => [r.engine, r.share])) })) as ({ day: string } & Partial<Record<Engine, number>>)[],
    improvements: improvements.map(i => {
      // Compare only the same AIs on both sides, or a new AI would look like a gain or a loss.
      if (i.status !== "done" || !i.done_on) return { ...i, before: null, after: null };
      const past = newest(all.filter(r => r.day <= i.done_on!)), later = newest(all.filter(r => r.day > i.done_on!));
      const both = past.filter(p => later.some(l => l.engine === p.engine)).map(p => p.engine);
      return { ...i, before: together(both.length ? past.filter(p => both.includes(p.engine)) : past), after: together(later.filter(l => both.includes(l.engine))) };
    }),
  };
}
export type Summary = ReturnType<typeof summarize>;

const wordsOf = (text: string) => new Set(text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
/** What Max proposes after a round: at most three, short, and never one the list already has in other words. */
export function newImprovements(raw: unknown, existing: string[]) {
  const known = existing.map(wordsOf), found: { title: string; detail: string }[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const title = clip(item?.title, 160), detail = clip(item?.detail, 1000), words = wordsOf(title);
    if (title.length < 10 || detail.length < 20 || !words.size || found.length === 3) continue;
    const repeated = known.some(k => [...words].filter(w => k.has(w)).length / Math.min(words.size, k.size || 1) >= 0.6);
    if (repeated) continue;
    known.push(words); found.push({ title, detail });
  }
  return found;
}

const crawlers: [RegExp, string][] = [
  [/OAI-SearchBot/i, "ChatGPT (busca)"], [/ChatGPT-User/i, "ChatGPT (a pedido de alguém)"], [/GPTBot/i, "OpenAI (treino)"],
  [/Claude-SearchBot/i, "Claude (busca)"], [/Claude-User/i, "Claude (a pedido de alguém)"], [/ClaudeBot|anthropic-ai/i, "Claude (treino)"],
  [/Perplexity-User/i, "Perplexity (a pedido de alguém)"], [/PerplexityBot/i, "Perplexity (busca)"],
  [/meta-externalagent/i, "Meta AI"], [/Googlebot/i, "Google"], [/bingbot/i, "Bing e Copilot"],
];
/** Name the robot declares. A forged name cannot be told apart here, and the screen says so. */
export const aiCrawler = (agent: string | null) => (agent ? crawlers.find(([re]) => re.test(agent))?.[1] ?? null : null);

const origins: [RegExp, string][] = [
  [/(^|[./])(chatgpt\.com|chat\.openai\.com)|^chatgpt/i, "ChatGPT"], [/gemini\.google\.com|^gemini/i, "Gemini"], [/perplexity/i, "Perplexity"],
  [/copilot\.(microsoft|cloud)|^copilot/i, "Copilot"], [/(^|[./])claude\.ai|^claude/i, "Claude"], [/(^|[./])(meta\.ai)/i, "Meta AI"], [/deepseek|grok\.com|(^|[./])you\.com/i, "Outras IAs"],
];
export function aiOrigin(utm: string | null, referrer: string | null) {
  let host = ""; try { host = referrer ? new URL(referrer).hostname : ""; } catch { /* not an address */ }
  return origins.find(([re]) => (utm && re.test(utm)) || (host && re.test(host)))?.[1] ?? null;
}
