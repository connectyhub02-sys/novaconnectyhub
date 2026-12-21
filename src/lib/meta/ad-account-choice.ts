/** Which ad account creates campaigns: one that is active and charges in reais.
 * A Meta login can also see other companies' accounts (agency clients), so the panel never moves campaigns to
 * "any account that works". On reconnection the account chosen before is kept while it works; when it is blocked
 * or charges in another currency, it moves only to the single working account the person has just authorized,
 * one that was not in the previous authorization. A revoked or excluded selection is never replaced. */
export type AdAccountOption = { id: string; status?: number | string | null; currency?: string | null };
export type AdAccountChoice = { id: string; switched: boolean; reason: "kept" | "first" | "new_authorized" | "revoked" | "none"; problem?: string };

const normalize = (id: string) => id.startsWith("act_") ? id : `act_${id}`;
export function adAccountProblem(account?: AdAccountOption | null) {
  if (!account) return "a conta não está mais autorizada";
  if (Number(account.status) !== 1) return "a conta está bloqueada ou desativada na Meta";
  if (account.currency && account.currency.toUpperCase() !== "BRL") return `a conta cobra em ${account.currency.toUpperCase()}, não em reais`;
  return "";
}
/** Working accounts that were not in the previous authorization (only meaningful when one existed). */
export function newlyAuthorizedUsable(accounts: AdAccountOption[], previousIds: string[]) {
  if (!previousIds.length) return [];
  const known = new Set(previousIds.map(normalize));
  return accounts.map(a => ({ ...a, id: normalize(a.id) })).filter(a => !known.has(a.id) && !adAccountProblem(a));
}
export function chooseAdAccount(accounts: AdAccountOption[], preferredId?: string | null, previousIds: string[] = []): AdAccountChoice {
  const list = accounts.filter(a => a.id).map(a => ({ ...a, id: normalize(a.id) }));
  if (!preferredId) {
    const first = list.find(a => Number(a.status) === 1) ?? list[0];
    return first ? { id: first.id, switched: false, reason: "first", problem: adAccountProblem(first) || undefined } : { id: "", switched: false, reason: "none" };
  }
  const preferred = list.find(a => a.id === normalize(preferredId));
  // Revoked or excluded: keep it empty so the person chooses again, never another company's account.
  if (!preferred) return { id: "", switched: false, reason: "revoked", problem: adAccountProblem(null) };
  const problem = adAccountProblem(preferred);
  if (!problem) return { id: preferred.id, switched: false, reason: "kept" };
  const fresh = newlyAuthorizedUsable(list, previousIds);
  if (fresh.length === 1) return { id: fresh[0].id, switched: true, reason: "new_authorized", problem };
  return { id: preferred.id, switched: false, reason: "kept", problem };
}
