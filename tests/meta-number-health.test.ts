import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {metaLimitLabel,numberInsightProjection} from '../src/lib/meta/number-insights-policy';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
it('pauses on asynchronous restriction even before recipient message binding, without replaying failures',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_messages(id uuid,organization_id uuid,phone_number_id text,request_key uuid,direction text,status text,error_code text,error_details jsonb);
 create table meta_whatsapp_campaigns(id uuid,organization_id uuid,phone_number_id text,status text,auto_resume boolean,retry_after timestamptz,pause_code text,pause_reason text,pause_details jsonb,paused_at timestamptz,updated_at timestamptz);
 create table meta_whatsapp_campaign_recipients(campaign_id uuid,organization_id uuid,request_key uuid,status text);`);
 await db.exec(readFileSync('supabase/migrations/0274_meta_async_campaign_pause.sql','utf8'));
 for(let i=1;i<=3;i++){
  await db.query("insert into meta_whatsapp_campaigns(id,organization_id,phone_number_id,status,auto_resume) values($1,$2,'phone','running',true)",[id(i),id(i===3?901:900)]);
  await db.query("insert into meta_whatsapp_campaign_recipients values($1,$2,$3,'processing')",[id(i),id(i===3?901:900),id(i+10)]);
 }
 await db.query("insert into meta_whatsapp_messages values($1,$2,'phone',$3,'outbound','sent',null,null)",[id(100),id(900),id(11)]);
 const recipients=(await db.query('select * from meta_whatsapp_campaign_recipients')).rows;
 await db.query("update meta_whatsapp_messages set status='failed',error_code='131049'");
 expect((await db.query("select * from meta_whatsapp_campaigns where status='paused'")).rows).toHaveLength(0);
 await db.query("update meta_whatsapp_messages set error_code='131048'");
 const paused=(await db.query<{status:string}>('select id,status,auto_resume,pause_code from meta_whatsapp_campaigns order by id')).rows;
 expect(paused[0]).toMatchObject({id:id(1),status:'paused',auto_resume:false,pause_code:'131048'});
 expect(paused.slice(1).every(r=>r.status==='running')).toBe(true);
 expect((await db.query('select * from meta_whatsapp_campaign_recipients')).rows).toEqual(recipients);
 await db.query("update meta_whatsapp_campaigns set status='running' where id=$1",[id(1)]);
 await db.query("update meta_whatsapp_messages set status='failed',error_code='131048'");
 expect((await db.query<{status:string}>('select status from meta_whatsapp_campaigns where id=$1',[id(1)])).rows[0].status).toBe('running');
 }finally{await db.close();}
},20000);
it('coordinates diagnostic reads across requests and keeps cache tenant-private',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);');
 await db.query('insert into organizations values($1),($2)',[id(900),id(901)]);
 await db.exec(readFileSync('supabase/migrations/0275_meta_number_insights.sql','utf8'));
 const claim=async(org:string)=>(await db.query<{r:{state:string;lease:string;payload:unknown}}> ("select claim_meta_number_insights($1,'phone','overview') r",[org])).rows[0].r;
 const first=await claim(id(900));expect(first.state).toBe('refresh');expect((await claim(id(900))).state).toBe('busy');expect((await claim(id(901))).state).toBe('refresh');
 await db.query("update meta_number_insights_cache set payload='{\"quality\":\"GREEN\"}',expires_at=now()+interval '10 minutes',lease_id=null,lease_until=null where organization_id=$1 and lease_id=$2",[id(900),first.lease]);
 expect(await claim(id(900))).toMatchObject({state:'fresh',payload:{quality:'GREEN'}});
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);await expect(claim(id(900))).rejects.toThrow(/permission denied/);await expect(db.query('select * from meta_number_insights_cache')).rejects.toThrow(/permission denied/);await db.exec('reset role');}
 }finally{await db.close();}
},20000);
it('projects only display fields and never treats unavailable metrics or limit as zero',()=>{
 expect(metaLimitLabel(undefined)).toBe('Não informado pela Meta');expect(metaLimitLabel('TIER_250')).toBe('250');expect(metaLimitLabel('TIER_10K')).toBe('10.000');
 const overview=numberInsightProjection('overview',{number:{quality_rating:'GREEN',access_token:'private'},limit:{whatsapp_business_manager_messaging_limit:'TIER_250'},health:{health_status:{can_send_message:'AVAILABLE',private:'secret'}}});
 expect(JSON.stringify(overview)).not.toMatch(/private|secret/);
 expect(numberInsightProjection('statistics',{})).toMatchObject({outbound:null,inbound:null,pricing:null,currency:null});
 const statistics=numberInsightProjection('statistics',{inbound:{analytics:{data_points:[{received:469,access_token:'private'}]}},outbound:{analytics:{data_points:[{sent:20,delivered:18,access_token:'private'}]}},pricing:{currency:'BRL',pricing_analytics:{data:[{data_points:[{cost:4.5,volume:18,pricing_category:'MARKETING'}]}]}}});
 expect(statistics).toMatchObject({inbound:[{received:469}],outbound:[{sent:20,delivered:18}],pricing:[{cost:4.5,volume:18}],currency:'BRL'});expect(JSON.stringify(statistics)).not.toContain('private');
});

it('explains exhausted capacity separately from high quality and SIP calling configuration',()=>{
 const result=numberInsightProjection('overview',{number:{quality_rating:'GREEN'},health:{health_status:{can_send_message:'BLOCKED',entities:[{entity_type:'BUSINESS',id:'private-id',errors:[{error_code:141015},{error_code:138025}]}]}}});
 expect(result).toMatchObject({number:{quality_rating:'GREEN'},health:{can_send_message:'BLOCKED'},issues:[{code:'141015',calling:false},{code:'138025',calling:true}]});
 expect(JSON.stringify(result)).not.toContain('private-id');
});
