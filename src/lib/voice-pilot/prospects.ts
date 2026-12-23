import type {SupabaseClient} from "@supabase/supabase-js";
export async function prospects(db:SupabaseClient,org:string){
 const {data:line}=await db.from("voice_line_controls").select("authorized_phone,expires_at").eq("organization_id",org).single()
 if(!line||(line.authorized_phone&&Date.parse(line.expires_at)<=Date.now()))throw Error("Piloto indisponível");
 const {data,error}=await db.from("leads").select("id,metadata,phone_number,last_message_at").match({organization_id:org,channel:"whatsapp",...(line.authorized_phone?{phone_number:line.authorized_phone}:{})}).neq("status","archived").gte("last_message_at",new Date(Date.now()-7*86400000).toISOString()).order("last_message_at",{ascending:false}).limit(line.authorized_phone?20:200);
 if(error)throw Error("CRM indisponível");
 const phones=new Set<string>()
 for(const l of data??[]){
 const m=l.metadata??{}
 if((m.lead_qualification?.temperature??m.lead_temperature)==="hot"&&!m.whatsapp_opt_out&&!m.opt_out?.requested_at&&/^55\d{10,11}$/.test(l.phone_number))phones.add(l.phone_number)
 }
 return [...phones]
}
