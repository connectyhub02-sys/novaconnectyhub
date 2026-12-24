import "server-only";
import { biddingOperation, campaignSpend } from "./actions";
import { auditGoogleAds, GoogleAdsError, type GoogleAdsContext, type MutateOperation, type Row } from "./client";
import { emptyMetrics, metricFields, rates, readMetrics, validDates, validId, type Metrics } from "./model";
import { normalizePlan, textProblem } from "./plan";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), last = (v: unknown) => s(v).split("/").pop() ?? "", drafts = " PARAMETERS include_drafts = true";
export type TestArm = { campaignId: string; name: string; split: number; metrics: Metrics };
export type AbTest = { id: string; name: string; status: "preparing" | "running" | "ended" | "applied"; label: string; start: string; end: string; a: TestArm | null; b: TestArm | null; verdict: Verdict };
export type Verdict = { winner: "a" | "b" | null; text: string };
/** Compares the two versions. Says there is a winner only when chance alone is an unlikely explanation (95%). */
export function compareArms(a: Metrics, b: Metrics): Verdict {
  const byLead = a.conversions + b.conversions >= 20, hit = (m: Metrics) => byLead ? m.conversions : m.clicks, base = (m: Metrics) => byLead ? m.clicks : m.impressions, what = byLead ? "conversões por clique" : "cliques por exibição";
  if (base(a) < (byLead ? 100 : 1000) || base(b) < (byLead ? 100 : 1000)) return { winner: null, text: "Ainda há poucos resultados para comparar. Espere juntar mais exibições." };
  const pa = Math.min(1, hit(a) / base(a)), pb = Math.min(1, hit(b) / base(b)), p = Math.min(1, (hit(a) + hit(b)) / (base(a) + base(b))), error = Math.sqrt(p * (1 - p) * (1 / base(a) + 1 / base(b))), z = error ? (pb - pa) / error : 0;
  if (Math.abs(z) < 1.96) return { winner: null, text: `Sem diferença clara em ${what} até agora.` };
  const [win, x, y] = z > 0 ? ["b", pb, pa] as const : ["a", pa, pb] as const, more = y ? Math.round((x / y - 1) * 100) : null, ca = rates(a).cpa, cb = rates(b).cpa, dearer = byLead && ca && cb && (win === "b" ? cb > ca : ca > cb);
  return { winner: win, text: `A versão ${win.toUpperCase()} tem ${more === null ? "mais" : `${more}% mais`} ${what}.${dearer ? " Mas cada conversão dela está custando mais." : ""}` };
}
const words: Record<string, [AbTest["status"], string]> = { SETUP: ["preparing", "Em preparo"], INITIATED: ["running", "Rodando"], ENABLED: ["running", "Rodando"], HALTED: ["ended", "Encerrado"], PROMOTED: ["applied", "Aplicado na campanha"], GRADUATED: ["ended", "Virou campanha própria"] };
export async function listTests(ctx: GoogleAdsContext): Promise<AbTest[]> {
  const tests = await ctx.search("SELECT experiment.resource_name, experiment.experiment_id, experiment.name, experiment.status, experiment.start_date, experiment.end_date FROM experiment WHERE experiment.status != 'REMOVED' AND experiment.type IN ('SEARCH_CUSTOM', 'DISPLAY_CUSTOM') LIMIT 100"); if (!tests.length) return [];
  const arms = await ctx.search("SELECT experiment_arm.resource_name, experiment_arm.experiment, experiment_arm.control, experiment_arm.traffic_split, experiment_arm.campaigns FROM experiment_arm LIMIT 400"), today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const day = (v: unknown) => s(v).slice(0, 10), ids = [...new Set(arms.flatMap(r => (r.experimentArm?.campaigns as string[] ?? []).map(last)).filter(i => /^\d+$/.test(i)))], first = tests.map(r => day(r.experiment?.startDate)).filter(Boolean).sort()[0] ?? today;
  const rows = ids.length && first <= today ? await ctx.search(`SELECT campaign.id, campaign.name, segments.date, ${metricFields} FROM campaign WHERE campaign.id IN (${ids.join(", ")}) AND ${validDates(first, today)}`) : [];
  return tests.map(r => { const e = r.experiment ?? {}, start = day(e.startDate), end = day(e.endDate), mine = arms.filter(a => a.experimentArm?.experiment === e.resourceName);
    const arm = (control: boolean): TestArm | null => { const x = mine.find(a => (a.experimentArm?.control === true) === control)?.experimentArm, id = last((x?.campaigns as string[] ?? [])[0]); if (!x || !id) return null; const own = rows.filter(m => s(m.campaign?.id) === id && s(m.segments?.date) >= start && (!end || s(m.segments?.date) <= end)); return { campaignId: id, name: s(own[0]?.campaign?.name), split: Number(x.trafficSplit) || 50, metrics: own.map(m => readMetrics(m.metrics)).reduce((t, m) => Object.fromEntries(Object.keys(t).map(k => [k, t[k as keyof Metrics] + m[k as keyof Metrics]])) as Metrics, emptyMetrics()) }; };
    const a = arm(true), b = arm(false), [status, label] = words[s(e.status)] ?? ["preparing", "Em preparo"];
    return { id: s(e.experimentId), name: s(e.name), status: status === "running" && end && end < today ? "ended" as const : status, label: status === "running" && start > today ? `Começa em ${start.split("-").reverse().join("/")}` : status === "running" && end && end < today ? "Terminou" : label, start, end, a, b, verdict: a && b ? compareArms(a.metrics, b.metrics) : { winner: null, text: "Os resultados aparecem depois que o teste começar." } }; }).sort((x, y) => y.start.localeCompare(x.start));
}
const adsQuery = (where: string) => `SELECT campaign.id, ad_group.resource_name, ad_group.name, ad_group_ad.resource_name, ad_group_ad.status, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions, ad_group_ad.ad.responsive_search_ad.path1, ad_group_ad.ad.responsive_search_ad.path2 FROM ad_group_ad WHERE ${where} AND ad_group.status != 'REMOVED' AND ad_group_ad.status = 'ENABLED' AND ad_group_ad.ad.type = 'RESPONSIVE_SEARCH_AD' LIMIT 200`;
type SearchAd = { finalUrls?: string[]; responsiveSearchAd?: { headlines?: { text?: string }[]; descriptions?: { text?: string }[]; path1?: string; path2?: string } };
/** New ads for the version B, and its copied ads paused. The ads of the original campaign are never touched. */
export function variantAds(rows: Row[], change: { kind: "page"; url: string } | { kind: "texts"; group: string; headlines: string[]; descriptions: string[] }): MutateOperation[] {
  const list = change.kind === "page" ? rows : rows.filter(r => s(r.adGroup?.name) === change.group), text = (v?: { text?: string }[]) => (v ?? []).map(t => ({ text: s(t.text) }));
  const done = new Set<string>(), out: MutateOperation[] = [];
  for (const r of list) {
    const group = s(r.adGroup?.resourceName), ad = (r.adGroupAd?.ad ?? {}) as SearchAd, x = ad.responsiveSearchAd ?? {}, only = change.kind === "texts";
    if (!only || !done.has(group)) out.push({ adGroupAdOperation: { create: { adGroup: group, status: "ENABLED", ad: { finalUrls: change.kind === "page" ? [change.url] : ad.finalUrls ?? [], responsiveSearchAd: { headlines: change.kind === "texts" ? change.headlines.map(t => ({ text: t })) : text(x.headlines), descriptions: change.kind === "texts" ? change.descriptions.map(t => ({ text: t })) : text(x.descriptions), ...(x.path1 ? { path1: x.path1 } : {}), ...(x.path1 && x.path2 ? { path2: x.path2 } : {}) } } } } });
    done.add(group); out.push({ adGroupAdOperation: { updateMask: "status", update: { resourceName: s(r.adGroupAd?.resourceName), status: "PAUSED" } } });
  }
  return out;
}
/** Splits the campaign's own budget between the original and a version B with one change. Total spending does not grow. */
export async function startTest(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  if (raw.agree !== true) throw Error("Confirme a divisão da verba entre as duas versões.");
  const campaignId = validId(raw.campaignId), c = await campaignSpend(ctx, campaignId), days = [14, 21, 28, 42, 56].find(d => d === Number(raw.days)) ?? 28, name = (s(raw.name).replace(/\s+/g, " ").trim().slice(0, 80) || `Teste de ${c.name}`.slice(0, 80)), kind = raw.change === "page" || raw.change === "texts" ? raw.change : "bidding";
  if (c.kind !== "SEARCH" && c.kind !== "DISPLAY") throw Error("O teste A/B funciona em campanhas de Pesquisa e Display."); if (c.status !== "ENABLED" || c.ended) throw Error("Ative a campanha antes de começar o teste."); if (c.shared) throw Error("Esta campanha divide a verba com outras. Use uma verba só dela para testar.");
  if (kind !== "bidding" && c.kind !== "SEARCH") throw Error("Em Display o teste compara o lance.");
  const base = kind === "bidding" ? [] : await ctx.search(adsQuery(`campaign.id = ${campaignId}`)), plan = normalizePlan({ url: raw.url, groups: [{ name: s(raw.group), headlines: raw.headlines, descriptions: raw.descriptions }] }), g = plan.groups[0];
  // Everything that can be checked is checked before anything exists at Google.
  if (kind !== "bidding" && !base.length) throw Error("Esta campanha não tem anúncio de Pesquisa ligado."); if (kind === "page" && !plan.url) throw Error("Informe a página da versão B.");
  if (kind === "page" && base.every(r => (r.adGroupAd?.ad as SearchAd)?.finalUrls?.[0] === plan.url)) throw Error("A página da versão B é igual à atual.");
  if (kind === "texts") { const problem = !base.some(r => s(r.adGroup?.name) === s(raw.group)) ? "Escolha o grupo do anúncio." : g.headlines.length < 3 ? "Escreva pelo menos 3 títulos." : g.descriptions.length < 2 ? "Escreva pelo menos 2 descrições." : g.headlines.map(t => textProblem(t, 30, "Título", true)).concat(g.descriptions.map(t => textProblem(t, 90, "Descrição"))).find(Boolean); if (problem) throw Error(problem); }
  if (kind === "bidding" && !await biddingOperation(ctx, ctx.path(`campaigns/${campaignId}`), c.kind, raw)) throw Error("Escolha o lance da versão B.");
  const add = (n: number) => new Date(Date.parse(`${new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10), stamp = crypto.randomUUID().slice(0, 6), service = (path: string, body: Record<string, unknown>) => ctx.call(ctx.path(path), body);
  const made = await service("experiments:mutate", { operations: [{ create: { name: `${name} · ${stamp}`, type: c.kind === "DISPLAY" ? "DISPLAY_CUSTOM" : "SEARCH_CUSTOM", suffix: `[B ${stamp}]`, status: "SETUP", startDate: add(1), endDate: add(days) } }] }), experiment = s((made.results as { resourceName?: string }[])?.[0]?.resourceName); if (!experiment) throw new GoogleAdsError("O Google não confirmou a criação do teste. Confira a lista antes de repetir.", 502, false);
  let scheduled = false;
  try {
    await service("experimentArms:mutate", { operations: [{ create: { experiment, name: "Versão A", control: true, trafficSplit: "50", campaigns: [ctx.path(`campaigns/${campaignId}`)] } }, { create: { experiment, name: "Versão B", control: false, trafficSplit: "50" } }] });
    const arm = (await ctx.search(`SELECT experiment_arm.in_design_campaigns, experiment_arm.experiment FROM experiment_arm WHERE experiment_arm.experiment = '${experiment}' AND experiment_arm.control = FALSE${drafts}`))[0], draft = (arm?.experimentArm?.inDesignCampaigns as string[] ?? [])[0]; if (!draft) throw Error("O Google não preparou a versão B. Tente de novo em alguns minutos.");
    const ops = kind === "bidding" ? [await biddingOperation(ctx, draft, c.kind, raw)].filter(o => o !== null) : variantAds(await ctx.search(`${adsQuery(`campaign.id = ${validId(last(draft))}`)}${drafts}`), kind === "page" ? { kind, url: plan.url } : { kind, group: s(raw.group), headlines: g.headlines, descriptions: g.descriptions });
    if (!ops.length) throw Error("O Google ainda está copiando os anúncios para a versão B. Tente de novo em alguns minutos."); await ctx.mutate(ops);
    scheduled = true; await ctx.call(`${experiment}:scheduleExperiment`, {});
  } catch (e) {
    // Refused before it could run: the unfinished test is taken away so it can be tried again. The original campaign was not changed.
    if (!scheduled || e instanceof GoogleAdsError && e.definitive) await service("experiments:mutate", { operations: [{ remove: experiment }] }).catch(() => {});
    throw e;
  }
  await auditGoogleAds(ctx, actorId, "test_start", { campaign_id: campaignId, name, experiment, change: kind, days }); return { ok: true, start: add(1), end: add(days) };
}
/** "apply" copies the version B into the original campaign; "end" only stops the version B. */
export async function finishTest(ctx: GoogleAdsContext, actorId: string, id: string, action: "end" | "apply", agree: boolean) {
  if (!agree) throw Error("Confirme antes de continuar."); const path = ctx.path(`experiments/${validId(id)}`), r = (await ctx.search(`SELECT experiment.resource_name, experiment.name, experiment.status FROM experiment WHERE experiment.experiment_id = ${validId(id)}`))[0]?.experiment; if (!r) throw Error("Teste não encontrado.");
  if (action === "apply" && !["INITIATED", "ENABLED", "HALTED"].includes(s(r.status))) throw Error("Este teste não pode mais ser aplicado.");
  await ctx.call(`${path}:${action === "apply" ? "promoteExperiment" : "endExperiment"}`, {}); await auditGoogleAds(ctx, actorId, action === "apply" ? "test_apply" : "test_end", { name: s(r.name), experiment: path }); return { ok: true };
}
/** Search ads of a campaign, to start the version B from them. */
export async function testAds(ctx: GoogleAdsContext, campaignId: string) {
  return (await ctx.search(adsQuery(`campaign.id = ${validId(campaignId)}`))).map(r => { const ad = (r.adGroupAd?.ad ?? {}) as SearchAd, t = (v?: { text?: string }[]) => (v ?? []).map(x => s(x.text)); return { group: s(r.adGroup?.name), url: s(ad.finalUrls?.[0]), headlines: t(ad.responsiveSearchAd?.headlines), descriptions: t(ad.responsiveSearchAd?.descriptions) }; });
}
