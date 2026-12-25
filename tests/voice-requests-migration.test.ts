import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
const sql = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, "utf8");
it("a migração aplica sobre as anteriores, limita um pedido aberto por conversa e libera até 10 minutos", async () => {
  const db = new PGlite();
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create table organizations(id uuid primary key); create table whatsapp_instances(id uuid primary key);
      create table leads(id uuid primary key); create table conversations(id uuid primary key); create table usage_events(id uuid primary key);
      insert into organizations values('${id(1)}'); insert into whatsapp_instances values('${id(2)}');
      insert into leads values('${id(3)}'); insert into conversations values('${id(4)}');`);
    for (const name of ["0343_voice_line_controls", "0344_voice_sdr", "0345_voice_requests", "0346_voice_live"]) await db.exec(sql(name));
    await db.exec(`insert into voice_line_controls(line_id,organization_id,authorized_phone,expires_at,max_seconds) values('${id(2)}','${id(1)}','554700000000',now(),600)`);
    await expect(db.exec("update voice_line_controls set max_seconds=601")).rejects.toThrow();
    await db.exec(`insert into voice_sdr_events(organization_id,line_id,kind,result,reserved,seconds) values('${id(1)}','${id(2)}','requested','ok',600,601)`);
    const ask = () => db.exec(`insert into voice_call_requests(organization_id,line_id,lead_id,conversation_id,phone) values('${id(1)}','${id(2)}','${id(3)}','${id(4)}','554700000000')`);
    await ask();
    await expect(ask()).rejects.toThrow();
    await db.exec("update voice_call_requests set status='claimed'");
    await ask();
    await db.exec("update voice_line_controls set authorized_phone=null");
    // Ligações anteriores à cobrança entram como já acertadas. As novas esperam a rotina.
    await db.exec(sql("0347_voice_clients"));
    await db.exec(`insert into voice_sdr_events(organization_id,line_id,kind,result,seconds) values('${id(1)}','${id(2)}','incoming','Conversa atendida',60)`);
    const pending = await db.query("select seconds from voice_sdr_events where metered_at is null");
    expect(pending.rows).toEqual([{ seconds: 60 }]);
    await db.exec(sql("0348_voice_recordings"));
    await db.exec(`insert into voice_call_recordings(id,organization_id,line_id,lead_id,provider_conversation_id,status,object_key) values('${id(9)}','${id(1)}','${id(2)}','${id(3)}','conv','ready','voice-calls/x.bin')`);
    await db.exec("delete from voice_call_requests");
    await db.exec(sql("0354_voice_return_calls"));
    await ask();
    await db.exec("update voice_call_requests set status='waiting', is_return=true");
    await expect(ask()).rejects.toThrow();
    await db.exec(`delete from voice_call_requests; delete from leads`);
    const orphan = await db.query("select lead_id,object_key from voice_call_recordings");
    expect(orphan.rows).toEqual([{ lead_id: null, object_key: "voice-calls/x.bin" }]);
    const control = await db.query("select record from voice_line_controls");
    expect(control.rows).toEqual([{ record: false }]);
    const rls = await db.query("select relrowsecurity from pg_class where relname='voice_call_requests'");
    expect(rls.rows).toEqual([{ relrowsecurity: true }]);
  } finally {
    await db.close();
  }
}, 30_000);
