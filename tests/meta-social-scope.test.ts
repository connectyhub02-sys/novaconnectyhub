import {describe,expect,it} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
import {attendanceLabel, socialChat} from "@/lib/client-os/attendance-channels";
import * as multichannel from "@/lib/agents/multichannel";

const scope = serverModuleHarness<typeof import("../src/lib/meta/social-scope")>("src/lib/meta/social-scope.ts",{
  "@/lib/whatsapp/conversation-panel-scope": {platformWhatsappOrganizationSlug:"connectyhub-platform-whatsapp"},
});
describe("internal agent access",()=>{
  it("matches only the active internal organization resolved on the server",async()=>{
    const filters:Record<string,string>={};
    const q={select:()=>q,eq:(field:string,value:string)=>{filters[field]=value;return q;},maybeSingle:async()=>({data:{id:"own"}})};
    const client={from:()=>q} as never;
    expect(await scope.isInternalSocialCompany(client,"client")).toBe(false);
    expect(await scope.isInternalSocialCompany(client,"own")).toBe(true);
    expect(filters).toEqual({slug:"connectyhub-platform-whatsapp",plan_code:"internal",status:"active"});
    expect(scope.internalAgentMetadata).toEqual({connectyhub_internal:true,agent_kind:"whatsapp"});
  });
  it("keeps public channel flags owned by Automations on stale agent saves",async()=>{
    const api=serverModuleHarness<typeof import("../src/lib/agents/channel-availability-server")>("src/lib/agents/channel-availability-server.ts",{"./multichannel":multichannel});
    const saved=await api.validateAgentChannelSelection({} as never,"org",{channels:{instagram_comments:{enabled:true}}},{channels:{facebook_comments:{enabled:true}}});
    expect(saved.channels.instagram_comments.enabled).toBe(false);
    expect(saved.channels.facebook_comments.enabled).toBe(true);
  });
  it("keeps private channels isolated from other providers and public comments",()=>{
    const thread={provider:"meta",whatsapp_instance_id:null,channel:"instagram_direct"};
    expect(socialChat(thread)).toBe(true);
    expect(socialChat({...thread,provider:"other"})).toBe(false);
    expect(socialChat({...thread,channel:"facebook_comments"})).toBe(false);
    expect(socialChat({...thread,whatsapp_instance_id:"private-api"})).toBe(false);
    expect(attendanceLabel("facebook_messenger")).toBe("Messenger");
  });
});
