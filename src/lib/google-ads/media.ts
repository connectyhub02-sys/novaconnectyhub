import "server-only";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { libraryMedia } from "@/lib/meta/expanded-ads";
import type { CampaignPlan, PlanMedia } from "./plan";

/** Cuts to the proportion Google wants; when the cut would lose too much, the whole photo goes over a blurred copy of itself. */
export async function shape(bytes: Buffer, width: number, height: number) {
  const base = sharp(bytes, { limitInputPixels: 60_000_000 }).rotate().flatten({ background: "#ffffff" }), { data, info } = await base.jpeg({ quality: 95 }).toBuffer({ resolveWithObject: true });
  const want = width / height, have = info.width / info.height, kept = Math.min(want / have, have / want);
  const output = kept >= 0.62 ? sharp(data).resize(width, height, { fit: "cover", position: sharp.strategy.attention })
    : sharp(await sharp(data).resize(width, height, { fit: "cover" }).blur(40).modulate({ brightness: 0.85 }).toBuffer()).composite([{ input: await sharp(data).resize(width, height, { fit: "inside" }).toBuffer(), gravity: "center" }]);
  return (await output.jpeg({ quality: 88 }).toBuffer()).toString("base64");
}
export async function preparePlanMedia(client: SupabaseClient, organizationId: string, plan: Pick<CampaignPlan, "kind" | "images" | "logos">): Promise<PlanMedia> {
  const media: PlanMedia = { landscape: [], square: [], portrait: [], logos: [] };
  if (plan.kind === "SEARCH" || plan.kind === "SHOPPING") return media;
  const open = async (id: string) => {
    const file = await libraryMedia(client, organizationId, id);
    if (!file.contentType.startsWith("image/")) throw Error("Escolha apenas imagens. Vídeos entram pelo link do YouTube.");
    const r = await fetch(file.url, { redirect: "error", signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw Error("Uma imagem da biblioteca não abriu. Escolha outra.");
    return Buffer.from(await r.arrayBuffer());
  };
  for (const id of plan.images.slice(0, 10)) {
    const bytes = await open(id);
    media.landscape.push(await shape(bytes, 1200, 628)); media.square.push(await shape(bytes, 1200, 1200)); media.portrait.push(await shape(bytes, 960, 1200));
  }
  for (const id of plan.logos.slice(0, 5)) media.logos.push((await sharp(await open(id)).rotate().resize(1200, 1200, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer()).toString("base64"));
  return media;
}
