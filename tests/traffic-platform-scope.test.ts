import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
import { prepareTrafficAiExecutionDraft, updateTrafficAiActionStatus, updateTrafficAiExecutionDraftStatus } from "@/lib/traffic/traffic-ai-operations";

function database(platform: "meta" | "google", organizationId = "org-a") {
  const row: Record<string, unknown> = { id: "item-a", organization_id: organizationId, platform, status: "queued" };
  const insert = vi.fn(() => { throw new Error("Unexpected insert"); });
  const client = { from: vi.fn(() => {
    const filters: [string, unknown][] = [];
    let patch: Record<string, unknown> | undefined;
    const query = {
      select: () => query,
      update: (value: Record<string, unknown>) => { patch = value; return query; },
      eq: (column: string, value: unknown) => { filters.push([column, value]); return query; },
      insert,
      maybeSingle: async () => {
        if (!filters.every(([column, value]) => row[column] === value)) return { data: null, error: null };
        if (patch) Object.assign(row, patch);
        return { data: { ...row }, error: null };
      },
    };
    return query;
  }) };
  return { row, insert, client: client as unknown as SupabaseClient };
}

describe("Google traffic access stays scoped to Google records", () => {
  it("cannot update a Meta action by claiming the Google platform", async () => {
    const db = database("meta");
    await expect(updateTrafficAiActionStatus({ client: db.client, organizationId: "org-a", actionItemId: "item-a", platform: "google", status: "done" })).rejects.toThrow("Acao nao encontrada");
    expect(db.row.status).toBe("queued");
  });
  it("cannot prepare an execution for an action on a different platform", async () => {
    const db = database("meta");
    await expect(prepareTrafficAiExecutionDraft({ client: db.client, organizationId: "org-a", actionItemId: "item-a", platform: "google" })).rejects.toThrow("Acao nao encontrada");
    expect(db.insert).not.toHaveBeenCalled();
  });
  it("cannot approve a Meta draft through Google access", async () => {
    const db = database("meta");
    await expect(updateTrafficAiExecutionDraftStatus({ client: db.client, organizationId: "org-a", draftId: "item-a", platform: "google", status: "approved" })).rejects.toThrow("Rascunho de execucao nao encontrado");
    expect(db.row.status).toBe("queued");
  });
  it("updates a matching Google action but rejects another company", async () => {
    const db = database("google");
    await expect(updateTrafficAiActionStatus({ client: db.client, organizationId: "org-b", actionItemId: "item-a", platform: "google", status: "done" })).rejects.toThrow();
    expect(db.row.status).toBe("queued");
    await updateTrafficAiActionStatus({ client: db.client, organizationId: "org-a", actionItemId: "item-a", platform: "google", status: "done" });
    expect(db.row.status).toBe("done");
  });
});
