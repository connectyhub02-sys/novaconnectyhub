import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  loadInboxContext,
  inboxAsset,
  inboxGraph,
  graphId,
  readInboxPosts,
  readInboxPost,
} from "./inbox-content";
import { metaRecord } from "./ads-leads-context";
import { missingInsightPermissions } from "./content-metrics";
import { readSocialInsights } from "../social/insights";

function numeric(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
export function aggregateMetric(row: Record<string, unknown>) {
  const total = numeric(metaRecord(row.total_value).value);
  if (total !== null) return total;
  if (!Array.isArray(row.values) || !row.values.length) return null;
  const values = row.values.map((item) => numeric(metaRecord(item).value));
  return values.every((v) => v !== null) ? values.reduce((a, b) => a + b, 0) : null;
}

export async function expandedInsights(
  client: SupabaseClient,
  organizationId: string,
  body: Record<string, unknown>,
  posts = false,
) {
  const network =
    body.network === "instagram" ? "instagram" : body.network === "facebook" ? "facebook" : null;
  if (network !== "facebook" && network !== "instagram") throw new Error("Escolha Facebook ou Instagram.");
  const ctx = await loadInboxContext(client, organizationId);
  const account_id = inboxAsset(ctx, network);
  if (missingInsightPermissions(network, ctx.scopes).length)
    throw new Error("Reconecte a rede e autorize a leitura de métricas.");
  if (posts) {
    const ids = [...new Set(String(body.ids || "").split(","))];
    if (ids.length > 6 || ids.some((id) => !graphId(id) || id.length > 65))
      throw new Error("Informe de 1 a 6 IDs de publicações.");
    const owned = await Promise.all(ids.map((id) => readInboxPost(ctx, network, id)));
    const details = await readSocialInsights(client, organizationId, network, ids, true);
    return {
      network,
      account_id,
      period: "lifetime",
      data: owned.map((p) => ({
        id: p.id,
        caption: p.caption,
        permalink: p.permalink,
        values: details[p.id]?.accountId === account_id ? details[p.id].values : null,
      })),
    };
  }
  const days = Number(body.days ?? 7);
  if (!Number.isInteger(days) || days < 1 || days > 28) throw new Error("Use de 1 a 28 dias.");
  const until = Math.floor(Date.now() / 86400000) * 86400,
    since = until - days * 86400;
  const ig = network === "instagram";
  const metrics = ig
    ? { views: "views", reach: "reach", interactions: "total_interactions", growth: "follows_and_unfollows" }
    : {
        views: "page_media_view",
        reach: "page_total_media_view_unique",
        interactions: "page_post_engagements",
        follows: "page_daily_follows_unique",
        unfollows: "page_daily_unfollows_unique",
      };
  const range = { period: "day", since: String(since), until: String(until) };
  const metricRow = async (metric: string) => {
    try {
      const response = await inboxGraph(ctx, network, account_id + "/insights", {
        ...range,
        metric,
        ...(ig ? { metric_type: "total_value" } : {}),
        ...(metric === "follows_and_unfollows" ? { breakdown: "follow_type" } : {}),
      });
      return metaRecord(Array.isArray(response.data) ? response.data[0] : null);
    } catch {
      return {} as Record<string, unknown>;
    }
  };
  const [rows, profile, latest] = await Promise.all([
    Promise.all(
      Object.entries(metrics).map(async ([key, metric]) => [key, await metricRow(metric)] as const),
    ),
    inboxGraph(ctx, network, account_id, { fields: "followers_count" }).catch(() => ({
      followers_count: null,
    })),
    readInboxPosts(ctx, network).catch(() => null),
  ]);
  const data = Object.fromEntries(rows);
  function movement(type: string) {
    const breakdowns = metaRecord(data.growth.total_value).breakdowns;
    const items = metaRecord(Array.isArray(breakdowns) ? breakdowns[0] : null).results;
    const row = Array.isArray(items)
      ? items.find((item) => String(metaRecord(item).dimension_values).toUpperCase() === type)
      : null;
    return numeric(metaRecord(row).value);
  }
  const follows = ig ? movement("FOLLOW") : aggregateMetric(data.follows);
  const unfollows = ig ? movement("UNFOLLOW") : aggregateMetric(data.unfollows);
  const values = {
    views: aggregateMetric(data.views),
    reach: aggregateMetric(data.reach),
    interactions: aggregateMetric(data.interactions),
    followers: numeric(profile.followers_count),
    follows,
    unfollows,
    net_followers: follows === null || unfollows === null ? null : follows - unfollows,
  };
  if (Object.values(values).every((v) => v === null))
    throw new Error("A Meta não retornou métricas. Confira o acesso ao perfil.");
  return {
    network,
    account_id,
    since,
    until,
    days,
    reach_method: ig ? "period" : "daily_sum",
    values,
    unavailable: Object.entries(values)
      .filter(([, v]) => v === null)
      .map(([key]) => key),
    posts: latest?.posts.map(({ id, caption, timestamp }) => ({ id, caption, timestamp })) ?? [],
  };
}
