import * as crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as automations from "../src/lib/meta/comment-automations";
import * as channels from "../src/lib/agents/multichannel";
import * as policy from "../src/lib/meta/social-agent-policy";

type Intent = { decision: "yes"; index: number; reason: string } | { decision: "no" | "unsure"; reason: string };
type Written = { answer: true; text: string; strange?: boolean; message?: string; pending?: string; via?: "direct" } | { answer: false; reason: string };
function fixture(stale = false, part?: "public", read?: () => Promise<Intent>, otherwise = false, written: Written = { answer: true, text: "Te mandei no direct!" }, ids = { offer: "offer", trigger: "any_comment" }, direct = false) {
  const rule = automations.normalizeSocialAutomations({
    rules: [
      {
        id: ids.offer,
        name: "Offer",
        enabled: true,
        trigger: "any_comment",
        action: "private_message",
        text: "Aqui está seu material",
        requireApproval: false,
        publicReply: true,
        publicText: "Convide para seguir",
      },
    ],
  }).rules[0];
  const metadata: Record<string, unknown> = {
    channel: "instagram_comments",
    messageId: "message",
    conversationId: "conversation",
    ...(read
      ? { comment_intent: { candidates: [{ agentId: "agent", rule: { ...rule, trigger: "keyword", keywords: ["quero"] } }], otherwise: otherwise ? { agentId: "agent", rule: { ...rule, id: "network", ...(ids.offer.startsWith("link-") ? { action: "public_ai" } : {}) } } : null, posts: ["1"] } }
      : { comment_automation: rule }),
    ...(part ? { comment_automation_part: part } : {}),
  };
  const run = {
    id: "run",
    agent_id: "agent",
    organization_id: "org",
    run_status: "queued",
    metadata,
  };
  const writes: Record<string, unknown>[] = [];
  const client = {
    from: (table: string) => {
      let writing = false;
      const q = {
        select: () => q,
        eq: () => q,
        in: () => q,
        order: () => q,
        limit: () => q,
        update: (data: Record<string, unknown>) => {
          writing = true;
          writes.push(data);
          return q;
        },
        maybeSingle: async () => ({
          error: null,
          data: writing
            ? { id: "run" }
            : table === "agent_runs"
              ? run
              : {
                  id: "agent",
                  status: "active",
                  metadata: {
                    multichannel_config: {
                      channels: { instagram_comments: { enabled: true }, instagram_direct: { enabled: direct } },
                    },
                    ...(direct ? { social_automations: { rules: [{ id: "rede-instagram", name: "Rede", enabled: true, platform: "instagram", trigger: "any_comment", action: "public_ai", text: "", requireApproval: false }] } } : {}),
                  },
                },
        }),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve({ error: null }).then(resolve),
      };
      return q;
    },
  };
  const generate = vi.fn();
  const write = vi.fn(async (input: { extra?: string; instruction: string; comment: { text: string }; forced?: boolean }): Promise<Written> => { void input; return written; });
  const dispatch = vi.fn(), keep = vi.fn();
  const guard = vi.fn(async () => {
    if (stale) throw new Error("Rule disabled");
  });
  const subject = serverModuleHarness<
    typeof import("../src/lib/meta/social-agent-queue")
  >("src/lib/meta/social-agent-queue.ts", {
    "./social-scope": { isInternalSocialCompany: async () => false },
    "./comment-automations": automations,
    "./comment-intent": { readCommentIntent: read },
    "../agents/multichannel": channels,
    "./social-agent-policy": policy,
    "@/lib/billing/trial": { getOrganizationBillingAccess: async () => ({}) },
    "@/lib/billing/plan-entitlements": {
      resolveMetaSocialChannelsEntitlement: () => ({ allowed: true }),
    },
    "./social-agent-generation": { generateMetaAgentReply: generate },
    "@/lib/social/comment-agent": { writeCommentReply: write },
    "@/lib/social/comment-care": { keepPromise: keep, talkWay: async () => null },
    "./social-auto-send-guard": { assertMetaAutomaticSendAllowed: guard },
    "./social-dispatcher": { enqueueApprovedMetaSocialDispatch: dispatch },
  });
  return {
    process: () =>
      subject.processMetaSocialAgentRun({
        runId: "run",
        client: client as never,
      }),
    generate,
    write,
    dispatch,
    keep,
    metadata,
    guard,
    writes,
  };
}
describe("comment automation runtime", () => {
  it("uses the chosen private message without generating or billing AI", async () => {
    const f = fixture();
    expect(await f.process()).toMatchObject({ status: "completed" });
    expect(f.generate).not.toHaveBeenCalled();
    expect(f.guard).toHaveBeenCalled();
    expect(f.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          social_suggested_reply_text: "Aqui está seu material",
          social_suggested_reply_source: "automation_message",
        }),
      }),
    );
  });
  it("does not dispatch or generate after a rule is paused", async () => {
    const f = fixture(true);
    expect(await f.process()).toMatchObject({ status: "failed" });
    expect(f.dispatch).not.toHaveBeenCalled();
    expect(f.generate).not.toHaveBeenCalled();
  });
  it("writes the public answer that follows the private message, checked as its own part", async () => {
    const f = fixture(false, "public");
    expect(await f.process()).toMatchObject({ status: "completed" });
    expect(f.write.mock.calls[0][0].extra).toMatch(/privado[\s\S]*Convide para seguir/);
    expect(f.guard).toHaveBeenCalledWith(expect.objectContaining({ automationPart: "public" }));
    expect(f.dispatch).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ social_approved_reply_text: "Te mandei no direct!" }) }));
  });
});

