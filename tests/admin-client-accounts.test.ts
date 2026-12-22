import { describe, expect, it } from "vitest";
import { recurringRevenue, repeatedCompanies, shownStatus } from "../src/lib/admin/client-accounts";

describe("admin client accounts", () => {
  it("keeps overdue contracts out of the monthly revenue", () => {
    expect(recurringRevenue([
      { subscriptionStatus: "active", active: false, monthly: 497 }, { subscriptionStatus: "active", active: false, monthly: 497 },
      { subscriptionStatus: "past_due", active: false, monthly: 10000 }, { subscriptionStatus: "canceled", active: false, monthly: 497 },
      { subscriptionStatus: "incomplete", active: false, monthly: 497 }, { subscriptionStatus: null, active: true, monthly: 100 },
      { subscriptionStatus: null, active: false, monthly: 100 },
    ])).toEqual({ current: 1094, overdue: 10000 });
  });
  it("counts repeated names of one owner, never different companies or archived ones", () => {
    const row = (ownerId: string, name: string, status = "trial") => ({ ownerId, name, status });
    expect([...repeatedCompanies([row("a", "Jaime"), row("a", "jaime "), row("a", "Jaime", "archived"), row("b", "Loja 1"), row("b", "Loja 2"), row("c", "Jaime")])]).toEqual([["a", 1]]);
  });
  it("shows an ended trial as ended and leaves every other status alone", () => {
    const now = Date.parse("2026-12-22T12:00:00Z"), org = (status: string, planCode = "trial", createdAt = "2026-06-29T22:00:00Z") => ({ status, planCode, createdAt });
    expect(shownStatus(org("trial"), null, now)).toBe("trial_expired");
    expect(shownStatus(org("trial", "trial", "2026-12-20T00:00:00Z"), null, now)).toBe("trial");
    expect(shownStatus(org("trial"), "2027-12-19T23:59:59Z", now)).toBe("trial");
    expect(shownStatus(org("trial"), "2026-07-06T00:00:00Z", now)).toBe("trial_expired");
    for (const status of ["active", "past_due", "trial_pending", "archived"]) expect(shownStatus(org(status), null, now)).toBe(status);
    expect(shownStatus(org("trial", "scale"), null, now)).toBe("trial");
  });
});
