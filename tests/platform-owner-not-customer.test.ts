import { beforeEach, expect, it, vi } from "vitest";

const access = vi.hoisted(() => ({ workspace: vi.fn(), billing: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: access.workspace, ensureStarterOrganization: vi.fn() }));
vi.mock("@/lib/billing/trial", () => ({ getOrganizationBillingAccess: access.billing }));
vi.mock("@/lib/billing/reply-estimate", () => ({ estimateReplies: async () => ({ estimatedReplies: 0 }) }));
vi.mock("@/lib/billing/publishing-service-access", () => ({ hasPublishingService: async () => false }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn(() => database({})) }));

/** Answers any chain with the rows of the table; tables without rows are empty. */
function database(tables: Record<string, unknown[]>) {
  const from = (name: string) => {
    const result = { data: tables[name] ?? [], error: null, count: 0 };
    const chain: unknown = new Proxy({}, { get: (_, key) =>
      key === "then" ? (done: (value: unknown) => void) => done(result)
        : key === "maybeSingle" ? async () => ({ data: null, error: null }) : () => chain });
    return chain;
  };
  return { from, auth: { admin: { listUsers: async () => ({ data: { users: tables.users ?? [] }, error: null }) } } };
}

beforeEach(() => vi.clearAllMocks());

it("never tells the platform owner that a trial ended", async () => {
  const { GET } = await import("@/app/api/dashboard/billing/status/route");
  access.billing.mockResolvedValue({ state: "trial_expired", balanceCredits: 0, canUseBillableFeatures: false });
  access.workspace.mockResolvedValue({ profile: { isPlatformAdmin: true }, organization: { id: "old-trial" } });
  expect(await (await GET()).json()).toEqual({ platformAdmin: true });
  expect(access.billing).not.toHaveBeenCalled();
  access.workspace.mockResolvedValue({ profile: { isPlatformAdmin: false }, organization: { id: "customer" } });
  expect((await (await GET()).json()).billingAccess.state).toBe("trial_expired");
});

it("lists and counts customers without the platform owner", async () => {
  const { getAdminPlatformUsers } = await import("@/lib/admin/users");
  const org = (id: string) => ({ id, name: id, status: "trial", plan_code: "trial", created_at: "2026-06-01T00:00:00Z" });
  const client = database({
    users: [{ id: "owner", email: "owner@example.com" }, { id: "customer", email: "customer@example.com" }],
    profiles: [{ id: "owner", is_platform_admin: true }, { id: "customer", is_platform_admin: false }],
    organization_members: [{ user_id: "owner", role: "owner", organizations: org("old-trial") }, { user_id: "customer", role: "owner", organizations: org("shop") }],
  });
  const { users } = await getAdminPlatformUsers(client as never);
  expect(users.map(user => user.id)).toEqual(["customer"]);
  expect(users[0].companies).toHaveLength(1);
});
