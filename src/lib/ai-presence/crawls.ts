import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

export async function recordCrawl(bot: string, path: string) {
  await createServiceClient().rpc("ai_presence_crawl", { p_bot: bot, p_path: path });
}
