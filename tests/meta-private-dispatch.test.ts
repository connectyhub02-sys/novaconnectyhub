import { describe, it, expect } from "vitest";
import * as crypto from "node:crypto";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as conversation from "../src/lib/meta/private-conversation";
import * as policy from "../src/lib/meta/social-dispatch-policy";
import * as agentPolicy from "../src/lib/meta/social-agent-policy";
import * as audit from "../src/lib/meta/social-dispatch-audit";

type Dispatcher = typeof import("../src/lib/meta/social-dispatcher");
type Row = Record<string, unknown>;

function simulate(channel: string, interrupt?: "inbound" | "human" | "indicator" | "second") {
  const requests: string[] = [];
  const delays: number[] = [];
  const saved: Row[] = [];
  const run = {
    id: "run", organization_id: "org", agent_id: "agent", run_status: "completed",
    metadata: {
      channel, messageId: "original", conversationId: "chat", externalUserId: "123",
      social_approved_reply_text: "Oi! Tudo bem?\n\nComo posso ajudar?",
      ready_for_meta_dispatch: true, meta_dispatch_status: "pending_adapter",
      social_split_messages: true, social_approval_source: "agent_channel_configuration",
    } as Row,
  };
  const client = {
    from(table: string) {
      return {
        select() { return this; }, eq() { return this; }, order() { return this; }, limit() { return this; },
        update(patch: Row) {
          if (table === "agent_runs") Object.assign(run,patch);
          return this;
        },
        insert(row: Row) { saved.push(row); return this; },
        single() { return {data:{id:"out" + saved.length, occurred_at:new Date().toISOString()}}; },
        in() { return {data:[{env_name:"FACEBOOK_PAGE_ACCESS_TOKEN",encrypted_value:"mock"}]}; },
        maybeSingle() {
          if (table === "agent_runs") return {data:run};
          if (table === "conversation_messages") return {data:{id:interrupt === "inbound" && saved.length ? "new" : "original"}};
          if (table === "organization_integrations") return {data:{metadata:{selected_facebook_page_id:"455"}}};
          return {data:{metadata:{}}};
        },
      };
    },
  } as unknown as Parameters<Dispatcher["processApprovedMetaSocialDispatch"]>[0]["client"];
  const dispatch = serverModuleHarness<Dispatcher>("src/lib/meta/social-dispatcher.ts", {
    "node:crypto":crypto,
    "./social-agent-policy": agentPolicy,
    "./social-dispatch-policy": {...policy, evaluateMetaSocialDispatchReadiness: () => ({ok:true})},
    "./social-dispatch-audit":audit,
    "./private-conversation": conversation,
    "./comment-automations": {storedCommentAutomation: () => null},
    "./social-auto-send-guard": {assertMetaAutomaticSendAllowed: () => {
      if (interrupt === "human" && saved.length) throw Error("paused");
      return {};
    }},
    "@/lib/billing/trial": {getOrganizationBillingAccess: () => ({})},
    "@/lib/billing/publishing-service-access": {assertPublishingContract: () => undefined},
    "@/lib/billing/plan-entitlements": {resolveMetaSocialChannelsEntitlement: () => ({allowed:true})},
    "@/lib/client-os/guided-oauth": {loadMetaGuidedOAuthConfig: () => ({graphVersion:"v25.0",appSecret:"mock"})},
    "@/lib/security/credentials-crypto": {decryptCredentialValue: () => "mock"},
  }, [], {
    Headers, URLSearchParams,
    setTimeout: (fn: () => void, delay: number) => { delays.push(delay); fn(); },
    fetch: async (url:string, {body}: {body:string}) => {
      const payload = JSON.parse(body);
      expect(new URL(url).pathname).toBe("/v25.0/455/messages");
      expect(payload.recipient.id).toBe("123");
      requests.push(payload.sender_action || payload.message.text);
      if (payload.sender_action && interrupt === "indicator") throw Error("unsupported");
      if (!payload.sender_action && interrupt === "second" && saved.length) return Response.json({}, {status:400});
      return Response.json({message_id:"mid"+(saved.length+1)});
    },
  });
  return {requests, delays, saved, run, send: () => dispatch.processApprovedMetaSocialDispatch({runId:run.id, client})};
}

describe("Private Meta messages sent by the agent", () => {
  for (const channel of ["facebook_messenger","instagram_direct"]) {
    it("paces and persists two separate bubbles for " + channel, async () => {
      const test = simulate(channel);
      expect(await test.send()).toMatchObject({status:"sent"});
      expect(test.requests).toEqual(["typing_on","Oi! Tudo bem?","typing_off","typing_on","Como posso ajudar?","typing_off"]);
      expect(test.delays).toHaveLength(2);
      expect(test.saved.map(m => m.text_content)).toEqual(["Oi! Tudo bem?","Como posso ajudar?"]);
      expect(test.run.metadata.meta_dispatch_provider_message_ids).toEqual(["mid1","mid2"]);
      expect(await test.send()).toMatchObject({status:"skipped"});
    });
  }
  for (const why of ["inbound","human","second"] as const) {
    it("interrupts safely after a partial send on " + why, async () => {
      const test = simulate("instagram_direct", why);
      expect(await test.send()).toMatchObject({status:"failed"});
      expect(test.requests.at(-1)).toBe("typing_off");
      expect(test.run.metadata).toMatchObject({meta_dispatch_status:"partial", ready_for_meta_dispatch:false});
      expect(await test.send()).toMatchObject({status:"skipped"});
      expect(test.saved).toHaveLength(1);
    });
  }
  it("does not lose messages if typing is unavailable", async () => {
    const test = simulate("facebook_messenger","indicator");
    expect(await test.send()).toMatchObject({status:"sent"});
    expect(test.saved).toHaveLength(2);
  });
});
