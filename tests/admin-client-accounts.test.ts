import { describe, expect, it } from "vitest";
import { recurringRevenue, repeatedCompanies } from "../src/lib/admin/client-accounts";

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
});
