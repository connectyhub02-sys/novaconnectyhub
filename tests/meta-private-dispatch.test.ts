import { describe, it, expect, vi } from "vitest";
import * as crypto from "node:crypto";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as delivery from "../src/lib/meta/private-delivery";
import * as compliance from "../src/lib/meta/social-product-compliance";
import {defaultWhatsappBehaviorConfig} from "../src/lib/whatsapp/agent-behavior";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/meta/private-product-links",()=>({privateProductLinks:async()=>[
  {id:"product",name:"Camiseta",url:"https://shop.example/loja/x/produto/product?lead_id=lead"},
]}));
vi.mock("@/lib/voice/tts",()=>({generateConnectyVoiceAudio:vi.fn(async()=>({audioUrl:"https://media.example.com/test.mp3",mediaId:"media",objectKey:"file"}))}));
import {generateConnectyVoiceAudio} from "../src/lib/voice/tts";
import * as conversation from "../src/lib/meta/private-conversation";
import * as policy from "../src/lib/meta/social-dispatch-policy";
import * as agentPolicy from "../src/lib/meta/social-agent-policy";
import * as audit from "../src/lib/meta/social-dispatch-audit";

type Dispatcher = typeof import("../src/lib/meta/social-dispatcher");
type Row = Record<string, unknown>;

