import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { aiDatabaseFixture } from './helpers/ai-database';

async function fixture() {
  const f = await aiDatabaseFixture();
  await f.db.exec(`
    alter table ai_requests add column execution_kind text not null default 'generation';
    create table ai_resources(request_id uuid);
    create table intelligence_events(scope text,organization_id uuid,source_type text,source_id uuid,event_type text,title text,summary text,visibility text,tags text[],payload jsonb);
  `);
  await f.db.exec(readFileSync('supabase/migrations/0238_ai_stale_reservation_recovery.sql', 'utf8'));
  async function pending(name: string, amount = 10) {
    const r = await f.claim(name);
    await f.reserve(r.id, amount);
    await f.db.query('select start_ai_request($1)', [r.id]);
    await f.db.query("select finish_ai_request($1,'uncertain','{}',null,'result_pending')", [r.id]);
    await f.db.query("update ai_requests set updated_at=now()-interval '25 hours' where id=$1", [r.id]);
    return r.id;
  }
  async function release(id: unknown) {
    return (await f.db.query<{r: {released: boolean; credits?: number; reason?: string}}>('select release_stale_ai_reservation($1) r',[id])).rows[0].r;
  }
  return {...f, pending, release};
}

describe('Stale synchronous AI reservations', () => {
  it('releases once without a debit/refund, keeps unknown cost explicit and rejects late settlement/replay', async () => {
    const f=await fixture(); try {
      const id=await f.pending('stale',80);
      expect(await f.release(id)).toMatchObject({released:true,credits:80});
      expect(await f.release(id)).toMatchObject({released:false});
      await f.finish(id,'completed',40);
      expect((await f.claim('stale')).claimed).toBe(false);
      const w=(await f.db.query('select balance_credits,reserved_credits,lifetime_used_credits from credit_wallets')).rows[0];
      expect(w).toMatchObject({balance_credits:'100',reserved_credits:'0',lifetime_used_credits:'0'});
      expect((await f.db.query('select * from credit_transactions')).rows).toHaveLength(0);
      const events=(await f.db.query<{status:string;metadata:{metering:Record<string,unknown>}}>('select status,metadata from usage_events')).rows;
      expect(events).toHaveLength(1);expect(events[0].status).toBe('failed');
      expect(events[0].metadata.metering).toMatchObject({provider_usage_unknown:true,customer_charged:0,original_error:'result_pending'});
      expect((await f.db.query('select * from intelligence_events')).rows).toHaveLength(1);
    } finally {await f.db.close();}
  },20000);

  it('preserves fresh calls, known results, charged calls and asynchronous resources',async()=>{
    const f=await fixture();try{
      const recent=await f.pending('recent'),snapshot=await f.pending('snapshot'),resource=await f.pending('resource'),asyncCall=await f.pending('async'),charged=await f.pending('charged');
      await f.db.query('update ai_requests set updated_at=now() where id=$1',[recent]);
      await f.db.query("update ai_requests set result_snapshot='{\"p_usage\":{\"charge\":5}}' where id=$1",[snapshot]);
      await f.db.query('insert into ai_resources values($1)',[resource]);
      await f.db.query("update ai_requests set execution_kind='batch' where id=$1",[asyncCall]);
      await f.db.query('update ai_requests set charged_credits=1 where id=$1',[charged]);
      for(const id of [recent,snapshot,resource,asyncCall,charged])expect((await f.release(id)).released).toBe(false);
      expect((await f.db.query<{reserved_credits:string}>('select reserved_credits from credit_wallets')).rows[0].reserved_credits).toBe('50');
    }finally{await f.db.close();}
  },20000);

  it('preserves detached usage and debit evidence instead of charging twice or releasing blindly',async()=>{
    const f=await fixture();try{
      const usage=await f.pending('usage'),debit=await f.pending('debit');
      await f.db.query("insert into usage_events(organization_id,request_id,metadata) values($1,$2,'{}')",[f.org,usage]);
      await f.db.query("insert into credit_transactions(organization_id,transaction_type,amount_credits,metadata) values($1,'debit',-5,jsonb_build_object('request_id',$2::text))",[f.org,debit]);
      for(const id of [usage,debit])expect(await f.release(id)).toMatchObject({released:false,reason:'evidence_requires_review'});
      expect((await f.db.query<{reserved_credits:string}>('select reserved_credits from credit_wallets')).rows[0].reserved_credits).toBe('20');
      expect((await f.db.query('select * from credit_transactions')).rows).toHaveLength(1);
    }finally{await f.db.close();}
  },20000);

  it('protects other wallet reservations, checks invariant and denies client-side execution',async()=>{
    const f=await fixture();try{
      const other=randomUUID();await f.db.query('insert into organizations(id) values($1)',[other]);await f.db.query('select ensure_credit_wallet($1)',[other]);
      await f.db.query('update credit_wallets set reserved_credits=12 where organization_id=$1',[other]);
      const id=await f.pending('stale',80);const active=await f.claim('active');await f.reserve(active.id,20);
      await f.db.query('update credit_wallets set reserved_credits=40 where organization_id=$1',[f.org]);
      await expect(f.release(id)).rejects.toThrow('ai_reservation_mismatch');
      await f.db.query('update credit_wallets set reserved_credits=100 where organization_id=$1',[f.org]);
      await f.release(id);
      expect(Number((await f.db.query<{reserved_credits:string}>('select reserved_credits from credit_wallets where organization_id=$1',[f.org])).rows[0].reserved_credits)).toBe(20);
      expect((await f.db.query<{reserved_credits:string}>('select reserved_credits from credit_wallets where organization_id=$1',[other])).rows[0].reserved_credits).toBe('12');
      await f.db.exec('set role authenticated');await expect(f.release(active.id)).rejects.toThrow('permission denied');
    }finally{await f.db.close();}
  },20000);
});
