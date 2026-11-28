import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {expect,it} from "vitest";
it("keeps all services opt-in, private and tenant leases independent",async()=>{
 const db=new PGlite();
 try {
 await db.exec("create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);insert into organizations values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');");
 await db.exec(readFileSync("supabase/migrations/0230_google_services.sql","utf8"));
 await db.exec(readFileSync("supabase/migrations/0231_google_merchant_store_binding.sql","utf8"));
 const claim=async(org:string,lease:string)=>(await db.query<{claimed:boolean}>("select claim_google_service($1,'merchant',$2) claimed",[org,lease])).rows[0].claimed;
 const a="00000000-0000-0000-0000-000000000001",b="00000000-0000-0000-0000-000000000002";
 expect(await claim(a,a)).toBe(true);expect(await claim(a,b)).toBe(false);expect(await claim(b,b)).toBe(true);
 expect((await db.query("select automatic,config from google_service_connections where organization_id=$1",[a])).rows[0]).toEqual({automatic:false,config:{}});
 await db.query("update google_service_connections set lease_until=now()-interval '1 second' where organization_id=$1",[a]);
 expect(await claim(a,b)).toBe(true);
 await db.query("update google_service_connections set account_path='accounts/200',config='{\"merchantMode\":\"platform\"}' where organization_id=$1",[a]);
 await expect(db.query("update google_service_connections set account_path='accounts/200',config='{\"merchantMode\":\"platform\"}' where organization_id=$1",[b])).rejects.toThrow();
 for(const role of ["anon","authenticated"]){
 expect((await db.query<{allowed:boolean}>("select has_table_privilege($1,'google_service_connections','SELECT') allowed",[role])).rows[0].allowed).toBe(false);
 expect((await db.query<{allowed:boolean}>("select has_function_privilege($1,'claim_google_service(uuid,text,uuid)','EXECUTE') allowed",[role])).rows[0].allowed).toBe(false);
 }
 }finally{await db.close();}
},45000);
