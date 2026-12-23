import { it, vi, expect, afterEach } from "vitest";
import { commerceDatabase } from "./helpers/commerce-database";
import {
  requestPermission,
  spokenQuestion,
} from "../scripts/voice-pilot/permission";
it("fala as abreviações do roteiro de WhatsApp por extenso", () => {
  expect(spokenQuestion("Vc ja tem produto/servico proprio?")).toBe(
    "você já tem produto ou serviço próprio?",
  );
});
const send = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/automations/agenda-notifications", () => ({
  dispatchAgendaNotifications: send,
}));
vi.mock("@/lib/billing/contract-access", () => ({
  getContractAccess: async () => ({ allowed: true }),
}));
vi.mock("@/lib/automations/lead-contact-preferences", () => ({
  prepareLeadContact: async () => true,
}));
vi.mock("@/lib/whatsapp/human-intervention", () => ({
  isConversationPausedForHuman: async () => false,
}));
vi.mock("@/lib/whatsapp/activity-setup", () => ({
  applyActivityQualification: (_: unknown, c: unknown) => c,
}));
vi.mock("@/lib/whatsapp/agent-prompt-templates", () => ({
  promptBuilderMetadataKey: "test",
  normalizeAgentPromptBuilderConfig: () => ({}),
}));
afterEach(() => {
  vi.useRealTimers();
  send.mockReset();
});
const id = "11111111-1111-4111-8111-111111111111";
function fixture() {
  vi.useFakeTimers();
  const at = (d: number) => new Date(Date.now() + d).toISOString();
  const org = { organization_id: "o" },
    number = "5547000000000",
    scope = {
      ...org,
      conversation_id: "c",
      whatsapp_instance_id: "w",
      lead_id: "l",
    };
  const { tables, client } = commerceDatabase({
    voice_line_controls: [
      {
        ...org,
        line_id: "w",
        enabled: true,
        outbound: true,
        callbacks: false,
        authorized_phone: number,
        expires_at: at(7200000),
      },
    ],
    customer_agenda_bookings: [
      {
        ...scope,
        id,
        status: "booked",
        agent_id: "a",
        starts_at: at(-1000),
        ends_at: at(3600000),
        resource_id: "r",
        version: 3,
      },
    ],
    leads: [{ ...org, id: "l", phone_number: number, channel: "whatsapp" }],
    conversations: [
      {
        ...scope,
        id: "c",
        channel: "whatsapp",
        provider_chat_id: number + "@s.whatsapp.net",
      },
    ],
    whatsapp_instances: [
      { ...org, id: "w", status: "connected", metadata: { agent_id: "a" } },
    ],
    customer_agenda_resources: [
      {
        ...org,
        id: "r",
        enabled: true,
        kind: "service",
        service_name: "Ligação comercial",
      },
    ],
    customer_agenda_settings: [
      { ...org, enabled: true, whatsapp_enabled: true },
    ],
    agent_registry: [{ ...org, id: "a", metadata: {} }],
    conversation_messages: [],
  });
  const db = {
    from(table: string) {
      const q = client.from(table);
      return Object.assign(q, {
        match(filter: Record<string, unknown>) {
          for (const [k, v] of Object.entries(filter)) q.eq(k, v);
          return q;
        },
      });
    },
  };
  send.mockImplementation(async (_, notice) => {
    Object.assign(tables.customer_agenda_notices[0], {
      status: "sent",
      reason: "voice_reply:y",
    });
    tables.conversation_messages.push(
      {
        ...scope,
        id: "q",
        direction: "outbound",
        payload: { notice_id: notice },
        occurred_at: at(0),
        created_at: at(0),
      },
      {
        ...scope,
        id: "y",
        direction: "inbound",
        provider_message_id: "msg",
        provider_chat_id: number + "@s.whatsapp.net",
        message_type: "Conversation",
        text_content: "pode ligar",
        occurred_at: at(1000),
        created_at: at(1000),
      },
    );
  });
  const run = () => requestPermission(db as never, "o", "w", number, id, undefined, { persona: "Bia", company: "Loja A" });
  return { tables, run,db,number };
}
it("pede uma vez no horário e consome uma única vez", async () => {
  const { tables, run } = fixture();
  tables.customer_agenda_bookings[0].starts_at = new Date(
    Date.now() + 10000,
  ).toISOString();
  const pending = run();
  await vi.advanceTimersByTimeAsync(9000);
  expect(send).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(4000);
  const p = await pending;
  expect(send).toHaveBeenCalledTimes(1);
  await p.claim();
  await expect(p.claim()).rejects.toThrow();
});
it.each([
  "remarcar",
  "recusar",
  "revogar",
  "expirar",
  "outra linha",
  "outra resposta",
  "opt-out",
  "saída desativada",
])("bloqueia antes da discagem após %s", async (change) => {
  const { tables, run } = fixture();
  const pending = run();
  await vi.advanceTimersByTimeAsync(2100);
  const p = await pending;
  const msgs = tables.conversation_messages;
  if (change === "saída desativada")
    tables.voice_line_controls[0].outbound = false;
  if (change === "remarcar") tables.customer_agenda_bookings[0].version = 4;
  if (change === "recusar") msgs[1].text_content = "não";
  if (change === "revogar")
    msgs.push({ ...msgs[1], id: "z", text_content: "espera" });
  if (change === "outra linha") msgs[1].whatsapp_instance_id = "outra";
  if (change === "outra resposta")
    tables.customer_agenda_notices[0].reason = "voice_reply:outro";
  if (change === "expirar") await vi.advanceTimersByTimeAsync(301000);
  if (change === "opt-out")
    tables.leads[0].metadata = { whatsapp_opt_out: true };
  await expect(p.claim()).rejects.toThrow();
});
it("sem autorização de retorno não pergunta nem liga", async () => {
  const { tables, run } = fixture();
  tables.customer_agenda_resources[0].service_name = "Retorno telefônico";
  await expect(run()).rejects.toThrow("Saída ou retorno");
  expect(send).not.toHaveBeenCalled();
});
it("não convida quem reservou mesa ou Meet", async () => {
  const { tables, run } = fixture();
  tables.customer_agenda_resources[0].service_name = "Reserva de mesa";
  await expect(run()).rejects.toThrow();
  tables.customer_agenda_resources[0].service_name = "Ligação comercial";
  tables.customer_agenda_bookings[0].google_meet = true;
  await expect(run()).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});

