/** Server-managed removals from one connection; never revoke the owner's provider access. */
export function resourceAllowed(metadata: unknown, kind: string, id: string): boolean {
  if (!metadata || typeof metadata !== "object") return true;
  const exclusions = (metadata as Record<string, unknown>).resource_exclusions;
  if (!exclusions || typeof exclusions !== "object") return true;
  const ids = (exclusions as Record<string, unknown>)[kind];
  return !Array.isArray(ids) || !ids.includes(id);
}
