import {describe,it,expect,vi} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
import {templateReviewNoticeText} from "../src/lib/meta/template-review-policy";
type Row={id:string;organization_id:string;waba_id:string;phone_number_id:string;template_id:string;name:string;language:string;status:string;notice_state:string;next_check_at:string|null;created_at:string;attempts:number;reason?:string|null};
function setup(status="PENDING"){
 const rows:Row[]=[{id:"review",organization_id:"org",waba_id:"99999",phone_number_id:"88888",template_id:"12345",name:"modelo",language:"pt_BR",status,notice_state:"waiting",next_check_at:new Date(0).toISOString(),created_at:new Date().toISOString(),attempts:0}];
 let writeError=false;
 const queued:unknown[]=[];
 const client={from:()=>{let patch:Partial<Row>|null=null,upsert:Partial<Row>|null=null;const filters:[string,unknown][]=[];let due=false;
  const q={select:()=>q,eq:(k:string,v:unknown)=>{filters.push([k,v]);return q;},lte:()=>{due=true;return q;},order:()=>q,limit:()=>q,update:(p:Partial<Row>)=>{patch=p;return q;},upsert:(p:Partial<Row>)=>{upsert=p;return q;},then:(resolve:(x:unknown)=>unknown)=>{const matching=rows.filter(r=>filters.every(([k,v])=>r[k as keyof Row]===v)&&(!due||!!r.next_check_at&&Date.parse(r.next_check_at)<=Date.now()));if(!writeError){if(patch)matching.forEach(r=>Object.assign(r,patch));if(upsert&&!rows.some(r=>r.template_id===upsert!.template_id&&r.organization_id===upsert!.organization_id))rows.push(upsert as Row);}return Promise.resolve({data:matching.map(r=>({...r})),error:writeError?{message:"database"}:null}).then(resolve);}};return q;},
  rpc:vi.fn(async(_name:string,args:{p_review:string})=>{const row=rows.find(r=>r.id===args.p_review)!;if(row.notice_state!=="waiting")return {data:false};queued.push(args);row.notice_state="queued";row.next_check_at=null;return {data:true};})};
 const graph=vi.fn(async()=>({id:"12345",name:"modelo",language:"pt_BR",status:"APPROVED",rejected_reason:"NONE"}));
 const connection=vi.fn(async()=>({organization_id:"org",waba_id:"99999",encrypted_token:"fixture"}));
 const owner=vi.fn(async()=>({phone:"5511999999999" as string|null,enabled:true}));
 const platform=vi.fn(async()=>({id:"institutional"} as object|null));
 const mod=serverModuleHarness<{processTemplateReviews:(c:unknown)=>Promise<unknown>;trackTemplateReview:(...args:unknown[])=>Promise<unknown>;templateReviewWebhook:(...args:unknown[])=>Promise<unknown>}>("src/lib/meta/template-review.ts",{
  "./whatsapp-cloud":{cloudRequest:graph,officialConnection:connection,officialSettings:async()=>({})},
  "@/lib/security/credentials-crypto":{decryptCredentialValue:()=>"fixture"},
  "@/lib/billing/account-notice-preferences":{loadOwnerNoticeDelivery:owner},
  "@/lib/billing/notification-sender":{loadPlatformNotificationSender:platform},
  "@/lib/sales-catalog/mercado-pago":{getAppBaseUrl:()=>"https://fixture.invalid"},
 });
 return {rows,client,graph,owner,platform,connection,queued,run:()=>mod.processTemplateReviews(client),webhook:(w:string,v:unknown)=>mod.templateReviewWebhook(client,w,v),track:()=>mod.trackTemplateReview(client,{organization_id:"org",waba_id:"99999",phone_number_id:"88888"},{id:"12345",status:"PENDING",name:"modelo",language:"pt_BR"}),failWrite:()=>{writeError=true;}};
}
describe("Meta review monitoring",()=>{
 it("queues one institutional notice and stops querying after approval",async()=>{const f=setup();expect(await f.run()).toEqual({checked:1,queued:1});await f.run();expect(f.graph).toHaveBeenCalledTimes(1);expect(f.queued).toHaveLength(1);expect(f.rows[0].next_check_at).toBeNull();expect(f.client.rpc.mock.calls[0][1]).toMatchObject({p_phone:"5511999999999",p_message:expect.stringContaining("A Meta aprovou")});});
 it("queues rejection and preserves the reason",async()=>{const f=setup();f.graph.mockResolvedValue({id:"12345",name:"modelo",language:"pt_BR",status:"REJECTED",rejected_reason:"INVALID_FORMAT"});await f.run();expect(f.rows[0].reason).toBe("INVALID_FORMAT");expect(f.client.rpc.mock.calls[0][1]).toMatchObject({p_message:expect.stringContaining("INVALID_FORMAT")});});
 it("rechecks pending models five minutes later without notifying",async()=>{const f=setup();f.graph.mockResolvedValue({id:"12345",name:"modelo",language:"pt_BR",status:"PENDING",rejected_reason:"NONE"});await f.run();expect(Date.parse(f.rows[0].next_check_at!)-Date.now()).toBeGreaterThan(290000);expect(f.queued).toHaveLength(0);});
 it("respects the owner's opt-out",async()=>{const f=setup();f.owner.mockResolvedValue({phone:"5511999999999",enabled:false});await f.run();expect(f.rows[0].notice_state).toBe("skipped");expect(f.queued).toHaveLength(0);});
 it("waits for a missing owner phone without requerying a known decision",async()=>{const f=setup("APPROVED");f.owner.mockResolvedValue({phone:null,enabled:true});await f.run();expect(f.graph).not.toHaveBeenCalled();expect(f.queued).toHaveLength(0);expect(f.rows[0].attempts).toBe(1);});
 it("does not use another WABA's connection",async()=>{const f=setup();f.connection.mockResolvedValue({organization_id:"org",waba_id:"other",encrypted_token:"fixture"});await f.run();expect(f.graph).not.toHaveBeenCalled();expect(f.queued).toHaveLength(0);});
 it("rejects mismatched template identity",async()=>{const f=setup();f.graph.mockResolvedValue({id:"77777",name:"modelo",language:"pt_BR",status:"APPROVED",rejected_reason:"NONE"});await f.run();expect(f.queued).toHaveLength(0);expect(f.rows[0].status).toBe("PENDING");});
 it("backs off a Graph failure without submitting or sending",async()=>{const f=setup();f.graph.mockRejectedValue(new Error("timeout"));await f.run();expect(f.rows[0].attempts).toBe(1);expect(f.queued).toHaveLength(0);});
 it("webhooks wake only the matching WABA and pending review, never notify directly",async()=>{const f=setup();f.rows[0].next_check_at="2100-01-01T00:00:00Z";await f.webhook("77777",{message_template_id:"12345",event:"APPROVED"});expect(f.rows[0].next_check_at).toContain("2100");await f.webhook("99999",{message_template_id:"12345",event:"APPROVED"});expect(Date.parse(f.rows[0].next_check_at!)).toBeLessThanOrEqual(Date.now());expect(f.rows[0].status).toBe("PENDING");expect(f.queued).toHaveLength(0);});
 it("a tracking database failure preserves provider success with an honest warning",async()=>{const f=setup();f.failWrite();expect(await f.track()).toEqual({monitoring:false,notification:"unavailable"});});
 it("tracks a confirmed receipt without resetting an existing final decision",async()=>{const f=setup("APPROVED");expect(await f.track()).toEqual({monitoring:true,notification:"enabled"});expect(f.rows[0].status).toBe("APPROVED");expect(f.rows).toHaveLength(1);});
 it("reports a missing institutional connection without promising immediate WhatsApp",async()=>{const f=setup();f.platform.mockResolvedValue(null);expect(await f.track()).toEqual({monitoring:true,notification:"sender_unavailable"});});
 it("routes template status webhooks without requiring message metadata",async()=>{const wake=vi.fn(async()=>{});const mod=serverModuleHarness<{ingestOfficialWhatsApp:(p:unknown,c:unknown)=>Promise<unknown>}>("src/lib/meta/whatsapp-webhook.ts",{"./template-review":{templateReviewWebhook:wake}});const client={};await mod.ingestOfficialWhatsApp({entry:[{id:"99999",changes:[{field:"message_template_status_update",value:{message_template_id:"12345",event:"APPROVED"}}]}]},client);expect(wake).toHaveBeenCalledWith(client,"99999",{message_template_id:"12345",event:"APPROVED"});});
 it("does not promise notification when disabled or missing a phone",()=>{expect(templateReviewNoticeText({monitoring:true,notification:"disabled"})).toContain("desativou");expect(templateReviewNoticeText({monitoring:true,notification:"missing_phone"})).toContain("Cadastre");expect(templateReviewNoticeText({monitoring:false})).toContain("Não foi possível");});
});
