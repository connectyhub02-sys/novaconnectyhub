import { afterEach,describe,expect,it,vi } from "vitest";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";
import { defaultWhatsappBehaviorConfig as config } from "../src/lib/whatsapp/agent-behavior";
import { privateReplyPlan,isWithinSchedule } from "../src/lib/meta/private-behavior";
import { parsePrivateTurn,privateButtons,inboundMedia,audioAttachment } from "../src/lib/meta/private-turn";
import { privateThread,memorySummary,sharedPrivateContext } from "../src/lib/leads/private-channels";
vi.mock("server-only",()=>({}));
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});

const message=(type:string,text:string)=>({id:"m",direction:"inbound" as const,message_type:type,text_content:text,
  payload:{},occurred_at:"2026-12-15T15:00:00Z",provider_message_id:"mid",provider_chat_id:"chat"});

describe("Meta behavior mirrors device decisions without sending through the device",()=>{
  const run=runtimeHarness();
  for(const mode of ["text","audio","mirror"] as const) {
    for(const [type,text] of [["text","Oi"],["audio","Oi"],["text","Não manda áudio"],["text","Me manda um áudio"],["audio","Responda por escrito"]]){
      it(mode+" / "+type+" / "+text,()=>{
        const current=message(type,text);
        const context={behavior:{...config,responseMode:mode,spontaneousAudio:false,audioVoiceId:"voice",mirrorTextFallbackProbability:0},
          run:{id:"r"},messages:[current],conversationId:"chat",messageType:type,providerMessageId:"mid"};
        const expected=run<boolean>("shouldSendAudioResponse",context,current);
        const parts=privateReplyPlan(context,"Oi! Tudo bem?\n\nComo posso ajudar?",false);
        expect(parts[0].audio).toBe(expected);
        expect(parts).toHaveLength(expected?1:2);
        expect(parts[0].delay).toBeGreaterThan(0);
      });
    }
  }
  it("keeps emoji, link and markdown out of speech",()=>{
    const [part]=privateReplyPlan({behavior:{...config,responseMode:"audio"},run:{id:"r"},messages:[message("text","valor?")],
      conversationId:"chat",messageType:"text",providerMessageId:"m"},"**R$ 10,50** 😊 https://example.org",false);
    expect(part.spoken).toContain("dez reais e cinquenta centavos");
    expect(part.spoken).not.toMatch(/https|😊|\*\*/);
  });
  it("supports overnight opening times just like the device",()=>{
    vi.useFakeTimers();vi.setSystemTime("2026-12-15T04:00:00Z");
    const midnightRun=runtimeHarness({},{Date});
    for(const aiScheduleStart of ["22:00","08:00"]){
      const b={...config,aiScheduleEnabled:true,aiScheduleStart,aiScheduleEnd:aiScheduleStart==="22:00"?"06:00":"17:00",aiScheduleTimezone:"America/Sao_Paulo"};
      expect(isWithinSchedule(b)).toBe(aiScheduleStart==="22:00");
      expect(isWithinSchedule(b)).toBe(midnightRun("isWithinSchedule",b));
    }
  });
  it("ignores suggested answers even on older runs and only accepts the server's catalog",()=>{
    const choices=["Nunca utilizei","Já utilizei antes","Uso atualmente"];
    const text=JSON.stringify({reply:"Aqui está.",showStore:true,choices,storeUrl:"https://untrusted.example"});
    const turn=parsePrivateTurn(text,true,"https://store.example");
    expect(turn).not.toHaveProperty("choices");
    expect(privateButtons({social_choices:choices})).toEqual([]);
    expect(privateButtons({social_choices:choices,social_store_url:turn.storeUrl})).toEqual([
      {type:"web_url",title:"Ver catálogo",url:"https://store.example"},
    ]);
    expect(parsePrivateTurn(text,false,"https://store.example").storeUrl).toBeNull();
    expect(parsePrivateTurn(text,true,null).storeUrl).toBeNull();
    expect(()=>parsePrivateTurn('{"reply":"https://example.com"}',true,null)).toThrow();
  });
  it("does not download arbitrary media or a disabled media type",async()=>{
    const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
    const payload=(url:string,type="audio")=>({message:{attachments:[{type,payload:{url}}]}});
    for(const url of ["https://cdn.fbcdn.net.attacker.com/1","https://attacker.net/","http://local.fbsbx.com/x","https://127.0.0.1/audio"])
      expect(audioAttachment(payload(url))).toBeNull();
    expect(await inboundMedia([{...message("attachment",""),payload:payload("https://cdn.fbsbx.com/test","image")}],{...config,mediaAnalysis:false})).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("handles a voice note with visual media turned off",async()=>{
    const fetch=vi.fn(async()=>new Response("OggS00000000000"));vi.stubGlobal("fetch",fetch);
    const row={...message("audio",""),payload:{message:{attachments:[{type:"audio",payload:{url:"https://cdn.fbsbx.com/test"}}]}}};
    expect(await inboundMedia([row],{...config,audioTranscription:true,mediaAnalysis:false})).toMatchObject([{media:{inlineData:{mimeType:"audio/ogg"}}}]);
  });
});

describe("Private customer files",()=>{
  it("excludes groups, comments, other tenants and API clients",()=>{
    const row={id:"id",lead_id:"l",organization_id:"org",channel:"whatsapp",provider:"uazapi",metadata:null,
      provider_chat_id:"x@s.whatsapp.net",whatsapp_instance_id:"w",
      instance:{status:"connected",connectyhub_api_visibility:null,connectyhub_api_client_id:null,metadata:{client_agent:true}}};
    expect(privateThread(row,"org")).toBe(true);
    expect(privateThread(row,"another")).toBe(false);
    expect(privateThread({...row,provider_chat_id:"x@g.us"},"org")).toBe(false);
    expect(privateThread({...row,instance:{...row.instance,connectyhub_api_client_id:"api"}},"org")).toBe(false);
    expect(privateThread({...row,provider:"meta",channel:"instagram_comments",whatsapp_instance_id:null},"org")).toBe(false);
  });
  it("never treats a same-name contact as a confirmed link",async()=>{
    const seen:string[]=[];
    const client={from(table:string){seen.push(table);return {select(){return this;},eq(){return this;},maybeSingle(){return {data:null};}};}};
    expect(await sharedPrivateContext(client as never,"org","lead","chat")).toEqual([]);
    expect(seen).toEqual(["lead_private_channels"]);
  });
  it("withholds sensitive summaries",()=>{
    expect(memorySummary({lead_memory:{summary:"Telefone 999999999"}})).toBe("");
    expect(memorySummary({lead_memory:{summary:"Quer saber sobre a entrega"}})).toContain("entrega");
  });
});
