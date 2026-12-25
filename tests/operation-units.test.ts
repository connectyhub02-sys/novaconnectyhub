import { expect, it } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";

// Only the head office and organizations billed to it with the internal plan are units.
function load(cookie: string | undefined) {
  const head = { id: "hq", name: "ConnectyHub", slug: "connectyhub-platform-whatsapp", status: "active", plan_code: "internal", created_at: "1", metadata: null };
  const units = [{ id: "mentoria", name: "Mentoria", slug: "connectyhub-mentoria", status: "active", plan_code: "internal", created_at: "2", metadata: null, billing_organization_id: "hq" }];
  const client = { from: () => {
    const filters: Record<string, unknown> = {};
    const q = { select: () => q, eq: (k: string, v: unknown) => { filters[k] = v; return q; }, order: async () => ({ data: filters.billing_organization_id === "hq" && filters.plan_code === "internal" ? units : [] }),
      single: async () => ({ data: filters.slug === head.slug ? head : null, error: null }) };
    return q;
  } };
  return serverModuleHarness<typeof import("../src/lib/admin/operation-units")>("src/lib/admin/operation-units.ts", {
    react: { cache: (fn: unknown) => fn },
    "next/headers": { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) },
    "@/lib/supabase/service": { createServiceClient: () => client },
    "@/lib/supabase/acting-admin": { actingAdmin: () => acting },
  });
}

let acting: { userId: string; unitId?: string } | null = null;
it("Max works in the head office or in one of its units, never in a customer", async () => {
  acting = { userId: "a" };
  expect((await load("mentoria").selectedOperationUnit()).id).toBe("hq");
  acting = { userId: "a", unitId: "mentoria" };
  expect((await load(undefined).selectedOperationUnit()).id).toBe("mentoria");
  acting = { userId: "a", unitId: "customer-org" };
  await expect(load(undefined).selectedOperationUnit()).rejects.toThrow("fora da operação");
  acting = null;
});
it("selects a ConnectyHub unit only when it belongs to the head office", async () => {
  expect((await load("mentoria").selectedOperationUnit()).id).toBe("mentoria");
  expect((await load("customer-org").selectedOperationUnit()).id).toBe("hq");
  expect((await load(undefined).selectedOperationUnit()).head).toBe(true);
  expect((await load(undefined).listOperationUnits()).map(u => u.id)).toEqual(["hq", "mentoria"]);
});
