import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ current: vi.fn(), unit: vi.fn(), access: vi.fn(), row: vi.fn(), eq: vi.fn(), upsert: vi.fn(), billable: vi.fn() }));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: m.current }));
vi.mock("@/lib/meta/company-access", () => ({ getMetaWorkspace: m.unit, requireMetaCompanyAccess: m.access }));
vi.mock("@/lib/billing/trial", () => ({ assertBillableAccess: m.billable }));
vi.mock("@/lib/security/public-request-guard", () => ({ validatePublicWriteRequest: () => ({ ok: true }) }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: () => ({ upsert: m.upsert, select: () => ({ eq: (...a: unknown[]) => { m.eq(...a); return { maybeSingle: m.row }; } }) }) }) }));
import { GET, POST } from "@/app/api/dashboard/integrations/google/tag/route";

const url = (id: string) => `https://app.test/api/dashboard/integrations/google/tag?companyId=${id}`;
const person = (isPlatformAdmin: boolean, id: string) => ({ user: { id: "u" }, profile: { isPlatformAdmin }, organization: { id } });
beforeEach(() => {
  vi.clearAllMocks();
  m.current.mockResolvedValue(person(true, "admin-client")); m.unit.mockResolvedValue(person(true, "platform"));
  m.access.mockImplementation(async ({ companyId }: { companyId: string }) => ({ id: companyId, role: "owner" }));
  m.row.mockResolvedValue({ data: null, error: null }); m.upsert.mockResolvedValue({ error: null });
});
describe("Google tag company", () => {
  it("opens the platform's own company in the admin panel", async () => {
    expect((await GET(new Request(url("platform")))).status).toBe(200);
    expect(m.eq).toHaveBeenCalledWith("organization_id", "platform");
  });
  it("saves the tag on the platform's own company", async () => {
    const r = await POST(new Request(url("platform"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ measurementId: "G-ABC123", enabled: false }) }));
    expect(r.status).toBe(200); expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({ organization_id: "platform" }));
  });
  it("keeps the admin's own client company working", async () => { expect((await GET(new Request(url("admin-client")))).status).toBe(200); expect(m.eq).toHaveBeenCalledWith("organization_id", "admin-client"); });
  it("still refuses any other company, for admins and clients", async () => {
    expect((await GET(new Request(url("other")))).status).toBe(403);
    m.current.mockResolvedValue(person(false, "client"));
    expect((await GET(new Request(url("platform")))).status).toBe(403);
    expect(m.access).not.toHaveBeenCalled();
  });
});
