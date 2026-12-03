import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { normalizeWhatsappBehaviorSettings } from "../src/lib/whatsapp/agent-behavior";
import { commerceDatabase } from "./helpers/commerce-database";

describe("connecting a WhatsApp instance never enables the new agent", () => {
  it.each(["createProviderInstance", "upsertRecoveredClientInstance"])("persists the off switch and voice preferences via %s", async functionName => {
    const source = ts.createSourceFile("workspace.ts", readFileSync("src/lib/whatsapp/client-workspace.ts", "utf8"), ts.ScriptTarget.Latest, true);
    const fn = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === functionName)!;
    const db = commerceDatabase({ whatsapp_instances: [] });
    const provider = { id: "remote", token: "fixture-token", name: "fixture" };
    const run = runInNewContext(ts.transpileModule(fn.getText(source) + `\n${functionName}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, {
      buildProviderInstanceName: () => "fixture", findProviderInstanceByName: async () => null,
      callUazapi: async () => ({ data: provider }), configureClientWebhook: async () => ({ ok: true }),
      findString: (value: Record<string, unknown>, keys: string[]) => keys.map(key => value[key]).find(item => typeof item === "string") ?? null,
      extractProfileImageUrl: () => null, normalizePhone: () => null,
      previewCredentialValue: () => "fixture", encryptCredentialValue: () => "encrypted-fixture",
      buildAgentInstanceMetadata: () => ({ agent_id: "agent" }), normalizeWhatsappBehaviorSettings,
      readRecord: (value: unknown) => value, sanitizeProviderData: () => ({}),
      archiveWorkspaceInstancesReplacedByNewInstance: async () => undefined,
    }) as (...args: unknown[]) => Promise<unknown>;
    const organization = { id: "org", name: "Fixture", planCode: "scale" };
    const agent = { id: "agent", name: "Fixture", metadata: { whatsapp_behavior_config: { agentEnabled: true, audioVoiceId: "own-voice", audioVoiceName: "Chosen" } } };
    if (functionName === "createProviderInstance") await run(db.client, {}, organization, agent, "owner");
    else await run(db.client, {}, provider, organization, agent, "owner", new Date().toISOString());
    expect(db.tables.whatsapp_instances).toHaveLength(1);
    expect(db.tables.whatsapp_instances[0].metadata).toMatchObject({ behavior_config: { agentEnabled: false, audioVoiceId: "own-voice", audioVoiceName: "Chosen" } });
    expect(agent.metadata.whatsapp_behavior_config.agentEnabled).toBe(true);
  });
});
