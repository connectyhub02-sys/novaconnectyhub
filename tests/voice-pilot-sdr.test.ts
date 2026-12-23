import {it,expect,vi} from "vitest";
import {matchesMissed} from "../scripts/voice-pilot/missed";
import {prospects} from "@/lib/voice-pilot/prospects";
import {commerceDatabase} from "./helpers/commerce-database";
vi.mock("server-only",()=>({}));
it("retorno exige chamada de voz individual perdida e contemporânea da mesma pessoa",()=>{
 const at=new Date();
 const call={id:"call",chatId:"tel",phone:"tel",name:"",direction:"in",video:false,group:false,result:"missed",missed:true,durationSeconds:0,at} as const;
 expect(matchesMissed(call,"tel",+at)).toBe(true);
 for(const changed of [{direction:"out"},{result:"answered_elsewhere"},{phone:"outro"},{video:true},{missed:false},{group:true},{at:null},{at:new Date(+at-65000)}] as const){
  expect(matchesMissed({...call,...changed},"tel",+at)).toBe(false)
 }
});
it("público SDR da sede não inclui outros números, outra empresa, inativos nem opt-out",async()=>{
 const line={organization_id:"org",authorized_phone:"550000000000",expires_at:new Date(Date.now()+60000).toISOString()};
 const lead={organization_id:"org",status:"active",channel:"whatsapp",phone_number:line.authorized_phone,metadata:{lead_qualification:{temperature:"hot"}},last_message_at:new Date().toISOString()};
 const {client,tables}=commerceDatabase({voice_line_controls:[line],leads:[{...lead,metadata:{lead_temperature:"cold"}},{...lead,phone_number:"551111111111"},{...lead,organization_id:"other"},{...lead,metadata:{...lead.metadata,whatsapp_opt_out:true}},{...lead,status:"archived"},{...lead,last_message_at:"2020-01-01"}]});
 const db={from(table:string){const q=client.from(table);return Object.assign(q,{match(obj:Record<string,unknown>){for(const [k,v] of Object.entries(obj))q.eq(k,v);return q}})}} as never;
 expect(await prospects(db,"org")).toEqual([]);
 tables.leads.push(lead,lead);
 expect(await prospects(db,"org")).toEqual([line.authorized_phone]);
});
