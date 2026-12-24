import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation } from "./client";
import { labelColors, validId, type CampaignLabel } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v);
export async function listLabels(ctx: GoogleAdsContext): Promise<CampaignLabel[]> {
  return (await ctx.search("SELECT label.id, label.name, label.text_label.background_color FROM label WHERE label.status = 'ENABLED' ORDER BY label.name LIMIT 500")).map(r => ({ id: s(r.label?.id), name: s(r.label?.name), color: s((r.label?.textLabel as { backgroundColor?: string })?.backgroundColor) || labelColors[0] }));
}
/** Labels only organize the list: they never change how the ads run. Taking one off a campaign keeps the label. */
export async function applyLabel(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  const campaigns = [...new Set((Array.isArray(raw.campaigns) ? raw.campaigns : []).map(String).map(validId))].slice(0, 100), name = s(raw.name).replace(/\s+/g, " ").trim().slice(0, 60), on = raw.on !== false; if (!campaigns.length) throw Error("Escolha pelo menos uma campanha.");
  const labels = await listLabels(ctx), known = raw.id ? labels.find(l => l.id === String(raw.id)) : labels.find(l => l.name.toLowerCase() === name.toLowerCase()), ops: MutateOperation[] = [];
  if (raw.id && !known) throw Error("Etiqueta não encontrada. Atualize a tela."); if (!known && name.length < 2) throw Error("Dê um nome para a etiqueta."); if (!known && !on) throw Error("Etiqueta não encontrada.");
  const label = ctx.path(`labels/${known?.id ?? "-1"}`), have = known ? new Set((await ctx.search(`SELECT campaign.id, label.id FROM campaign_label WHERE label.id = ${validId(known.id)} LIMIT 1000`)).map(r => s(r.campaign?.id))) : new Set<string>();
  if (!known) ops.push({ labelOperation: { create: { resourceName: label, name, textLabel: { backgroundColor: labelColors.find(c => c === raw.color) ?? labelColors[0] } } } });
  for (const c of campaigns) { if (on && !have.has(c)) ops.push({ campaignLabelOperation: { create: { campaign: ctx.path(`campaigns/${c}`), label } } }); if (!on && have.has(c)) ops.push({ campaignLabelOperation: { remove: ctx.path(`campaignLabels/${c}~${known!.id}`) as unknown as Record<string, unknown> } }); }
  if (ops.length) { await ctx.mutate(ops); await auditGoogleAds(ctx, actorId, "label", { name: known?.name ?? name, on, campaigns }); } return { ok: true };
}