describe("the AI reads what the person meant", () => {
  const says = (decision: "no" | "unsure") => async () => ({ decision, reason: "lido" });
  const last = (f: ReturnType<typeof fixture>) => f.writes.at(-1) as { run_status: string; metadata: Record<string, unknown> };
  it("sends the offer when the comment asks for it in other words", async () => {
    const f = fixture(false, undefined, async () => ({ decision: "yes", index: 0, reason: "pediu" }));
    expect(await f.process()).toMatchObject({ status: "completed" });
    expect(f.dispatch).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ social_suggested_reply_text: "Aqui está seu material", comment_automation: expect.objectContaining({ id: "offer" }) }) }));
  });
  it("leaves a refusal without answer, or to the normal answer of the network when it is on", async () => {
    const alone = fixture(false, undefined, says("no"));
    expect(await alone.process()).toMatchObject({ status: "cancelled", reason: "intent_no" }); expect(alone.dispatch).not.toHaveBeenCalled();
    const network = fixture(false, undefined, says("no"), true);
    expect(await network.process()).toMatchObject({ status: "completed" });
    expect(network.dispatch).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ comment_automation: expect.objectContaining({ id: "network" }) }) }));
  });
  it("sends nothing in doubt, even with the network answer on, and says so", async () => {
    const f = fixture(false, undefined, says("unsure"), true);
    expect(await f.process()).toMatchObject({ status: "cancelled", reason: "intent_unsure" });
    expect(f.dispatch).not.toHaveBeenCalled(); expect(last(f).metadata.social_agent_cancelled_reason).toBe("intent_unsure");
  });
  it("sends nothing when the comment could not be read", async () => {
    const f = fixture(false, undefined, async () => { throw new Error("offline"); }, true);
    expect(await f.process()).toMatchObject({ status: "failed", reason: "intent_failed" }); expect(f.dispatch).not.toHaveBeenCalled();
  });
});

describe("the prompt for comments", () => {
  const unsure = async () => ({ decision: "unsure" as const, reason: "lido" });
  it("leaves the comment without answer when the AI says so, and keeps the reason", async () => {
    const f = fixture(false, undefined, unsure, true, { answer: false, reason: "Só um emoji" }, { offer: "link-instagram", trigger: "any_comment" });
    expect(await f.process()).toMatchObject({ status: "cancelled", reason: "comment_skipped" }); expect(f.dispatch).not.toHaveBeenCalled();
    expect(f.writes.at(-1)).toMatchObject({ metadata: { comment_skip_note: "Só um emoji" } });
  });
  it("gives the normal answer when it is not sure of the interest, without the private link", async () => {
    const f = fixture(false, undefined, unsure, true, { answer: true, text: "Obrigada!" }, { offer: "link-instagram", trigger: "any_comment" });
    expect(await f.process()).toMatchObject({ status: "completed" });
    expect(f.dispatch).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ social_approved_reply_text: "Obrigada!" }) }));
  });
  it("holds an address the owner did not choose until a person approves", async () => {
    const f = fixture(false, "public", undefined, false, { answer: true, text: "Veja www.outro.com", strange: true });
    expect(await f.process()).toMatchObject({ status: "needs_approval" }); expect(f.dispatch).not.toHaveBeenCalled();
  });
});

