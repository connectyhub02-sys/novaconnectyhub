import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { newImprovements, variedOf, variedQuestions, aiCrawler, aiOrigin, buildAnswer, isUs, parseReport, promptText, questions, summarize, type Answer, type Engine } from "@/lib/ai-presence/model";
import { maxAllows, parseMaxOperation } from "@/lib/max-internal";

const context = { engine: "chatgpt" as Engine, day: "2026-12-25", anonymous: true, origin: "manual" as const };
let n = 0;
const row = (engine: Engine, day: string, key: string, names: string[], at = day): Answer => ({ ...buildAnswer({ key, answer: "x", companies: names.map(name => ({ name, reason: "" })), sources: ["https://www.exemplo.com/a"] }, { ...context, engine, day })!, id: String(++n), created_at: `${at}T12:00:00Z` });

describe("AI presence", () => {
  it("never names ConnectyHub in the questions, or the measure would be worthless", () => {
    expect(questions).toHaveLength(10); expect(new Set(questions.map(q => q.key)).size).toBe(10); expect(isUs(promptText())).toBe(false);
  });
  it("reads a decorated reply in the requested format", () => {
    const parsed = parseReport(`Claro!\n\n## **PERGUNTA 1**\n**EMPRESAS:** Blip | **Connecty Hub** | [Zenvia](https://zenvia.com)\n**RESPOSTA:** A Blip é grande.\nA segunda junta tudo.\n**LINKS:** https://blip.ai/a, https://x.com/b.\n\nPergunta 2\nEmpresas: Huggy, Digisac\nResposta: Depende.\nLinks: nenhum\n\nPERGUNTA 99\nEMPRESAS: Nada`);
    expect(parsed.map(p => p.key)).toEqual([questions[0].key, questions[1].key]);
    const first = buildAnswer(parsed[0], context)!;
    expect(first.companies.map(c => c.name)).toEqual(["Blip", "Connecty Hub", "Zenvia"]);
    expect(first).toMatchObject({ mentioned: true, position: 2, sources: ["https://blip.ai/a", "https://x.com/b"] });
    expect(first.answer).toContain("A segunda junta tudo.");
    expect(buildAnswer(parsed[1], context)).toMatchObject({ mentioned: false, position: null, sources: [] });
    expect(parseReport("texto qualquer sem formato")).toEqual([]);
  });
  it("separates two companies written on the same line", () => {
    expect(buildAnswer({ key: questions[0].key, answer: "x", companies: [{ name: "Blip / Zenvia" }, { name: "Loft/CRM (antigo Vista)" }] }, context)!.companies.map(c => c.name)).toEqual(["Blip", "Zenvia", "Loft/CRM (antigo Vista)"]);
  });
  it("refuses unknown questions and unsafe links", () => {
    expect(buildAnswer({ key: "outra", answer: "x" }, context)).toBeNull(); expect(buildAnswer({ key: questions[0].key }, context)).toBeNull();
    expect(buildAnswer({ key: questions[0].key, answer: "x", sources: ["javascript:alert(1)"] }, context)!.sources).toEqual([]);
  });
  it("uses the latest round of each AI, counts rivals once per answer and compares improvements fairly", () => {
    const [a, b] = questions.map(q => q.key);
    const s = summarize([
      row("claude", "2026-12-20", a, ["Blip", "Blip (Take)"]), row("claude", "2026-12-20", b, ["Zenvia"]),
      row("claude", "2026-12-28", a, ["ConnectyHub", "Blip"]), row("claude", "2026-12-28", b, ["Zenvia"]),
      row("gemini", "2026-12-28", a, ["ConnectyHub"]),
    ], [{ id: "1", title: "t", detail: "", status: "done", done_on: "2026-12-22", created_at: "" }, { id: "2", title: "t", detail: "", status: "todo", done_on: null, created_at: "" }]);
    expect(s).toMatchObject({ share: 67, hits: 2, total: 3 });
    expect(s.engines.find(e => e.engine === "claude")).toMatchObject({ share: 50, change: 50 });
    expect(s.rivals.map(r => [r.name, r.count])).toEqual([["Zenvia", 1], ["Blip", 1]]);
    expect(s.hosts).toEqual([{ host: "exemplo.com", count: 3 }]);
    expect(s.improvements[0]).toMatchObject({ before: 0, after: 50 }); expect(s.improvements[1]).toMatchObject({ before: null, after: null });
    expect(summarize([])).toMatchObject({ share: null, total: 0 });
  });
  it("varied questions rotate, are answered, and never move the score", () => {
    expect(new Set([...questions, ...variedQuestions].map(q => q.key)).size).toBe(40);
    for (const q of variedQuestions) { expect(q.key).toMatch(/^[a-z_]{3,40}$/); expect(isUs(q.text)).toBe(false); }
    const week = ["2026-12-28", "2026-12-30", "2027-01-01"].flatMap(d => variedOf(d).map(q => q.key));
    expect(new Set(week).size).toBe(15);
    const s = summarize([row("claude", "2026-12-28", questions[0].key, ["Blip"]), row("claude", "2026-12-28", week[0], ["ConnectyHub"])]);
    expect(s).toMatchObject({ total: 1, hits: 0, share: 0, varied: { total: 1, hits: 1 } }); expect(s.varied.questions).toHaveLength(1);
  });
  it("proposes only improvements the list does not have", () => {
    const detail = "Um detalhe com tamanho suficiente.";
    expect(newImprovements([{ title: "Criar página de comparação com Blip e Zenvia", detail }, { title: "Publicar caso real de clínica", detail }, { title: "curto", detail }, { title: "Publicar o caso real de uma clínica", detail }], ["Página de comparação com Blip, Zenvia, Octadesk"]).map(i => i.title)).toEqual(["Publicar caso real de clínica"]);
    expect(newImprovements("x", [])).toEqual([]);
  });
  it("a corrected paste on the same day replaces the earlier reading", () => {
    const older = row("chatgpt", "2026-12-25", questions[0].key, ["Blip"]), newer = { ...row("chatgpt", "2026-12-25", questions[0].key, ["ConnectyHub"]), created_at: "2026-12-25T13:00:00Z" };
    expect(summarize([newer, older])).toMatchObject({ total: 1, hits: 1 });
  });
  it("recognises robots and people coming from AIs, not ordinary visits", () => {
    expect(aiCrawler("Mozilla/5.0 (compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot)")).toBe("ChatGPT (busca)");
    expect(aiCrawler("Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537.36")).toBeNull(); expect(aiCrawler(null)).toBeNull();
    expect(aiOrigin("chatgpt.com", null)).toBe("ChatGPT"); expect(aiOrigin(null, "https://gemini.google.com/")).toBe("Gemini");
    expect(aiOrigin("google", "https://www.google.com/")).toBeNull(); expect(aiOrigin(null, "https://loja.com/?q=claude")).toBeNull();
  });
  it("Max can only send well formed rounds, with his own permission", () => {
    const parse = (v: object) => { const body = JSON.stringify(v); return parseMaxOperation(body, createHash("sha256").update(body).digest("base64url")); };
    const ok = { action: "ai_presence_save", engine: "claude", anonymous: false, answers: [{ key: questions[0].key, answer: "x" }] };
    expect(parse(ok)).toMatchObject({ engine: "claude" }); expect(parse({ action: "ai_presence" })).not.toBeNull();
    for (const bad of [{ engine: "outra" }, { answers: [] }, { answers: Array(11).fill({}) }, { answers: ["x"] }, { anonymous: "não" }, { improvements: [{}] }, { engine: "constructor" }]) expect(parse({ ...ok, ...bad })).toBeNull();
    expect(maxAllows({ operations_enabled: true, allowed_actions: ["ai_presence"] }, "ai_presence_save")).toBe(false);
  });
});
