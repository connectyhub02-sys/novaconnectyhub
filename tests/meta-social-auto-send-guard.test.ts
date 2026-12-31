import * as commentAutomations from "../src/lib/meta/comment-automations";
import * as multichannel from "../src/lib/agents/multichannel";
import { describe, it, expect } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import { resolveMetaSocialQueueDecision } from "../src/lib/meta/social-agent-policy";
function fixture(
  block?: "pause" | "optout" | "approval" | "foreign",
  automation?: commentAutomations.CommentAutomation,
  saved = automation,
  automationPart?: string,
) {
  const scopes: Array<[string, string, unknown]> = [];
  const client = {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => {
          scopes.push([table, k, v]);
          return q;
        },
        maybeSingle: async () => ({
          error: null,
          data:
            block === "foreign"
              ? null
              : table === "agent_registry"
                ? {
                    status: "active",
                    requires_human_approval: block === "approval",
                    metadata: {
                      social_automations: { rules: saved ? [saved] : [] },
                      multichannel_config: {
                        channels: {
                          instagram_comments: { enabled: true },
                          instagram_direct: {
                            enabled: true,
                            autoReply: true,
                            requiresHumanApproval: false,
                          },
                        },
                      },
                    },
                  }
                : table === "conversations"
                  ? {
                      channel: automation
                        ? "instagram_comments"
                        : "instagram_direct",
                      lead_id: "lead",
                      metadata:
                        block === "pause"
                          ? {
                              human_intervention: {
                                paused_until: "2099-01-01",
                              },
                            }
                          : {},
                    }
                  : {
                      metadata:
                        block === "optout"
                          ? { opt_out: { requested_at: "2026-10-11" } }
                          : {},
                    },
        }),
      };
      return q;
    },
  };
  const subject = serverModuleHarness<
    typeof import("../src/lib/meta/social-auto-send-guard")
  >("src/lib/meta/social-auto-send-guard.ts", {
    "./social-scope": { isInternalSocialCompany: async () => false },
    "./social-agent-policy": { resolveMetaSocialQueueDecision },
    "./comment-automations": commentAutomations,
    "@/lib/agents/multichannel": multichannel,
    "@/lib/whatsapp/agent-behavior": {
      normalizeWhatsappBehaviorSettings: () => ({ agentEnabled: true }),
    },
  });
  return {
    run: () =>
      subject.assertMetaAutomaticSendAllowed({
        client: client as never,
        organizationId: "org-a",
        agentId: "agent",
        conversationId: "conversation",
        channel: automation ? "instagram_comments" : "instagram_direct",
        automation,
        automationPart,
      }),
    scopes,
  };
}
describe("autonomous social send revalidation", () => {
  it("rechecks a comment rule after generation and refuses changed or paused rules", async () => {
    const rule = commentAutomations.normalizeSocialAutomations({
      rules: [
        {
          id: "offer",
          name: "Offer",
          enabled: true,
          trigger: "any_comment",
          action: "private_message",
          text: "Material",
          requireApproval: false,
        },
      ],
    }).rules[0];
    expect(await fixture(undefined, rule).run()).toMatchObject({
      allowPrivateReplies: true,
    });
    await expect(
      fixture(undefined, rule, { ...rule, enabled: false }).run(),
    ).rejects.toThrow("Automação alterada");
    await expect(
      fixture(undefined, rule, { ...rule, text: "Alterado" }).run(),
    ).rejects.toThrow("Automação alterada");
    await expect(fixture("optout", rule).run()).rejects.toThrow();
  });
  it("allows the public part only while the rule still asks for it", async () => {
    const rule = commentAutomations.normalizeSocialAutomations({ rules: [{ id: "offer", name: "Offer", enabled: true, trigger: "any_comment", action: "private_message", text: "Material", requireApproval: false, publicReply: true }] }).rules[0];
    expect(await fixture(undefined, rule, rule, "public").run()).toMatchObject({ allowPublicReplies: true, allowPrivateReplies: false });
    expect(await fixture(undefined, rule).run()).toMatchObject({ allowPublicReplies: false, allowPrivateReplies: true });
    const without = { ...rule, publicReply: false };
    await expect(fixture(undefined, without, without, "public").run()).rejects.toThrow();
  });
  it.each(["pause", "optout", "approval", "foreign"] as const)(
    "blocks when %s changes after generation",
    async (block) => {
      await expect(fixture(block).run()).rejects.toThrow();
    },
  );
  it("checks the current agent, conversation and lead inside one organization", async () => {
    const f = fixture();
    expect(await f.run()).toMatchObject({ enabled: true, autoReply: true });
    for (const table of ["agent_registry", "conversations", "leads"])
      expect(f.scopes).toContainEqual([table, "organization_id", "org-a"]);
  });
});
