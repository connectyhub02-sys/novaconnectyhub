import { describe, expect, it } from "vitest";
import {
  metaSocialCommentReceivedEventName,
  metaSocialMessageReceivedEventName,
  resolveMetaSocialQueueDecision,
  resolveMetaSocialTrigger,
} from "../src/lib/meta/social-agent-policy";

describe("Meta social agent queue policy", () => {
  it("does not queue Meta channels until the user enables them", () => {
    const decision = resolveMetaSocialQueueDecision({
      channel: "instagram_direct",
      config: null,
    });

    expect(decision).toMatchObject({
      shouldQueue: false,
      reason: "channel_disabled",
      triggerSource: metaSocialMessageReceivedEventName,
    });
  });

  it("routes private social messages through the message queue", () => {
    const decision = resolveMetaSocialQueueDecision({
      channel: "instagram_direct",
      config: {
        channels: {
          instagram_direct: {
            enabled: true,
            autoReply: true,
            requiresHumanApproval: false,
          },
        },
      },
      agentRequiresHumanApproval: false,
    });

    expect(decision.shouldQueue).toBe(true);

    if (!decision.shouldQueue) {
      throw new Error("Expected Instagram Direct to be queued.");
    }

    expect(decision.triggerSource).toBe(metaSocialMessageReceivedEventName);
    expect(decision.requiresHumanApproval).toBe(false);
    expect(decision.finalRunStatus).toBe("completed");
    expect(decision.autoSendBlocked).toBe(false);
  });

  it.each(["instagram_comments", "facebook_comments"] as const)("does not generate or queue %s without a matching automation", (channel) => {
    const decision = resolveMetaSocialQueueDecision({
      channel,
      config: { channels: { [channel]: { enabled: true, autoReply: true, requiresHumanApproval: false } } },
      agentRequiresHumanApproval: false,
    });
    expect(decision).toMatchObject({ shouldQueue: false, reason: "automation_no_match", triggerSource: metaSocialCommentReceivedEventName });
  });

  it("keeps the agent-level approval rule across social channels", () => {
    const decision = resolveMetaSocialQueueDecision({
      channel: "facebook_messenger",
      config: {
        channels: {
          facebook_messenger: {
            enabled: true,
            autoReply: true,
            requiresHumanApproval: false,
          },
        },
      },
      agentRequiresHumanApproval: true,
    });

    expect(decision.shouldQueue).toBe(true);

    if (!decision.shouldQueue) {
      throw new Error("Expected Facebook Messenger to be queued.");
    }

    expect(decision.requiresHumanApproval).toBe(true);
    expect(decision.approvalReasons).toEqual(["agent_requires_human_approval"]);
  });

  it("keeps direct and comment triggers separate", () => {
    expect(resolveMetaSocialTrigger("instagram_direct")).toBe(metaSocialMessageReceivedEventName);
    expect(resolveMetaSocialTrigger("instagram_comments")).toBe(metaSocialCommentReceivedEventName);
  });
});

describe("private channel consent",()=>{
  it.each(["instagram_direct","facebook_messenger"] as const)("requires an explicit choice for %s and honors later review",channel=>{
    const decide=(privateReplyConsent:boolean,requiresHumanApproval=false)=>resolveMetaSocialQueueDecision({
      channel,agentRequiresHumanApproval:true,
      config:{channels:{[channel]:{enabled:true,autoReply:true,privateReplyConsent,requiresHumanApproval}}},
    });
    expect(decide(false)).toMatchObject({autoSendBlocked:true});
    expect(decide(true)).toMatchObject({autoSendBlocked:false});
    expect(decide(true,true)).toMatchObject({autoSendBlocked:true});
  });
});