describe("when a comment is not enough", () => {
  it("publishes the text written with the private message, without writing again", async () => {
    const q = fixture(false, "public"); q.metadata.comment_public_text = "Te chamei no privado!";
    expect(await q.process()).toMatchObject({ status: "completed" }); expect(q.write).not.toHaveBeenCalled();
    expect(q.dispatch).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ social_approved_reply_text: "Te chamei no privado!" }) }));
  });
  it("calls the person to the Direct and keeps what was promised", async () => {
    const f = fixture(false, undefined, async () => ({ decision: "unsure", reason: "lido" }), true, { answer: true, text: "Te chamei no privado!", message: "Oi! Qual cidade?", pending: "Confirmar a entrega", via: "direct" }, { offer: "link-instagram", trigger: "any_comment" }, true);
    expect(await f.process()).toMatchObject({ status: "completed" });
    expect(f.dispatch).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ social_approved_reply_text: "Oi! Qual cidade?", comment_public_text: "Te chamei no privado!", comment_automation: expect.objectContaining({ id: "conversa-instagram" }) }) }));
    expect(f.keep).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ promise: "Confirmar a entrega", via: "direct" }));
  });
});

describe("the public answer after the private message", () => {
  const from = { channel: "instagram_comments", providerMessageId: "instagram_comments:9", messageId: "m", conversationId: "c", sourceCommentId: "9", meta_dispatch_status: "sent", ready_for_meta_dispatch: true, social_approved_reply_text: "Material", comment_automation: { id: "offer" } };
  function queue() {
    const rows = new Map<string, Record<string, unknown>>(), send = vi.fn(async () => undefined);
    const client = { from: () => ({ insert: (row: Record<string, unknown>) => ({ select: () => ({ single: async () => { const id = String(row.id); if (rows.has(id)) return { data: null, error: { code: "23505" } }; rows.set(id, row); return { data: { id }, error: null }; } }) }) }) };
    const api = serverModuleHarness<typeof import("../src/lib/meta/social-agent-queue")>("src/lib/meta/social-agent-queue.ts", { "node:crypto": crypto, "../inngest/client": { inngest: { send } }, "./social-agent-policy": policy, "./comment-automations": automations, "../agents/multichannel": channels });
    return { rows, send, run: (metadata: Record<string, unknown> = from) => api.enqueuePublicCommentReply(client as never, { agent_id: "a", organization_id: "o", metadata }) };
  }
  it("starts once, without carrying the private text or its sending state", async () => {
    const q = queue();
    expect(await q.run()).toBeTruthy(); expect(await q.run()).toBeNull();
    expect(q.send).toHaveBeenCalledTimes(1);
    const [row] = [...q.rows.values()] as { metadata: Record<string, unknown> }[];
    expect(row.metadata).toMatchObject({ comment_automation_part: "public", sourceCommentId: "9" });
    for (const key of ["meta_dispatch_status", "ready_for_meta_dispatch", "social_approved_reply_text"]) expect(row.metadata).not.toHaveProperty(key);
  });
  it("never answers its own public part", async () => { expect(await queue().run({ ...from, comment_automation_part: "public" })).toBeNull(); });
});

describe("what the Page feed sends besides comments", () => {
  const snapshot = (value: object, sourceCommentId: string | null = "1_2") => ({ direction: "inbound", channel: "facebook_comments", sourceCommentId, sourcePostId: "1_9", textContent: "", externalAccountId: "1", metadata: { value } });
  const entitlement = vi.fn(() => ({ allowed: false }));
  const api = serverModuleHarness<typeof import("../src/lib/meta/social-agent-queue")>("src/lib/meta/social-agent-queue.ts", { "node:crypto": crypto, "../inngest/client": { inngest: {} }, "./social-agent-policy": policy, "./comment-automations": automations, "../agents/multichannel": channels, "@/lib/billing/trial": { getOrganizationBillingAccess: async () => ({}) }, "@/lib/billing/plan-entitlements": { resolveMetaSocialChannelsEntitlement: entitlement } });
  const run = (s: object) => api.enqueueMetaSocialAgentRun({ client: {}, integration: { organization_id: "o" }, snapshot: s } as never);
  it("never wakes the agent for a like, an edit or a removal", async () => {
    for (const s of [snapshot({ item: "reaction", verb: "add" }, null), snapshot({ item: "comment", verb: "edited" }), snapshot({ item: "comment", verb: "remove" })]) expect(await run(s)).toMatchObject({ reason: "not_a_comment" });
    expect(entitlement).not.toHaveBeenCalled();
    expect(await run(snapshot({ item: "comment", verb: "add" }))).toMatchObject({ reason: "plan_blocked" });
    expect(await run({ ...snapshot({}), channel: "instagram_comments" })).toMatchObject({ reason: "plan_blocked" });
  });
});
