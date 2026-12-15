import { beforeEach, afterEach, it, expect, vi, describe } from "vitest";
import { preparePrivateSend, selectedForActivation } from "../src/lib/agents/private-send-on-save";
import { normalizeAgentChannelConfig } from "../src/lib/agents/multichannel";
import { buildMetaSocialDispatchLiveActivation } from "../src/lib/meta/social-dispatch-policy";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:()=>client}));
vi.mock("@/lib/meta/company-access",()=>({requireMetaCompanyAccess:async()=>({status:"active",role})}));
vi.mock("@/lib/meta/social-scope",()=>({internalSocialCompany:async()=>"platform-org"}));
vi.mock("@/lib/billing/trial",()=>({assertBillableAccess:async()=>{},BillingAccessError:class extends Error{}}));
vi.mock("@/lib/supabase/profile",()=>({getCurrentWorkspace:async()=>({user:{id:"owner"},organization:{id:"org"}})}));
vi.mock("@/lib/supabase/admin-auth",()=>({requirePlatformAdmin:async()=>({userId:"platform-admin"})}));
vi.mock("@/lib/account/signup-completion",()=>({
  assertAccountComplete:async()=>{},formatAccountCompletionError:()=>({error:"failed"}),statusForAccountCompletionError:()=>400,
}));
vi.mock("@/lib/client-os/agents",()=>({createClientAgent:()=>save(),updateClientAgent:()=>save()}));
vi.mock("@/lib/admin/platform-whatsapp-console",()=>({updatePlatformWhatsappConsoleAgentProfile:async()=>({agent:await save()})}));
const save=vi.fn();
vi.mock("@/lib/client-os/guided-oauth",()=>({logIntegrationAction:async(data:unknown)=>audit(data)}));
vi.mock("../src/lib/agents/channel-availability-server",()=>({loadAgentChannelAvailability:async()=>({
  instagram_direct:{available,reason:"Sem permissão"},facebook_messenger:{available,reason:"Sem permissão"},
})}));

const privateIds=["instagram_direct","facebook_messenger"];
const item={enabled:true,autoReply:true,privateReplyConsent:true,requiresHumanApproval:false,allowPrivateReplies:true};
const draft=(ids=privateIds,companyId="org")=>({
  authorizeOnSave:{companyId,channels:ids},
  channels:{instagram_direct:item,facebook_messenger:item,instagram_comments:item},
});
const input={userId:"owner",companyId:"org",channelConfig:draft()};
const audit=vi.fn();
const update=vi.fn();
let role:string, available:boolean, stale:boolean;
let snapshot: ReturnType<typeof normalizeAgentChannelConfig>;
let scopes:string[];
const base={selected_facebook_page_id:"page",selected_instagram_business_id:"ig",
  review_test:{ok:true,readiness:{status:"ready"}},webhook_activation:{ok:true}};
let metadata: Record<string,unknown>;
const filters:unknown[]=[];
const client={from(table:string){
  let writing=false;
  const q={
    select:()=>q,
    eq:(key:string,value:unknown)=>{filters.push([table,key,value]);return q;},
    update:(payload:unknown)=>{writing=true;update(payload);return q;},
    maybeSingle:async()=>({data:table==="agent_registry"?{metadata:{multichannel_config:snapshot}}:
      writing&&stale?null:{id:"integration",updated_at:"version",scopes,metadata}}),
  };
  return q;
}};
beforeEach(()=>{
  vi.stubEnv("META_SOCIAL_DISPATCH_MODE","live");vi.stubEnv("META_SOCIAL_LIVE_ORGANIZATIONS","");
  save.mockReset().mockResolvedValue({id:"agent"});audit.mockReset();update.mockReset();filters.length=0;
  role="owner";available=true;stale=false;
  scopes=["pages_messaging","instagram_manage_messages","instagram_manage_comments"];
  metadata={...base};snapshot=normalizeAgentChannelConfig(input.channelConfig);
});
afterEach(()=>vi.unstubAllEnvs());

