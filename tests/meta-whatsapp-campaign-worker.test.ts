import { describe, it, expect, vi } from "vitest";
import { serverModuleHarness } from "./helpers/server-module-harness";
import * as billingPolicy from "../src/lib/meta/message-billing-policy";
import {RecipientSelfSendError} from '../src/lib/meta/provider-error';
function fixture(failure?: Error, existingStatus?: string) {
  const campaign = {
    id: "campaign",
    organization_id: "org",
    phone_number_id: "123456",
    created_by: "actor",
    status: "running",
    auto_retry_attempts:0,
    scheduled_at: new Date(Date.now()-60000).toISOString(),
    template_name: "approved",
    language: "pt_BR",
    parameters: [] as import("../src/lib/meta/campaign-personalization").CampaignParameter[],
    template_snapshot: { components: [] },
    consent_note: "Formulário com autorização",
  };
  const recipients = [1, 2].map((n) => ({
    id: String(n),
    recipient_name: n===1?"Maria Silva":"João Souza",
    organization_id: "org",
    campaign_id: "campaign",
    phone: "551199999999" + n,
    request_key: "stable-" + n,
    status: "processing",
    message_id: null as string | null,
  }));
  const send = vi.fn(async () => {
    if (failure) throw failure;
    return { id: "message", status: "accepted" };
  });
  const billing = vi.fn(async () => {});
  const gate=vi.fn(async()=>({pause:null as Record<string,unknown>|null,reserve:()=>{}}));
  const recovery=vi.fn(async()=>true);
  const client = {
    rpc: vi.fn(async (name:string) => ({
      data: name==="meta_campaign_has_turn"?true:name==="resume_due_meta_campaigns"?0:recipients.map((r) => ({ ...r })),
      error: null,
    })),
    from: (table: string) => {
      const filters: Record<string, unknown> = {};
      let update: Record<string, unknown> | null = null,
        head = false;
      const result = () => {
        if (table === "meta_whatsapp_campaigns") {
          if (update && (!filters.status || filters.status === campaign.status))
            Object.assign(campaign, update);
          return {
            data: filters.id
              ? { ...campaign }
              : campaign.status === "running"
                ? [{ ...campaign }]
                : [],
            error: null,
          };
        }
        if (table === "meta_whatsapp_messages")
          return {
            data: existingStatus
              ? { id: "existing", status: existingStatus }
              : null,
            error: null,
          };
        if (update)
          Object.assign(
            recipients.find((r) => r.id === filters.id)!,
            update,
          );
        return {
          error: null,
          data: null,
          count: head
            ? recipients.filter((r) =>
                ["pending", "processing"].includes(r.status),
              ).length
            : undefined,
        };
      };
      const q = {
        select: (_s?: string, options?: { head?: boolean }) => {
          head = !!options?.head;
          return q;
        },
        eq: (k: string, v: unknown) => {
          filters[k] = v;
          return q;
        },
        in: () => q,
        limit: () => q,
        update: (v: Record<string, unknown>) => {
          update = v;
          return q;
        },
        maybeSingle: async () => result(),
        then: (f: (v: unknown) => unknown) => Promise.resolve(result()).then(f),
      };
      return q;
    },
  };
  const worker = serverModuleHarness<
    typeof import("../src/lib/meta/whatsapp-campaigns")
  >(
    "src/lib/meta/whatsapp-campaigns.ts",
    {
      "./campaign-queue":{syncCampaignQueueAccounts:async()=>{}},
      "./campaign-capacity":{armConfirmedCapacityPauses:async()=>{},campaignCapacityGate:()=>gate,recoveryStillEligible:recovery},
      "@/lib/billing/trial": { assertBillableAccess: billing },
      "./whatsapp-cloud": {
        officialConnection: async () => ({ phone_number_id: "123456" }),
        sendOfficialMessage: send,
      },
      "./message-billing-policy": billingPolicy,
      "./message-billing": { currentRate: () => null, loadMetaMessageWalletSummary: async () => ({}), walletAvailable: () => 0 },
      "./whatsapp-payment": { assertOfficialPaymentReady: async () => {} },
    },
    [],
    { Error },
  );
  return {
    campaign,
    gate,recovery,
    recipients,
    send,
    billing,
    client,
    worker,
    run: () => worker.dispatchOfficialCampaignBatch(client as never),
  };
}
describe("official campaign worker", () => {
  it('waits before transport when shared capacity is exhausted, preserving all pending keys',async()=>{
    const f=fixture();f.gate.mockResolvedValue({pause:{pause_code:'meta_capacity_wait',auto_resume:true,retry_after:new Date(Date.now()+60000).toISOString(),pause_reason:'Limite'},reserve:()=>{}});
    await f.run();expect(f.send).not.toHaveBeenCalled();expect(f.recipients.map(r=>r.status)).toEqual(['pending','pending']);expect(f.recipients.map(r=>r.request_key)).toEqual(['stable-1','stable-2']);expect(f.campaign).toMatchObject({status:'paused',auto_resume:true});
  });
  it('does not replay a recovered message if an original delivery arrived before dispatch',async()=>{
    const f=fixture();Object.assign(f.recipients[0],{recovery_source_id:'original'});f.recovery.mockResolvedValue(false);
    await f.run();expect(f.recipients[0].status).toBe('skipped');expect(f.send).toHaveBeenCalledTimes(1);expect((f.send.mock.calls[0] as unknown[])[3]).toMatchObject({phone:f.recipients[1].phone});
  });
  it('skips the sender without stopping the next recipient or reserving another message',async()=>{
    const f=fixture();f.send.mockRejectedValueOnce(new RecipientSelfSendError());
    await f.run();expect(f.recipients.map(r=>r.status)).toEqual(['skipped','sent']);
    expect(f.recipients[0].message_id).toBeNull();expect(f.recipients[0].request_key).toBe('stable-1');
    expect(f.campaign.status).not.toBe('paused');expect(f.send).toHaveBeenCalledTimes(2);
  });
  it('does not erase an existing reservation if a self-recipient error is reported',async()=>{
    const f=fixture(new RecipientSelfSendError(),'accepted');await f.run();
    expect(f.recipients[0]).toMatchObject({status:'sent',message_id:'existing'});expect(f.send).toHaveBeenCalledTimes(1);
  });
  it("keeps an unsent rate-limited recipient pending and records the pause cause",async()=>{
    const retryAt=new Date(Date.now()+3600000).toISOString();
    const f=fixture(Object.assign(new Error("Limite temporário da Meta"),{code:"80008",retryAt,uncertain:false}));
    await f.run();expect(f.send).toHaveBeenCalledTimes(1);expect(f.recipients.map(r=>r.status)).toEqual(["pending","pending"]);
    expect(f.campaign).toMatchObject({status:"paused",auto_resume:true,auto_retry_attempts:1,pause_code:"80008",pause_reason:"Limite temporário da Meta",retry_after:retryAt});
    expect(f.recipients[0].request_key).toBe("stable-1");
  });
  it("never retries an existing accepted, delivered, read, failed or uncertain reservation on a lookup error",async()=>{
    for(const status of ["accepted","delivered","read","failed","uncertain"]){
      const f=fixture(Object.assign(new Error("Limite temporário"),{code:"80008",uncertain:false}),status);
      await f.run();expect(f.recipients[0].status).not.toBe("pending");expect(f.recipients[0].message_id).toBe("existing");expect(f.send).toHaveBeenCalledTimes(1);
      expect(f.campaign).toMatchObject({auto_resume:false});
    }
  });
  it("checks due resumptions before claiming and resets consecutive attempts after success",async()=>{
    const f=fixture();f.campaign.auto_retry_attempts=3;await f.run();
    expect(f.client.rpc.mock.calls.map(c=>c[0])).toEqual(['resume_due_meta_campaigns','claim_meta_whatsapp_campaign_batch','meta_campaign_has_turn','meta_campaign_has_turn']);
    expect(f.campaign.auto_retry_attempts).toBe(0);
  });
  it("manual pause disarms automatic recovery without changing recipients",async()=>{
    const f=fixture();Object.assign(f.campaign,{status:'paused',auto_resume:true});
    await f.worker.changeOfficialCampaign(f.client as never,'org','campaign','pause',false);
    expect(f.campaign).toMatchObject({status:'paused',auto_resume:false,pause_code:'manual',retry_after:null});
    expect(f.send).not.toHaveBeenCalled();expect(f.recipients.every(r=>r.status==='processing')).toBe(true);
  });
  it("binds each name to its own phone at the actual outbound transport boundary",async()=>{
    const f=fixture();f.campaign.parameters=[{source:"recipient_name",fallback:""},"novidade"];
    await f.run();
    const calls=f.send.mock.calls as unknown as Array<[unknown,unknown,unknown,{phone:string;parameters:string[];requestKey:string}]>;
    expect(calls.map(call=>({phone:call[3].phone,parameters:call[3].parameters}))).toEqual([{phone:"5511999999991",parameters:["Maria Silva","novidade"]},{phone:"5511999999992",parameters:["João Souza","novidade"]}]);
    expect(calls[0][3].requestKey).not.toBe(calls[1][3].requestKey);
  });
  it("does not send an unnamed recipient without an explicit fallback",async()=>{
    const f=fixture();f.campaign.parameters=[{source:"recipient_name",fallback:""}];f.recipients[0].recipient_name="";
    await f.run();expect(f.send).not.toHaveBeenCalled();
    expect(f.campaign.status).toBe("paused");
    expect(f.recipients.map(r=>r.status)).toEqual(["skipped","pending"]);
  });
  it("uses fallback only for missing names, preserving names and phone-only legacy fixed campaigns",async()=>{
    const f=fixture();f.campaign.parameters=[{source:"recipient_name",fallback:"amigo(a)"}];f.recipients[0].recipient_name="";
    await f.run();expect((f.send.mock.calls[0] as unknown[])[3]).toMatchObject({parameters:["amigo(a)"]});expect((f.send.mock.calls[1] as unknown[])[3]).toMatchObject({parameters:["João Souza"]});
    const legacy=fixture();legacy.campaign.parameters=["pessoal"];await legacy.run();expect(legacy.send.mock.calls.every(call=>(call as unknown[])[3]&&JSON.stringify((call as unknown[])[3]).includes('"parameters":["pessoal"]'))).toBe(true);
  });
  it("does not send early even if a future campaign is accidentally returned by the claim RPC", async () => {
    const f=fixture();f.campaign.scheduled_at=new Date(Date.now()+86400000).toISOString();
    expect(await f.run()).toEqual({processed:0});
    expect(f.send).not.toHaveBeenCalled();expect(f.billing).not.toHaveBeenCalled();
    expect(f.recipients.every(r=>r.status==='pending')).toBe(true);
    expect(f.campaign.status).toBe('running');
  });
  it("sends through the official transport using stable per-recipient keys and reviewed templates", async () => {
    const f = fixture();
    expect(await f.run()).toEqual({ processed: 2 });
    expect(f.billing).toHaveBeenCalledTimes(2);
    expect(f.send.mock.calls).toHaveLength(2);
    expect((f.send.mock.calls[0] as unknown[])[3]).toMatchObject({
      requestKey: "stable-1",
      type: "template",
      expectedTemplate: [],
      consent: true,
    });
    expect(f.recipients.every((r) => r.status === "sent")).toBe(true);
    expect(f.campaign.status).toBe("completed");
  });
  it("skips opt-outs without stopping the rest of the audience", async () => {
    const f = fixture(new Error("Contato pediu para não receber mensagens."));
    await f.run();
    expect(f.send).toHaveBeenCalledTimes(2);
    expect(f.recipients.every((r) => r.status === "skipped")).toBe(true);
  });
  it("pauses on an uncertain external response and releases the remaining batch", async () => {
    const f = fixture(new Error("Resposta indeterminada"), "uncertain");
    await f.run();
    expect(f.send).toHaveBeenCalledTimes(1);
    expect(f.recipients.map((r) => r.status)).toEqual(["uncertain", "pending"]);
    expect(f.campaign.status).toBe("paused");
  });
  it("reconciles accepted reservations if a later persistence step failed", async () => {
    const f = fixture(new Error("Falha no recibo"), "accepted");
    await f.run();
    expect(f.recipients[0]).toMatchObject({
      status: "sent",
      message_id: "existing",
    });
    expect(f.send).toHaveBeenCalledTimes(1);
  });
  it("pauses without balance and keeps the recipient waiting instead of skipping it", async () => {
    const f = fixture(new billingPolicy.MetaMessageBillingError("balance_insufficient"));
    await f.run();
    expect(f.send).toHaveBeenCalledTimes(1);
    expect(f.recipients.map((r) => r.status)).toEqual(["pending", "pending"]);
    expect(f.campaign.status).toBe("paused");
  });
});

it('does not send when the account queue ownership changed after claiming the batch',async()=>{
 const f=fixture();const original=f.client.rpc.getMockImplementation()!;
 f.client.rpc.mockImplementation(async(name:string)=>name==='meta_campaign_has_turn'?{data:false,error:null}:original(name));
 await f.run();expect(f.send).not.toHaveBeenCalled();expect(f.recipients.every(r=>r.status==='pending')).toBe(true);
});
