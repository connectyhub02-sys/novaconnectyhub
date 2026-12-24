import { NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { commerceDatabase } from "./helpers/commerce-database";

const org = "12345678-1234-4234-8234-123456789abc", request = "12345678-1234-4234-8234-123456789def";
function setup(organization: Record<string, unknown> = {}, rpcResult: { data?: unknown; error?: { message: string } | null } = {}, tables = {}) {
  const db = commerceDatabase({ organizations: [{ id: org, name: "Cliente", plan_code: "scale", status: "suspended", billing_organization_id: null, ...organization }], maintenance_audit_logs: [], credit_transactions: [], organization_custom_contracts: [], ...tables });
  const rpc = vi.fn(async () => ({ data: rpcResult.data ?? {}, error: rpcResult.error ?? null }));
  const grantCredits = vi.fn(async () => "tx");
  const route = serverModuleHarness<typeof import("../src/app/api/admin/billing/customer-control/route")>("src/app/api/admin/billing/customer-control/route.ts", {
    "next/server": { NextResponse }, "next/cache": { revalidatePath: vi.fn() },
    "@/lib/billing/cost-center": { grantCredits }, "@/lib/billing/commercial-terms": {},
    "@/lib/billing/platform-billing-webhook": {}, "@/lib/sales-catalog/mercado-pago": {},
    "@/lib/supabase/admin-auth": { requirePlatformAdmin: async () => ({ userId: "admin" }) },
    "@/lib/supabase/service": { createServiceClient: () => Object.assign(db.client as object, { rpc }) },
  });
  const send = async (body: Record<string, unknown>) => {
    const response = await route.POST(new Request("http://x", { method: "POST", body: JSON.stringify({ organizationId: org, requestId: request, reason: "Ajuste", ...body }) }) as never);
    return { status: response.status, body: await response.json() };
  };
  return { send, rpc, grantCredits };
}

describe("admin customer control", () => {
  it("removes credits from a blocked customer through the administrative operation", async () => {
    const h = setup({}, { data: { amountCredits: 10.5, balanceAfterCredits: 0 } });
    expect((await h.send({ action: "remove_credits", removeAllCredits: true, amountCredits: 1000 })).status).toBe(200);
    expect(h.rpc).toHaveBeenCalledWith("admin_remove_credits", { p_org: org, p_actor: "admin", p_amount: null, p_request: request, p_reason: "Ajuste" });
    await h.send({ action: "remove_credits", amountCredits: 10.5 });
    expect(h.rpc).toHaveBeenLastCalledWith("admin_remove_credits", expect.objectContaining({ p_amount: 10.5 }));
  });
  it("explains a refused removal", async () => {
    const h = setup({}, { error: { message: "AUTOMATIC_TOPUP_ACTIVE" } });
    const result = await h.send({ action: "remove_credits", amountCredits: 10 });
    expect(result.status).toBe(500);
    expect(result.body.error).toContain("recarga automática");
  });
  it("does not downgrade a paying customer with free days, nor change plans of blocked, internal or linked accounts", async () => {
    expect((await setup({ status: "active" }).send({ action: "extend_trial", days: 7 })).body.error).toContain("plano pago");
    expect((await setup().send({ action: "renew_plan", planCode: "scale" })).body.error).toContain("Desbloqueie");
    expect((await setup({ plan_code: "internal", status: "active" }).send({ action: "activate_plan", planCode: "pro" })).body.error).toContain("interna");
    expect((await setup({ status: "active", billing_organization_id: request }).send({ action: "activate_plan", planCode: "pro" })).body.error).toContain("outra conta");
    expect((await setup({ status: "active" }).send({ action: "activate_plan", planCode: "intelligence_avulso" })).body.error).toContain("Start, Pro ou Scale");
    expect((await setup({ status: "archived" }).send({ action: "grant_credits", amountCredits: 10 })).body.error).toContain("arquivada");
  });
  it("sends credits to the wallet that pays and does not repeat a confirmed request", async () => {
    const h = setup({ status: "active", billing_organization_id: request });
    await h.send({ action: "grant_credits", amountCredits: 10 });
    expect(h.grantCredits).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ organizationId: request, amountCredits: 10 }));
    const repeated = setup({ status: "active" }, {}, { credit_transactions: [{ id: "old", organization_id: org, external_reference: `admin-grant:${org}:${request}` }] });
    expect((await repeated.send({ action: "grant_credits", amountCredits: 10 })).status).toBe(200);
    expect(repeated.grantCredits).not.toHaveBeenCalled();
  });
  it("warns when unblocking does not restore access", async () => {
    const result = await setup({}, { data: { status: "active", accessAllowed: false, accessReason: "paid_expired" } }).send({ action: "unblock_access" });
    expect(result.body).toMatchObject({ warning: true });
    expect(result.body.message).toContain("o plano venceu");
  });
});