function simulate(channel: string, interrupt?: "inbound" | "human" | "indicator" | "second" | "audio" | "buttons" | "mirror" | "voice-error") {
  const requests: string[] = [];
  const bodies: Record<string,unknown>[]=[];
  const advanced=["audio","buttons","mirror","voice-error"].includes(interrupt??"");
  const behavior = {...defaultWhatsappBehaviorConfig,audioVoiceId:"configured",splitMessages:true,
    responseMode:interrupt==="audio" || interrupt==="voice-error"?"audio":interrupt==="mirror"?"mirror":"text",markAsRead:advanced,
    quoteReplyMode:advanced?"always":"off",interactiveMessages:advanced,spontaneousAudio:false,
    mirrorTextFallbackProbability:0,emojiReactions:true,reactionProbability:100,qualityMetrics:true};
  const delays: number[] = [];
  const saved: Row[] = [];
  const run = {
    id: "run", organization_id: "org", agent_id: "agent", run_status: "completed",
    metadata: {
      ...(interrupt==="buttons"?{social_reaction:"😊",social_choices:["Preços","Ver outros"],social_store_url:"https://shop.example/"}:{}),
      channel, messageId: "original", conversationId: "chat", externalUserId: "123",
      social_approved_reply_text: "Oi! Tudo bem?\n\nComo posso ajudar?",
      ready_for_meta_dispatch: true, meta_dispatch_status: "pending_adapter",
      social_split_messages: true, social_approval_source: "agent_channel_configuration",
    } as Row,
  };
  const client = {
    from(table: string) {
      return {
        select() { return this; }, eq() { return this; }, order() { return this; }, limit(n:number) { return n===16?{data:[{id:"original",direction:"inbound",provider_message_id:channel+":external-msg",
          text_content:"Oi!",message_type:interrupt==="mirror"?"audio":"text"}]}:this; },
        update(patch: Row) {
          if (table === "agent_runs") Object.assign(run,patch);
          return this;
        },
        insert(row: Row) { saved.push(row); return this; },
        single() { return {data:{id:"out" + saved.length, occurred_at:new Date().toISOString()}}; },
        in() { return {data:table==="platform_product_compliance_rules" ? (run.metadata.testRules??[]) : [{env_name:"FACEBOOK_PAGE_ACCESS_TOKEN",encrypted_value:"mock"}]}; },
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
    "./private-delivery":delivery,
    "./social-product-compliance":compliance,
    "./comment-automations": {storedCommentAutomation: () => null},
    "./social-auto-send-guard": {assertMetaAutomaticSendAllowed: () => {
      if (interrupt === "human" && saved.length) throw Error("paused");
      return {behavior};
    }},
    "@/lib/billing/trial": {getOrganizationBillingAccess: () => ({})},
    "@/lib/billing/publishing-service-access": {assertPublishingContract: () => undefined},
    "@/lib/billing/plan-entitlements": {resolveMetaSocialChannelsEntitlement: () => ({allowed:true})},
    "@/lib/client-os/guided-oauth": {loadMetaGuidedOAuthConfig: () => ({graphVersion:"v25.0",appSecret:"mock"})},
    "@/lib/security/credentials-crypto": {decryptCredentialValue: () => "mock"},
  }, [], {
    Error, Headers, URLSearchParams,
    setTimeout: (fn: () => void, delay: number) => { delays.push(delay); fn(); },
    fetch: async (url:string, {body}: {body:string}) => {
      const payload = JSON.parse(body);
      expect(new URL(url).pathname).toBe("/v25.0/455/messages");
      expect(payload.recipient.id).toBe("123");
      bodies.push(payload);
      requests.push(payload.sender_action || payload.message.attachment?.type || payload.message.text);
      if(payload.message?.attachment?.type==="template" && run.metadata.rejectTemplate)
        return Response.json({error:{code:100}},{status:400});
      if (payload.sender_action && interrupt === "indicator") throw Error("unsupported");
      if (!payload.sender_action && interrupt === "second" && saved.length) return Response.json({}, {status:400});
      return Response.json({message_id:"mid"+(saved.length+1)});
    },
  });
  return {requests,bodies, delays, saved, run, send: () => dispatch.processApprovedMetaSocialDispatch({runId:run.id, client})};
}

describe("Private Meta messages sent by the agent", () => {
  for (const channel of ["facebook_messenger","instagram_direct"]) {
    it("stops a queued offer before any Meta request when a rule was activated on "+channel,async()=>{
      const test=simulate(channel,"audio");
      test.run.metadata.testRules=[{id:"r",is_enabled:true,action:"block_all",keywords:["amostra"]}];
      test.run.metadata.social_approved_reply_text="A amostra custa R$ 60.";
      expect(await test.send()).toMatchObject({status:"failed",reason:"Resposta bloqueada pelas regras de produtos."});
      expect(test.requests).toEqual([]);
      expect(test.saved).toEqual([]);
    });
    it("records only delivered product links and falls back to the URL on a format rejection on "+channel,async()=>{
      for(const rejectTemplate of [false,true]){
        const test=simulate(channel,"buttons");
        Object.assign(test.run.metadata,{rejectTemplate,social_store_url:null,social_product_ids:["product"],leadId:"lead",
          social_approved_reply_text:"A camiseta custa R$ 60.\n\nQual tamanho você usa?"});
        expect(await test.send()).toMatchObject({status:"sent"});
        const messages=test.bodies.map(p=>p.message).filter(Boolean);
        const url="https://shop.example/loja/x/produto/product?lead_id=lead";
        expect(messages[0]).toMatchObject({attachment:{payload:{buttons:[{type:"web_url",title:"Ver produto",url}]}}});
        if(rejectTemplate)expect(messages[1]).toEqual({text:"A camiseta custa R$ 60.\nVer produto: "+url});
        expect(messages.at(-1)).toEqual({text:"Qual tamanho você usa?"});
        expect(test.saved[0].payload).toMatchObject({product_link_ids:["product"]});
        expect(test.saved[1].payload).not.toHaveProperty("product_link_ids");
      }
    });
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
  for(const kind of ["audio","mirror"] as const){
    it("uses configured voice, records media and honors the lead format "+kind,async()=>{
      const test=simulate("instagram_direct",kind);
      expect(await test.send()).toMatchObject({status:"sent"});
      expect(test.requests).toEqual(["mark_seen","audio"]);
      expect(test.bodies.at(-1)).toMatchObject({reply_to:{mid:"external-msg"},message:{attachment:{type:"audio",payload:{url:"https://media.example.com/test.mp3"}}}});
      expect(test.saved[0]).toMatchObject({message_type:"audio",payload:{generated_audio_media_id:"media"}});
      expect(generateConnectyVoiceAudio).toHaveBeenCalledWith(expect.objectContaining({organizationId:"org",voiceId:"configured",source:"meta_social_agent"}));
    });
  }
  for (const channel of ["facebook_messenger","instagram_direct"]) {
    it("sends open questions as ordinary text even with previously generated choices on "+channel,async()=>{
      const test=simulate(channel,"buttons");
      test.run.metadata.social_approved_reply_text="Qual produto você quer consultar? 😊";
      expect(await test.send()).toMatchObject({status:"sent"});
      expect(test.requests).not.toContain("template");
      expect(test.bodies.at(-2)).toMatchObject({message:{text:"Qual produto você quer consultar? 😊"}});
      expect(JSON.stringify(test.bodies)).not.toContain("postback");
    });
    it("keeps a single catalog action on the last bubble and reacts separately on "+channel,async()=>{
      const test=simulate(channel,"buttons");
      test.run.metadata.social_approved_reply_text="Claro!\n\nAqui está o catálogo.";
      expect(await test.send()).toMatchObject({status:"sent"});
      expect(test.requests).toEqual(["mark_seen","react","typing_on","Claro!","typing_off","typing_on","template","typing_off"]);
      expect(test.bodies[1]).toMatchObject({payload:{message_id:"external-msg",reaction:"😊"}});
      expect(test.bodies.at(-2)).toMatchObject({message:{attachment:{payload:{buttons:[
        {type:"web_url",title:"Ver catálogo",url:"https://shop.example/"},
      ]}}}});
      expect(JSON.stringify(test.bodies)).not.toContain("postback");
    });
  }
  it("sends text once on speech failure",async()=>{
    vi.mocked(generateConnectyVoiceAudio).mockRejectedValueOnce(Error("unavailable"));
    const test=simulate("instagram_direct","voice-error");
    expect(await test.send()).toMatchObject({status:"sent"});
    expect(test.saved).toHaveLength(1);
    expect(test.saved[0]).toMatchObject({payload:{delivery_fallback:"text"}});
  });
  it("does not lose messages if typing is unavailable", async () => {
    const test = simulate("facebook_messenger","indicator");
    expect(await test.send()).toMatchObject({status:"sent"});
    expect(test.saved).toHaveLength(2);
  });
});