import { scheduler } from "../scripts/voice-pilot/sdr";
import { defaults, callLimit,policyFor,permits } from "@/lib/voice-pilot/policy";
function liveFixture(){
 const f=fixture();
 const c=Object.assign(f.tables.voice_line_controls[0],{remaining:2,max_seconds:90,changed_at:"a",policy:{...defaults,scheduled:true,sdr:true}});
 f.tables.whatsapp_instances[0].metadata={agent_id:"a",behavior_config:{agentEnabled:true}};
 const s=scheduler(f.db as never,{organization_id:"o",line_id:"w"},f.number,{persona:"Bia",company:"Loja A"},"a",async()=>c as never,()=>true);
 return {...f,c,s,poll:()=>s.poll(c as never)}
}
it("SDR usa a reserva real, o recibo de voz e somente uma tentativa por versão",async()=>{
 const {s,poll,tables}=liveFixture();
 const run=poll();await vi.advanceTimersByTimeAsync(4500);await run;
 expect(send).toHaveBeenCalledTimes(1);
 const ticket=await s.take();
 expect(ticket?.kind).toBe("commercial");
 await ticket!.permission.claim();
 expect(await ticket!.permission.stillConfirmed()).toBe(true);
 expect(await s.take()).toBeUndefined();
 await vi.advanceTimersByTimeAsync(10000);await poll();
 expect(send).toHaveBeenCalledTimes(1);
 expect(tables.voice_sdr_events).toHaveLength(1);
});
it.each(["ambíguo","remarcado","saída desligada","silêncio"])("SDR interrompe após %s",async reason=>{
 const {s,poll,tables,c}=liveFixture();
 const run=poll();await vi.advanceTimersByTimeAsync(1200);
 if(reason==="ambíguo")tables.conversation_messages[1].text_content="quem sabe amanhã";
 if(reason==="silêncio")tables.conversation_messages.pop();
 if(reason==="saída desligada")Object.assign(c,{outbound:false,changed_at:"b"});
 if(reason==="remarcado")tables.customer_agenda_bookings[0].version=5;
 await vi.advanceTimersByTimeAsync(reason==="silêncio"?302000:4200);await run;
 const t=await s.take();
 if(reason==="remarcado")await expect(t!.permission.claim()).rejects.toThrow();
 else expect(t).toBeUndefined();
});
it("mudar outra opção do painel não cancela quem já confirmou",async()=>{
 const {s,poll,c}=liveFixture();
 const run=poll();await vi.advanceTimersByTimeAsync(1200);
 Object.assign(c,{callbacks:true,changed_at:"b"});
 await vi.advanceTimersByTimeAsync(4200);await run;
 expect((await s.take())?.kind).toBe("commercial");
});
it("“me liga” confirmado gera uma única tentativa e vence em um minuto",async()=>{
 const {s,poll,tables,c,number}=liveFixture();
 tables.customer_agenda_bookings.length=0;
 const row={id:"r",organization_id:"o",line_id:"w",phone:number,lead_id:"l",conversation_id:tables.conversations[0].id,status:"confirmed",confirmed_at:new Date(Date.now()-61000).toISOString()};
 Object.assign(tables,{voice_call_requests:[row]});
 await poll();expect(await s.take()).toBeUndefined();
 row.confirmed_at=new Date().toISOString();
 await vi.advanceTimersByTimeAsync(3000);await poll();
 const t=await s.take();
 expect(t?.kind).toBe("requested");
 await t!.permission.claim();
 expect(await t!.permission.stillConfirmed()).toBe(true);
 await expect(t!.permission.claim()).rejects.toThrow();
 await vi.advanceTimersByTimeAsync(3000);await poll();
 expect(await s.take()).toBeUndefined();
 Object.assign(c,{outbound:false});
 expect(send).not.toHaveBeenCalled();
});
it.each(["outra linha","outro telefone","vencido","sem saldo","sem SDR","retorno desligado","sem horário","empresa errada"])("bloqueia a pergunta do SDR com %s",async reason=>{
 const {poll,tables,c}=liveFixture();
 if(reason==="outra linha")tables.conversations[0].whatsapp_instance_id="outra";
 if(reason==="outro telefone")tables.conversations[0].provider_chat_id="outra";
 if(reason==="vencido")tables.customer_agenda_bookings[0].starts_at=new Date(Date.now()-300000).toISOString();
 if(reason==="sem saldo")c.policy.daily=0;
 if(reason==="sem SDR")c.policy.sdr=false;
 if(reason==="retorno desligado")tables.customer_agenda_resources[0].service_name="Retorno telefônico";
 if(reason==="sem horário")c.policy.scheduled=false;
 if(reason==="empresa errada")tables.customer_agenda_bookings[0].organization_id="outra";
 await poll();expect(send).not.toHaveBeenCalled();
});
it("respeita os limites de tempo, orçamento e horário local",()=>{
 const p={...defaults,always:false,commercial:60};
 expect(permits(p,"incoming",new Date("2026-12-23T12:00Z"))).toBe(true);
 expect(permits(p,"incoming",new Date("2026-12-23T21:00Z"))).toBe(false);
 expect(callLimit(p,"commercial",90,0)).toBe(90);
 expect(callLimit(p,"commercial",90,130)).toBe(50);
 expect(callLimit(p,"commercial",90,0,37)).toBe(37);
 expect(callLimit({...p,daily:120},"commercial",3600,0)).toBe(3600);
 expect(permits(policyFor({daily:-1}),"incoming")).toBe(false);
});
