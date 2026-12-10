import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
let db:PGlite;
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_campaigns(id uuid primary key,organization_id uuid,name text,template_name text,phone_number_id text,status text,scheduled_at timestamptz,created_at timestamptz);
 create table meta_whatsapp_campaign_recipients(id uuid primary key,organization_id uuid,campaign_id uuid,status text,message_id uuid);
 create table meta_whatsapp_messages(id uuid primary key,organization_id uuid,status text);`);
 await db.exec(readFileSync('supabase/migrations/0273_meta_campaign_browse.sql','utf8'));
 for(let i=1;i<=151;i++)await db.query("insert into meta_whatsapp_campaigns values($1,$2,$3,'oferta','phone','completed',now(),now()-$4::interval)",[id(i),id(i===151?999:900),i===150?'Campanha antiga especial':'Campanha '+i,`${i} minutes`]);
 await db.query("insert into meta_whatsapp_messages values($1,$2,'delivered')",[id(800),id(900)]);
 await db.query("insert into meta_whatsapp_campaign_recipients values($1,$2,$3,'sent',$4)",[id(801),id(900),id(1),id(800)]);
 // A recipient from a different tenant cannot pollute aggregate counts.
 await db.query("insert into meta_whatsapp_campaign_recipients values($1,$2,$3,'failed',null)",[id(802),id(999),id(1)]);
},20000);
afterAll(()=>db.close());
async function browse(query='',status='',page=1,org=id(900)){
 return (await db.query<{result:{campaigns:{id:string;counts:Record<string,number>;total:number}[];total:number;page:number}}>('select meta_whatsapp_campaign_page($1,$2,$3,$4,$5) result',[org,query,status,'',page])).rows[0].result;
}
it('paginates beyond the old 50 campaign cap with stable ordering and real delivery counts',async()=>{
 const first=await browse();expect(first.total).toBe(150);expect(first.campaigns).toHaveLength(12);
 expect(first.campaigns[0]).toMatchObject({id:id(1),total:1,counts:{delivered:1}});
 const second=await browse('','',2);expect(second.campaigns[0].id).toBe(id(13));
 const last=await browse('','',10000);expect(last.page).toBe(13);expect(last.campaigns).toHaveLength(6);
});
it('searches the full tenant history, filters and treats percent as a literal',async()=>{
 expect((await browse('ANTIGA ESPECIAL')).campaigns[0].id).toBe(id(150));
 expect((await browse('','running')).total).toBe(0);
 expect((await browse('%')).total).toBe(0);
 expect((await browse('','',1,id(999))).total).toBe(1);
 expect((await browse('antiga','',1,id(999))).total).toBe(0);
});
it('denies direct browser roles access to the privileged tenant selector',async()=>{
 for(const role of ['anon','authenticated']){
  await db.exec(`set role ${role}`);await expect(browse()).rejects.toThrow(/permission denied/);await db.exec('reset role');
 }
});
