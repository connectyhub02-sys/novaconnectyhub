import type { ClientMetaOrganicMediaAsset } from "@/lib/meta/organic-publishing";

// Resolve only IDs that the server already authorized for the current company.
// A carousel must retain the exact submitted order or be rejected in full.
export function selectCreativeImages(input: unknown, org: string, library: ClientMetaOrganicMediaAsset[]) {
  if (!org || typeof input !== "string" || input.length > 640) return [];
  const ids = input.split(",");
  if (ids.length > 10 || new Set(ids).size !== ids.length || ids.some(id=>!id)) return [];
  const available = new Map(library.filter(file =>
    file.companyId === org && file.contentType.startsWith("image/") && file.storageUrl
  ).map(file=>[file.id,file]));
  if (!ids.every(id=>available.has(id))) return [];
  return ids.map(id=>({url:available.get(id)!.storageUrl,type:"image" as const}));
}
