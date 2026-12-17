import { describe, expect, it } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as behavior from "@/lib/whatsapp/agent-behavior";

const workspace = serverModuleHarness<{
  loadWorkspaceSettings(db: unknown, org: string): Promise<{ prompt: string; metadata: Record<string, unknown> }>;
  getWorkspaceWhatsappAgent(db: unknown, org: string): Promise<unknown>;
}>("src/lib/whatsapp/client-workspace.ts", { "./agent-behavior": behavior }, ["loadWorkspaceSettings", "getWorkspaceWhatsappAgent"]);

function readOnlyDb() {
  const queries: unknown[][] = [];
  const db = { from(table: string) {
    const filters: Record<string, unknown> = {};
    queries.push([table, filters]);
    return {
      select() { return this; }, order() { return this; }, limit() { return this; },
      eq(key: string, value: unknown) { filters[key] = value; return this; },
      is(key: string, value: unknown) { return this.eq(key, value); },
      contains(key: string, value: unknown) { return this.eq(key, value); },
      maybeSingle() {
        if (table === "agent_registry") return { data: null };
        if (table !== "whatsapp_behavior_settings") throw Error(table);
        if (filters.organization_id === "existing") return { data: { prompt: "company", metadata: { custom: true } } };
        return { data: filters.organization_id === null ? { prompt: "default" } : null };
      },
    };
  } };
  return { queries, db };
}

describe("company settings are not agents", () => {
  it("opens an empty workspace repeatedly without inserting an agent or returning a system identity", async () => {
    const { queries, db } = readOnlyDb();
    for (let n = 0; n < 2; n++) {
      const settings = await workspace.loadWorkspaceSettings(db, "new");
      expect(settings.prompt).toBe("default");
      expect(settings.metadata.whatsapp_behavior_config).toMatchObject({ agentEnabled: false });
      expect(settings).not.toHaveProperty("id");
      expect(await workspace.getWorkspaceWhatsappAgent(db, "new")).toBeNull();
    }
    expect(queries.filter(([table]) => table === "agent_registry")).toEqual(Array(2).fill(["agent_registry", {
      scope: "organization", organization_id: "new", metadata: { client_created: true, agent_kind: "whatsapp" },
    }]));
  });
  it("uses only the requested company's settings", async () => {
    const { queries, db } = readOnlyDb();
    expect(await workspace.loadWorkspaceSettings(db, "existing")).toEqual({ prompt: "company", metadata: { custom: true } });
    expect(queries).toEqual([["whatsapp_behavior_settings", { organization_id: "existing" }]]);
  });
});
