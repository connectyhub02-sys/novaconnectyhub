/** Splits the monthly value of the contracts: what is up to date and what is overdue. */
export function recurringRevenue(accounts: Array<{ subscriptionStatus?: string | null; active: boolean; monthly: number }>) {
  let current = 0, overdue = 0;
  for (const a of accounts) {
    if (a.subscriptionStatus === "past_due") overdue += a.monthly;
    else if (a.subscriptionStatus ? a.subscriptionStatus === "active" : a.active) current += a.monthly;
  }
  return { current, overdue };
}

/** Same owner and same name, archived companies aside. A person with two different companies is not a duplicate. */
export function repeatedCompanies(rows: Array<{ ownerId: string; name: string | null; status: string | null }>) {
  const seen = new Set<string>(), repeated = new Map<string, number>();
  for (const row of rows) {
    if (row.status === "archived") continue;
    const key = row.ownerId + "|" + (row.name ?? "").trim().toLowerCase();
    if (seen.has(key)) repeated.set(row.ownerId, (repeated.get(row.ownerId) ?? 0) + 1);
    seen.add(key);
  }
  return repeated;
}

/** Some old accounts still say "trial" after the end. Same rule as resolve_organization_contract_access; only for display. */
export function shownStatus(org: { status: string; planCode: string; createdAt: string }, trialEndsAt: string | null, now = Date.now()) {
  if (org.status !== "trial" || org.planCode !== "trial") return org.status;
  const end = trialEndsAt ? Date.parse(trialEndsAt) : Date.parse(org.createdAt) + 7 * 86_400_000;
  return now < end || Number.isNaN(end) ? "trial" : "trial_expired";
}
