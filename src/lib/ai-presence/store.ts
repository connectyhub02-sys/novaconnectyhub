import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import sitemap from "@/app/sitemap";
import { platformGoogleReaderAccount, platformGoogleReadToken } from "@/lib/analytics/platform-analytics";
import { platformGoogleConnection } from "@/lib/analytics/platform-google-connection";
import { searchInspect } from "@/lib/analytics/search-explorer";
import { resolvePlatformOrganizationId } from "@/lib/tracking/site-visitors";
import { aiOrigin, summarize, type Answer, type Improvement, type NewAnswer } from "./model";

export type CrawlRow = { bot: string; hits: number; pages: number; lastAt: string; top: string[] };
export type PageRow = { url: string; verdict: string | null; coverage: string | null; last_crawl: string | null; checked_at: string };
const fail = (what: string) => { throw new Error(`Não foi possível ${what}.`); };

export async function loadAnswers(client: SupabaseClient) {
  // Newest first, then a page at a time: a year of three rounds a week does not fit in one reply.
  const rows: Answer[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const { data, error } = await client.from("ai_presence_answers").select("id,round_day,engine,question_key,question,answer,companies,sources,mentioned,position,anonymous,origin,created_at")
      .order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) fail("ler as respostas das IAs");
    rows.push(...(data ?? []) as Answer[]);
    if ((data?.length ?? 0) < 1000) break;
  }
  return rows;
}

export async function loadAiPresence(client: SupabaseClient) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const organization = await resolvePlatformOrganizationId(client);
  const [answers, improvements, crawls, pages, visits] = await Promise.all([
    loadAnswers(client),
    client.from("ai_presence_improvements").select("id,title,detail,status,done_on,created_at").order("created_at"),
    client.from("ai_presence_crawls").select("bot,path,hits,last_at").gte("day", since.toISOString().slice(0, 10)).order("last_at", { ascending: false }).limit(5000),
    client.from("ai_presence_pages").select("url,verdict,coverage,last_crawl,checked_at").order("checked_at", { ascending: false }).limit(500),
    organization
      ? client.from("site_visitors").select("utm_source,referrer,landing_page,last_seen_at,lead_id").eq("organization_id", organization).eq("is_bot", false)
        .gte("last_seen_at", since.toISOString())
        .or(["chatgpt", "openai", "gemini", "perplexity", "copilot", "claude", "meta.ai", "deepseek", "grok", "you.com"].flatMap(n => [`utm_source.ilike.%${n}%`, `referrer.ilike.%${n}%`]).join(","))
        .order("last_seen_at", { ascending: false }).limit(1000)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (improvements.error || crawls.error || pages.error || visits.error) fail("ler a presença nas IAs");
  const robots = new Map<string, CrawlRow & { paths: Map<string, number> }>();
  for (const c of crawls.data ?? []) {
    const row = robots.get(c.bot) ?? { bot: c.bot, hits: 0, pages: 0, lastAt: c.last_at, top: [], paths: new Map() };
    row.hits += c.hits; row.paths.set(c.path, (row.paths.get(c.path) ?? 0) + c.hits); robots.set(c.bot, row);
  }
  const people = new Map<string, { origin: string; people: number; leads: number; pages: string[] }>();
  for (const v of visits.data ?? []) {
    const origin = aiOrigin(v.utm_source, v.referrer); if (!origin) continue;
    const row = people.get(origin) ?? { origin, people: 0, leads: 0, pages: [] };
    row.people++; if (v.lead_id) row.leads++;
    const page = String(v.landing_page ?? "").split(/[?#]/)[0]; if (page && !row.pages.includes(page) && row.pages.length < 5) row.pages.push(page);
    people.set(origin, row);
  }
  const latest = new Map<string, PageRow>();
  for (const p of (pages.data ?? []) as PageRow[]) if (!latest.has(p.url)) latest.set(p.url, p);
  return {
    summary: summarize(answers, (improvements.data ?? []) as Improvement[]),
    robots: [...robots.values()].map(({ paths, ...r }) => ({ ...r, pages: paths.size, top: [...paths].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([p]) => p) })).sort((a, b) => b.hits - a.hits),
    visits: [...people.values()].sort((a, b) => b.people - a.people),
    pages: [...latest.values()].sort((a, b) => Number(a.verdict === "PASS") - Number(b.verdict === "PASS") || a.url.localeCompare(b.url)),
  };
}
export type AiPresence = Awaited<ReturnType<typeof loadAiPresence>>;

export async function saveAnswers(client: SupabaseClient, rows: NewAnswer[], actor: string) {
  const { error } = await client.from("ai_presence_answers").insert(rows.map(r => ({ ...r, created_by: actor })));
  if (error) fail("guardar as respostas");
  return rows.length;
}

/** Asks Google what it knows about each public page. It reads the index; it does not request indexing. */
export async function checkPages(client: SupabaseClient) {
  const own = await platformGoogleConnection("webmasters.readonly");
  const account = own ? null : await platformGoogleReaderAccount();
  const token = own?.token || (account ? await platformGoogleReadToken(account, "webmasters.readonly") : null);
  if (!token) throw new Error("Conecte o Search Console da ConnectyHub para conferir as páginas.");
  const site = own?.site || "https://www.connectyhub.com.br/";
  const queue = (await sitemap()).map(e => e.url).slice(0, 60), rows: Omit<PageRow, "checked_at">[] = [];
  let missed = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let url; (url = queue.shift());) {
      try {
        const s = (await searchInspect(token, site, url)).indexStatusResult ?? {};
        rows.push({ url, verdict: s.verdict ?? null, coverage: s.coverageState ?? null, last_crawl: s.lastCrawlTime ?? null });
      } catch { missed++; }
    }
  }));
  if (!rows.length) throw new Error("O Google não respondeu agora. Tente de novo em alguns minutos.");
  const { error } = await client.from("ai_presence_pages").insert(rows);
  if (error) fail("guardar a situação das páginas");
  return { checked: rows.length, missed };
}
