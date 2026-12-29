import { describe, it, expect, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as privateTurn from "../src/lib/meta/private-turn";
import * as compliance from "../src/lib/meta/social-product-compliance";
import * as privateConversation from "../src/lib/meta/private-conversation";
import { normalizeMetaSocialApprovalText } from "../src/lib/meta/social-approval-policy";
const productId="11111111-1111-4111-8111-111111111111";
function fixture(
  options: { foreign?: boolean; billingFails?: boolean; paused?: boolean; greeting?: boolean; product?: boolean; block?:boolean; incoming?:string } = {},
) {
  const scoped: Array<[string, string, unknown]> = [],
    saved: unknown[] = [];
  const meter = vi.fn(async () => {
    if (options.billingFails) throw new Error("billing");
  });
  const fetch = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: "STOP",
              content: {
                parts: [{ text: JSON.stringify(options.product ? {reply:"A camiseta custa R$ 60.",productIds:[productId]} :
                  {choices:["A","B"],reply:options.greeting ? "Oi, Maria! Tudo bem sim.\n\nComo posso ajudar?" : "Posso ajudar com os produtos da sua loja."}) }],
              },
            },
          ],
          usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 12 },
        }),
        { status: 200 },
      ),
  );
  const client = {
    from: (table: string) => {
      let update: unknown;
      const data =
        table === "agent_registry"
          ? options.foreign
            ? null
            : {
                id: "agent",
                prompt: "Você é a Ana, atendente da empresa A.",
                persona_name: "Ana",
                model_id: "gemini-3.6-flash",
                status: "active",
                metadata: {},
              }
          : table === "conversations"
            ? {
                id: "conversation",
                lead_id: "lead",
                metadata: options.paused
                  ? { human_intervention: { paused_until: "2099-01-01" } }
                  : {},
              }
            : table === "leads"
              ? {
                  display_name: "Maria",
                  last_event_summary: "Buscou o catálogo",
                }
              : table === "organizations" ? {slug:"loja"}
              : table === "intelligence_memory" && options.product ? [{id:productId,title:"Camiseta",metadata:{status:"active",price:"60"}}]
              : table === "conversation_messages"
                ? [
                    {
                      ...(options.product?{id:"in",message_type:"text",occurred_at:"2026-12-16T01:00:00Z"}:{}),
                      direction: "inbound",
                      text_content: options.incoming ?? (options.product ? "Quanto custa a camiseta?" : options.greeting ? "Tudo bem?" : "Quais produtos você tem?"),
                    },
                    {
                      direction: "inbound",
                      text_content: "Oi",
                    },
                  ]
                : null;
      const q = {
        select: () => q,
        eq: (key: string, value: unknown) => {
          scoped.push([table, key, value]);
          return q;
        },
        order: () => q,
        contains: () => q,
        in: () => ({data:options.block?[{id:"blocked",is_enabled:true,action:"block_all",keywords:["camiseta"],blocked_message:"Esse item não está disponível."}]:[]}),
        limit: () => q,
        update: (value: unknown) => {
          update = value;
          saved.push(value);
          return q;
        },
        maybeSingle: async () => ({ data, error: null }),
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ data: update ? null : data, error: null }).then(
            resolve,
          ),
      };
      return q;
    },
  };
  const subject = serverModuleHarness<
    typeof import("../src/lib/meta/social-agent-generation")
  >(
    "src/lib/meta/social-agent-generation.ts",
    {
    "./private-turn":privateTurn,
    "./social-product-compliance":compliance,
    "./private-checkout":{privateCommerce:async()=>null},
    "./private-whatsapp":{whatsappRequest:()=>false},
    "@/lib/sales-catalog/public-storefront-loader":{loadPublicStorefrontOrganization:async()=>({id:"org-a",storefrontAvailable:true})},
    "@/lib/sales-catalog/public-urls":{buildLeadAwareSalesCatalogStoreUrl:()=>"https://shop.example/loja"},
    "./private-behavior":{privateAgentInstructions:()=>""},
    "@/lib/leads/qualification":{buildLeadQualificationInstruction:()=>[],normalizeLeadQualificationConfig:()=>({})},
    "./private-conversation": privateConversation,
    "./social-scope": { isInternalSocialCompany: async () => false },
      "@/lib/whatsapp/agent-prompt-templates": {normalizeAgentPromptBuilderConfig:()=>({templateId:"sales"})},
      "@/lib/whatsapp/activity-profile": {buildActivityProfileInstruction:()=>[]},
      "@/lib/client-os/formation-context": {loadFormationLines:async()=>[]},
      "@/lib/company-profile/server": {loadCompanyFacts:async()=>["FATO DA EMPRESA"]},
      "@/lib/gemini/credentials": {
        loadGeminiCredentials: async () => ({
          apiKey: "test-secret",
          model: "gemini-3.6-flash",
        }),
      },
      "@/lib/billing/gemini-metering": { meterGeminiGenerationUsage: meter },
      "@/lib/billing/trial": { assertBillableAccess: async () => ({}) },
      "@/lib/billing/contract-access": {
        assertContractAccess: async () => ({}),
      },
      "@/lib/whatsapp/agent-behavior": {
        normalizeWhatsappCloneProfile:()=>null,
        normalizeWhatsappBehaviorSettings: () => ({ agentEnabled: true, splitMessages: true, interactiveMessages: !!options.product }),
      },
      "./social-approval-policy": { normalizeMetaSocialApprovalText },
    },
    [],
    { fetch },
  );
  const run = () =>
    subject.generateMetaAgentReply({
      client: client as never,
      org: "org-a",
      agentId: "agent",
      runId: "run-a",
      instruction: "Instagram Direct",
      metadata: { conversationId: "conversation", channel: "instagram_direct",...(options.product?{leadId:"lead",messageId:"in"}:{}) },
    });
  return { run, fetch, meter, scoped, saved };
}
describe("social agent generation", () => {
  it("answers a blocked inquiry with the configured message before calling the model",async()=>{
    const f=fixture({product:true,block:true});
    expect(await f.run()).toMatchObject({text:"Esse item não está disponível.",metadata:{social_product_ids:[],social_photo_product:null,social_store_url:null}});
    expect(f.fetch).not.toHaveBeenCalled();
  });
  it("excludes old blocked products and replaces a model offer before delivery, retaining usage",async()=>{
    const f=fixture({product:true,block:true,incoming:"Quais os valores?"});
    const result=await f.run();
    expect(result).toMatchObject({text:"Esse item não está disponível.",metadata:{social_product_ids:[],social_store_url:null,social_photo_product:null}});
    const [,init]=f.fetch.mock.calls[0] as unknown as [string,RequestInit];
    expect(JSON.parse(String(init.body)).systemInstruction.parts[0].text).not.toContain("Camiseta");
    expect(f.meter).toHaveBeenCalledOnce();
  });
  it("passes the selected product to delivery without a store menu or payment",async()=>{
    const f=fixture({product:true});
    const result=await f.run();
    expect(result.metadata).toMatchObject({social_product_ids:[productId],social_store_url:null});
    expect(result.text).toBe("A camiseta custa R$ 60.");
    expect(result.metadata).not.toHaveProperty("private_order");
  });
  it("uses the company's agent prompt and private history, stores the answer and meters by run", async () => {
    const f = fixture();
    const reply = await f.run();
    expect(reply.text).toContain("produtos");
    const init = f.fetch.mock.calls[0] as unknown as [string, RequestInit];
    const request = JSON.parse(String(init[1].body));
    expect(request.generationConfig.responseSchema.properties).not.toHaveProperty("choices");
    expect(request.systemInstruction.parts[0].text).toContain("Deixe a pessoa responder com as próprias palavras");
    expect(reply.metadata).not.toHaveProperty("social_choices");
    expect(String(init[1].body)).toContain("Ana");
    expect(String(init[1].body)).toContain("Quais produtos");
    for (const table of [
      "agent_registry",
      "conversations",
      "conversation_messages",
      "leads",
      "agent_runs",
    ])
      expect(f.scoped).toContainEqual([table, "organization_id", "org-a"]);
    expect(f.saved.length).toBe(1);
    expect(f.meter).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-a",
        requestId: "meta-social:run-a",
        agentId: "agent",
      }),
    );
  });
  it("routes consecutive greetings into two private bubbles under the configured persona", async () => {
    const f = fixture({greeting:true});
    const reply = await f.run();
    const [, init] = f.fetch.mock.calls[0] as unknown as [string, RequestInit];
    const request = JSON.parse(String(init.body));
    expect(request.systemInstruction.parts[0].text).toContain("O CLIENTE SÓ CUMPRIMENTOU");
    expect(JSON.parse(request.contents[0].parts[0].text).history).toEqual([
      {role:"lead", text:"Oi"}, {role:"lead", text:"Tudo bem?"},
    ]);
    expect(reply.metadata).toMatchObject({
      social_agent_name: "Ana", social_split_messages:true,
      social_reply_bubbles: ["Oi, Maria! Tudo bem sim.", "Como posso ajudar?"],
    });
    expect(f.meter).toHaveBeenCalledTimes(1);
  });
  it("does not call the provider for a foreign or missing agent", async () => {
    const f = fixture({ foreign: true });
    await expect(f.run()).rejects.toThrow("Agente");
    expect(f.fetch).not.toHaveBeenCalled();
  });
  it("honors a human pause before generating", async () => {
    const f = fixture({ paused: true });
    await expect(f.run()).rejects.toThrow("pausa");
    expect(f.fetch).not.toHaveBeenCalled();
  });
  it("does not return an answer as ready if billing fails, while retaining generated evidence", async () => {
    const f = fixture({ billingFails: true });
    await expect(f.run()).rejects.toThrow("billing");
    expect(f.saved.length).toBe(1);
  });
});