describe("automatic private channel authorization on explicit agent save",()=>{
  it("discards the transient request after normalization",async()=>{
    expect(snapshot).not.toHaveProperty("authorizeOnSave");
    expect(await preparePrivateSend({...input,channelConfig:snapshot})).toBeUndefined();
    expect(await preparePrivateSend({...input,channelConfig:undefined})).toBeUndefined();
    expect(filters).toEqual([]);
  });
  it("never grants comments, review, removed or unselected private channels",()=>{
    expect(selectedForActivation(draft(["whatsapp","instagram_comments","facebook_comments"]),"org")).toEqual([]);
    for(const patch of [{autoReply:false},{enabled:false},{requiresHumanApproval:true},{privateReplyConsent:false},{allowPrivateReplies:false}]){
      const value=draft();
      value.channels.instagram_direct={...item,...patch};
      expect(selectedForActivation(value,"org")).toEqual(["facebook_messenger"]);
    }
    expect(()=>selectedForActivation(draft(),"other")).toThrow("empresa mudou");
  });
  it("waits for the successful write before enabling both channels once",async()=>{
    const commit=await preparePrivateSend(input);
    expect(update).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
    expect(await commit!("agent")).toBeUndefined();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].metadata.meta_social_dispatch_activation).toMatchObject({
      readyChannels:2,updatedBy:"owner",channels:{instagram_direct:{status:"ready"},facebook_messenger:{status:"ready"},instagram_comments:{enabled:false}},
    });
    expect(filters).toContainEqual(["agent_registry","organization_id","org"]);
    expect(filters).toContainEqual(["organization_integrations","updated_at","version"]);
    expect(audit).toHaveBeenCalledOnce();
  });
  it("resolves the platform company on the server and preserves public automation history",async()=>{
    const existing=buildMetaSocialDispatchLiveActivation({metadata:base,scopes,channels:{instagram_comments:true},appLiveModeConfirmed:true,updatedBy:"other"});
    metadata.meta_social_dispatch_activation=existing;
    const commit=await preparePrivateSend({...input,companyId:null,channelConfig:draft(["instagram_direct"],"internal")});
    await commit!("internalAgent");
    const saved=update.mock.calls[0][0].metadata;
    expect(saved.selected_facebook_page_id).toBe("page");
    expect(saved.meta_social_dispatch_activation.channels.instagram_comments).toEqual(existing.channels.instagram_comments);
    expect(saved.meta_social_dispatch_activation.channels.facebook_messenger.enabled).toBe(false);
    expect(filters).toContainEqual(["organization_integrations","organization_id","platform-org"]);
    expect(filters).toContainEqual(["agent_registry","scope","platform"]);
  });
  it("does not overwrite prior approval",async()=>{
    metadata.meta_social_dispatch_activation=buildMetaSocialDispatchLiveActivation({metadata:base,scopes,
      channels:{instagram_direct:true,facebook_messenger:true},appLiveModeConfirmed:true});
    expect(await preparePrivateSend(input)).toBeUndefined();
    expect(update).not.toHaveBeenCalled();
  });
  it("keeps account role, plan and app constraints",async()=>{
    role="member";await expect(preparePrivateSend(input)).rejects.toThrow("administrador");
    role="admin";available=false;await expect(preparePrivateSend(input)).rejects.toThrow("Sem permissão");
    available=true;vi.stubEnv("META_SOCIAL_DISPATCH_MODE","dry_run");
    await expect(preparePrivateSend(input)).rejects.toThrow("disponível");
    expect(update).not.toHaveBeenCalled();
  });
  it("blocks absent OAuth grants, webhook validation or checklist",async()=>{
    scopes=[];await expect(preparePrivateSend(input)).rejects.toThrow();
    scopes=["pages_messaging","instagram_manage_messages"];
    metadata.webhook_activation={ok:false};await expect(preparePrivateSend(input)).rejects.toThrow();
    metadata={...base,review_test:{}};await expect(preparePrivateSend(input)).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
  });
  it("checks that the saved agent and connection are still valid",async()=>{
    const commit=await preparePrivateSend(input);
    const saved=snapshot;snapshot=normalizeAgentChannelConfig(null);
    expect(await commit!("agent")).toContain("pendente");
    expect(update).not.toHaveBeenCalled();
    snapshot=saved;stale=true;
    expect(await commit!("agent")).toContain("pendente");
    expect(audit).not.toHaveBeenCalled();
  });
});

describe("single-request agent routes",()=>{
  const request=(body:Record<string,unknown>)=>new Request("https://example.test/",{method:"POST",body:JSON.stringify(body)}) as import("next/server").NextRequest;
  it.each(["POST","PATCH"] as const)("authorizes on customer %s only after persisting the agent",async method=>{
    const routes=await import("../src/app/api/dashboard/agents/route");
    const res=await routes[method](request(input));
    expect(res.status).toBe(method==="POST"?201:200);
    expect(await res.json()).toEqual({agent:{id:"agent"}});
    expect(save).toHaveBeenCalledBefore(update);
    expect(update).toHaveBeenCalledOnce();
  });
  it("does not grant anything on a failed save or blocked connection",async()=>{
    const {PATCH}=await import("../src/app/api/dashboard/agents/route");
    save.mockRejectedValueOnce(Error("name"));
    expect((await PATCH(request(input))).status).toBe(400);
    available=false;
    expect((await PATCH(request(input))).status).toBe(400);
    expect(save).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
  });
  it("preserves the new agent id and shows a warning if authorization becomes stale",async()=>{
    const {POST}=await import("../src/app/api/dashboard/agents/route");
    stale=true;
    const res=await POST(request(input));
    expect(await res.json()).toMatchObject({agent:{id:"agent"},channelWarning:expect.stringContaining("pendente")});
  });
  it("authorizes the admin's internal agent independently of client ids in the request",async()=>{
    const {POST}=await import("../src/app/api/admin/whatsapp/internal/route");
    const res=await POST(request({action:"update_agent_profile",companyId:"untrusted",sectorId:"sector",channelConfig:draft(privateIds,"internal")}));
    expect(res.status).toBe(200);
    expect(save).toHaveBeenCalledBefore(update);
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({organizationId:"platform-org",actorId:"platform-admin"}));
  });
});
