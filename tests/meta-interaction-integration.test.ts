import {beforeEach,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const mocks=vi.hoisted(()=>({cloud:vi.fn(),aliases:vi.fn()}));
vi.mock("@/lib/meta/whatsapp-cloud",()=>({cloudRequest:mocks.cloud,officialSettings:async()=>({})}));
vi.mock("@/lib/security/credentials-crypto",()=>({decryptCredentialValue:()=>"test"}));
vi.mock("@/lib/sales-catalog/mercado-pago",()=>({getAppBaseUrl:()=>"https://connectyhub.com.br"}));
vi.mock("@/lib/meta/template-media",()=>({TemplateSubmissionError:class extends Error {constructor(message:string,public uncertain=false){super(message);}},createMediaTemplate:vi.fn()}));
vi.mock("@/lib/meta/whatsapp-recipient",()=>({recipientAliases:mocks.aliases,recipientIdentity:(phone:string,aliases:unknown)=>({phones:[phone,...(aliases as string[])]})}));
import {attachTemplateExtras,createInteractiveTemplate} from "../src/lib/meta/template-extras";
import {receivedInteraction,saveInteraction} from "../src/lib/meta/interaction-responses";
import {initialSurvey,initialList,interactiveList} from "../src/lib/meta/interaction-policy";
import type {OfficialConnection} from "../src/lib/meta/whatsapp-cloud";
import type {OfficialTemplate} from "../src/lib/meta/whatsapp-workspace-policy";
import type {SupabaseClient} from "@supabase/supabase-js";
type Row=Record<string,unknown>;
function database(){
 const tables:Record<string,Row[]>={},fail=new Set<string>();
 const client={from(table:string){tables[table]??=[];let op="select",payload:Row[]=[],ignore=false;const filters:Array<(r:Row)=>boolean>=[];
  function run(single=false){if(fail.has(table))return {data:null,error:{message:"failed"}};let rows=tables[table].filter(r=>filters.every(f=>f(r)));
   if(op==="insert"||op==="upsert"){rows=payload;if(!ignore||!tables[table].some(r=>r.message_id===payload[0]?.message_id))tables[table].push(...payload);}
   if(op==="update")rows.forEach(r=>Object.assign(r,payload[0]));return{data:single?rows[0]??null:rows,error:null};}
  const q={select:()=>q,eq:(key:string,value:unknown)=>{filters.push(r=>r[key]===value);return q;},is:(key:string,value:unknown)=>{filters.push(r=>(r[key]??null)===value);return q;},in:(key:string,values:unknown[])=>{filters.push(r=>values.includes(r[key]));return q;},insert:(v:Row|Row[])=>{op="insert";payload=Array.isArray(v)?v:[v];return q;},upsert:(v:Row,options:{ignoreDuplicates:boolean})=>{op="upsert";payload=[v];ignore=options.ignoreDuplicates;return q;},update:(v:Row)=>{op="update";payload=[v];return q;},maybeSingle:async()=>run(true),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve(run()).then(resolve)};return q;
 }} as unknown as SupabaseClient;
 return {client,tables,fail};
}
const connection={organization_id:"org-a",waba_id:"111111",phone_number_id:"222222",encrypted_token:"test"} as OfficialConnection;
const key="11111111-1111-4111-8111-111111111111";
beforeEach(()=>{vi.clearAllMocks();mocks.aliases.mockResolvedValue([]);mocks.cloud.mockImplementation(async(_c,_t,_p,body)=>body?{id:"333333",status:"PENDING"}:{data:[]});});
it("persists tracked destinations before submitting and reuses the exact result on retry",async()=>{
 const db=database(),body={name:"site_modelo",text:"Confira",requestKey:key,actions:[{type:"URL",text:"Site",url:"https://example.com/imovel"}]};
 await createInteractiveTemplate(db.client,connection,"actor",body);
 const payload=mocks.cloud.mock.calls[1][3],button=payload.components[1].buttons[0];expect(button.url).toBe("https://connectyhub.com.br/w/{{1}}");
 expect(db.tables.whatsapp_outbound_links[0]).toMatchObject({organization_id:"org-a",target_url:"https://example.com/imovel",template_extra_id:db.tables.meta_whatsapp_template_extras[0].id});
 expect(db.tables.meta_whatsapp_template_extras[0].template_id).toBe("333333");
 const t={...payload,id:"333333",status:"APPROVED"} as OfficialTemplate;
 expect((await attachTemplateExtras(db.client,connection,[t]))[0].actionTargets).toEqual({"0":"https://example.com/imovel"});
 await createInteractiveTemplate(db.client,connection,"actor",body);expect(mocks.cloud.mock.calls.filter(c=>c[3])).toHaveLength(1);
 const changed=structuredClone(t);changed.components[0].text="Alterado";expect((await attachTemplateExtras(db.client,connection,[changed]))[0].interactionError).toBeTruthy();
 expect((await attachTemplateExtras(db.client,{...connection,organization_id:"org-b"},[t]))[0].interactionError).toBeTruthy();
});
it("does not submit when tracking persistence fails and does not retry uncertain submissions",async()=>{
 const db=database();db.fail.add("whatsapp_outbound_links");const body={name:"modelo_falha",text:"Olá",requestKey:key,actions:[{type:"URL",text:"Site",url:"https://example.com"}]};
 await expect(createInteractiveTemplate(db.client,connection,"actor",body)).rejects.toThrow("links");expect(mocks.cloud.mock.calls.filter(c=>c[3])).toHaveLength(0);
 const other=database();mocks.cloud.mockImplementation(async(_c,_t,_p,body)=>{if(body)throw Object.assign(new Error("timeout"),{uncertain:true});return{data:[]};});
 await expect(createInteractiveTemplate(other.client,connection,"actor",body)).rejects.toThrow("timeout");
 await expect(createInteractiveTemplate(other.client,connection,"actor",body)).rejects.toThrow("registrada");expect(mocks.cloud.mock.calls.filter(c=>c[3])).toHaveLength(1);
});
it("submits a native Flow and binds the generated provider flow_id",async()=>{
 const db=database();await createInteractiveTemplate(db.client,connection,"actor",{name:"pesquisa_teste",text:"Conte para nós",requestKey:key,format:"survey",survey:initialSurvey});
 const payload=mocks.cloud.mock.calls[1][3],b=payload.components.at(-1).buttons[0];expect(JSON.parse(b.flow_json).screens[0].id).toBe("SURVEY");
 delete b.flow_json;b.flow_id="444444";
 expect((await attachTemplateExtras(db.client,connection,[{...payload,id:"333333",status:"APPROVED"}]))[0].survey).toEqual(initialSurvey);
});
it("attributes replies only to the same organization, sender and proven recipient; deduplicates",async()=>{
 const db=database();db.tables.meta_whatsapp_messages=[{id:"outbound",organization_id:"org-a",phone_number_id:"222222",phone:"5547999991111",direction:"outbound",request_key:key,content:{survey:initialSurvey}}];
 const message={interactive:{type:"nfm_reply",nfm_reply:{response_json:JSON.stringify({flow_token:key,q_0:"option_1",q_1:"Obrigado"})}}};
 const reply=await receivedInteraction(db.client,"org-a","222222","5547999991111",message);expect(reply?.answers[0].answer).toBe("Boa");
 for(const [org,sender,phone] of [["org-b","222222","5547999991111"],["org-a","999999","5547999991111"],["org-a","222222","5547999992222"]])expect(await receivedInteraction(db.client,org,sender,phone,message)).toBeNull();
 await saveInteraction(db.client,"org-a","222222","5547999991111","inbound","2026-12-07T12:00:00Z",reply!);await saveInteraction(db.client,"org-a","222222","5547999991111","inbound","2026-12-07T12:00:00Z",reply!);expect(db.tables.meta_whatsapp_interaction_responses).toHaveLength(1);
});
it("uses the stored list label rather than an untrusted returned title",async()=>{
 const db=database();db.tables.meta_whatsapp_messages=[{id:"out",organization_id:"org-a",phone_number_id:"222222",phone:"5547999991111",direction:"outbound",provider_message_id:"wamid.sent",content:{interactive:interactiveList(initialList,"Escolha")}}];
 const message={context:{id:"wamid.sent"},interactive:{type:"list_reply",list_reply:{id:"option_1",title:"Spoofed"}}};
 expect((await receivedInteraction(db.client,"org-a","222222","5547999991111",message))?.answers[0].answer).toBe("Falar com atendente");
 message.interactive.list_reply.id="inventado";expect(await receivedInteraction(db.client,"org-a","222222","5547999991111",message)).toBeNull();
});
