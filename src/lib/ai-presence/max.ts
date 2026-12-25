import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildAnswer, engines, promptText, questions, saoPauloDay, type Engine } from "./model";
import { loadAiPresence, saveAnswers } from "./store";

/** Max reads the result, or stores a round he asked himself. He never edits or removes an answer. */
export async function maxAiPresence(client: SupabaseClient, input: Record<string, unknown>, actor: string) {
  if (input.action === "ai_presence_save") {
    const context = { engine: input.engine as Engine, day: saoPauloDay(), anonymous: input.anonymous === true, origin: "max" as const };
    const received = input.answers as Record<string, unknown>[];
    const rows = received.map(a => buildAnswer(a, context)).filter(r => r !== null);
    if (!rows.length) return { error: "Nenhuma resposta corresponde às perguntas fixas." };
    await saveAnswers(client, rows, actor);
    return { saved: rows.length, ignored: received.length - rows.length, engine: engines[context.engine], mentioned: rows.filter(r => r.mentioned).length };
  }
  const { summary, robots, visits, pages } = await loadAiPresence(client);
  return {
    questions, prompt: promptText(), share: summary.share, hits: summary.hits, total: summary.total, engines: summary.engines,
    byQuestion: summary.questions.map(q => ({ question: q.text, answers: q.answers.map(a => ({ engine: a.engine, mentioned: a.mentioned, position: a.position, companies: a.companies.map(c => c.name).slice(0, 8) })) })),
    rivals: summary.rivals.slice(0, 15), sources: summary.hosts.slice(0, 15), improvements: summary.improvements, robots, visits,
    pages: { total: pages.length, onGoogle: pages.filter(p => p.verdict === "PASS").length, missing: pages.filter(p => p.verdict !== "PASS").map(p => ({ url: p.url, situation: p.coverage })) },
  };
}
