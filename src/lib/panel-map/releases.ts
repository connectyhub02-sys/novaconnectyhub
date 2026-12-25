import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { maxAllows, maxReads, type MaxPolicy } from "@/lib/max-internal";
import { comparePanels, panelMarks, panelNews, panelPages, panelRoutes, panelVersion, type PanelMarks } from "./model";

/** Notes what changed the first time a published version is seen. Local runs have no version and write nothing. */
export async function recordPanelRelease(client: SupabaseClient) {
  const version = panelVersion();
  if (!version) return;
  const { data: last, error } = await client.from("panel_releases").select("id,version,pages").order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw Error("panel_releases: " + error.message);
  if (last?.version === version) return;
  const pages = panelMarks();
  const { error: failure } = await client.from("panel_releases").insert({
    version, previous_id: last?.id ?? null, pages, changes: last ? comparePanels(last.pages as PanelMarks, pages) : {},
  });
  // Two readers may see the new version together; the unique previous_id keeps only one.
  if (failure && failure.code !== "23505") throw Error("panel_releases: " + failure.message);
}

export async function maxPanel(client: SupabaseClient, action: string, device: MaxPolicy) {
  await recordPanelRelease(client);
  const version = panelVersion();
  if (action === "panel_map") {
    return {
      version, pages: panelPages(), routes: panelRoutes(), news: panelNews.slice(0, 3),
      reads: Object.fromEntries(Object.entries(maxReads).filter(([key]) => maxAllows(device, key === "panel_news" ? "panel_map" : key))),
    };
  }
  const { data, error } = await client.from("panel_releases").select("version,changes,created_at").order("id", { ascending: false }).limit(8);
  if (error) throw Error("panel_releases: " + error.message);
  return { version, news: panelNews.slice(0, 20), releases: data };
}
