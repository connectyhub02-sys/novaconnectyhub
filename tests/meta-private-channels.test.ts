import { describe, expect, it, vi, beforeEach } from "vitest";
import { POST } from "../src/app/api/dashboard/attendance/channels/route";
import { sharedPrivateContext } from "../src/lib/leads/private-channels";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: () => ({user:{id:"admin"}}) }));
vi.mock("@/lib/meta/company-access", () => ({
  requireMetaCompanyAccess: async () => ({role,status:"active"}),
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => client }));

const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const org=id(1);
type Item=Record<string,unknown>;
let role:string;
let db:Record<string,Item[]>;

beforeEach(()=>{
  role="owner";
  const conversations=["instagram_direct","facebook_messenger","whatsapp"].map((channel,i)=>({
    id:id(i+2),organization_id:org,lead_id:id(i+5),channel,provider:i===2?"uazapi":"meta",
    whatsapp_instance_id:i===2?"device":null,instance:i===2?{organization_id:org,status:"connected",metadata:{client_agent:true}}:null,
  }));
  db={conversations,lead_private_channels:[],
    leads:conversations.map(row=>({id:row.lead_id,organization_id:org,channel:row.channel,display_name:"Ana",status:"active",metadata:{}})),
    conversation_messages:["Prefere azul","CPF 12345678910","Gostou do modelo"].map(text_content=>({
      organization_id:org,conversation_id:id(4),lead_id:id(7),direction:"inbound",text_content,
    })),
  };
});

const client={from(table:string){
  let items=db[table];
  let deleting=false;
  const query={
    select(){return this;},order(){return this;},limit(){return this;},
    eq(k:string,v:unknown){items=items.filter(r=>r[k]===v);return this;},
    in(k:string,vs:unknown[]){items=items.filter(r=>vs.includes(r[k]));return this;},
    insert(rows:Item[]){db[table].push(...rows);return {error:null};},
    delete(){deleting=true;return this;},
    maybeSingle(){return {data:items[0]??null};},
    then(resolve:(result:{data:Item[]})=>void){
      if(deleting) db[table]=db[table].filter(r=>!items.includes(r));
      resolve({data:items});
    },
  };
  return query;
}};

function request(action:string,otherId=id(4),confirmed=true) {
  return POST(new Request("https://example.test/api/dashboard/attendance/channels",{method:"POST",
    body:JSON.stringify({companyId:org,conversationId:id(2),leadId:id(5),action,confirmed,otherId})}));
}
const context=()=>sharedPrivateContext(client as never,org,id(5),id(2));

describe("private contact links",()=>{
  it("requires an admin and explicit confirmation before sharing",async()=>{
    expect((await request("link",id(4),false)).status).toBe(403);
    role="member";
    expect((await request("link")).status).toBe(403);
    expect(db.lead_private_channels).toHaveLength(0);
  });
  it("rejects another company's conversation and a different channel on the same lead",async()=>{
    db.conversations[2].organization_id=id(10);
    db.conversations[1].lead_id=id(5);
    expect((await request("link")).status).toBe(409);
    expect((await request("link",id(3))).status).toBe(409);
    expect(db.lead_private_channels).toHaveLength(0);
  });
  it("shares only the confirmed history and drops it after unlinking, preserving source records",async()=>{
    const before=structuredClone(db);
    expect(await context()).toEqual([]);
    expect((await request("link")).status).toBe(200);
    expect(await context()).toEqual([{channel:"whatsapp",summary:"",recent:["Gostou do modelo","Prefere azul"]}]);
    expect((await request("link",id(3))).status).toBe(200);
    expect((await (await request("list")).json()).channels).toHaveLength(2);
    expect((await request("unlink")).status).toBe(200);
    expect(await context()).toEqual([{channel:"facebook_messenger",summary:"",recent:[]}]);
    expect((await request("unlink",id(3))).status).toBe(200);
    expect(await context()).toEqual([]);
    expect(db).toEqual(before);
  });
  it("invalidates changed ownership and respects opt-out",async()=>{
    expect((await request("link")).status).toBe(200);
    db.leads[2].metadata={social_opt_out:true};
    expect(await context()).toEqual([]);
    db.leads[2].metadata={};
    db.conversations[2].lead_id=id(9);
    expect(await context()).toEqual([]);
  });
});
