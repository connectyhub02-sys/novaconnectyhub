// Motor de uma linha. Cada número roda em um processo próprio, aberto por lines.ts.
import { addLine, type LiveCall } from "@/lib/voice-pilot/live";
import {getContractAccess} from "@/lib/billing/contract-access";
import {resolveConversationSender} from "@/lib/whatsapp/conversation-sender";
import {offerMissed} from "./missed";
import {scheduler} from "./sdr";
import {policyFor} from "@/lib/voice-pilot/policy";
import { chromium, type Browser } from "playwright-core";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { writeFileSync, readFileSync, existsSync, unlinkSync } from "node:fs";
import { createServiceClient } from "@/lib/supabase/service";
import { loadElevenLabsCredentials } from "@/lib/elevenlabs/credentials";
import { callOrkesio, loadOrkesioInbox } from "@/lib/orkesio/client";
import {
  readVoiceControl,
  voiceRoute,
  voiceIdleReason,
  phoneAllowed,
  isLive,
  unexpired,
  controlFields,
  type VoiceControl,
} from "@/lib/voice-pilot/line-control";
import { isHumanInterventionActive } from "@/lib/whatsapp/human-intervention";
import {agentVoicePrompt,callContext,loadVoiceKnowledge,spokenKnowledge,spokenStyle} from "@/lib/voice-pilot/brief";
import {callRules,incomingGreeting,spokenAgent,dontRecordTool,type Speaker} from "@/lib/voice-pilot/spoken-agent";
import {callVoice} from "@/lib/voice-pilot/call-voice";
import {voiceCredit} from "@/lib/voice-pilot/billing";
import {keepLines} from "./lines";
import {normalizeAgentPromptBuilderConfig,promptBuilderMetadataKey} from "@/lib/whatsapp/agent-prompt-templates";
import {agendaToolDeclarations} from "@/lib/automations/agenda-agent";
import {appointmentDeclarations,type RemoteTool} from "@/lib/voice-pilot/appointments";
import {callAgenda} from "./call-agenda";
import type {} from "./worker";

const db = createServiceClient();
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
let shutdown = false,
  browser: Browser | undefined;
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    shutdown = true;
    void browser?.close();
  });
const report = (reason: string) => console.log(now(), reason);
const safe = (e: unknown) =>
  e instanceof Error && /^receiver:[a-z0-9 -]+$/.test(e.message)
    ? e.message
    : "receiver:failed";
const fail = (msg: string): never => {
  throw Error("receiver:" + msg);
};
async function run(orgId: string, lineId: string) {
  const agentFile = "/state/agent-" + lineId;
  const org = (
    await db.from("organizations").select("id,name,plan_code").eq("id", orgId).in("status", ["active", "trial"]).single()
  ).data;
  if (!org) return fail("organization");
  const line = (
    await db
      .from("whatsapp_instances")
      .select("id,metadata,phone_number")
      .match({ id: lineId, organization_id: org.id, status: "connected" })
      .single()
  ).data;
  if (!line?.metadata?.agent_id) return fail("line");
  const key = { organization_id: org.id, line_id: line.id };
  const since=Date.now();
  const read = () => readVoiceControl(db, org.id, line.id);
  const table = () => db.from("voice_line_controls");
  const config = await read();
  if (!config) return fail("not provisioned");
  const phone = config.authorized_phone;
  // A voz é sempre a do agente. Quando ela não serve para ligações, callVoice diz qual pública usar.
  const configuredVoice = async () => {
    const instance = await db.from("whatsapp_instances").select("metadata")
      .match({id:line.id,organization_id:org.id,status:"connected"}).single();
    const metadata=instance.data?.metadata;
    if(metadata?.agent_id!==line.metadata.agent_id)return "";
    const id=metadata?.behavior_config?.audioVoiceId;
    return typeof id==="string" ? id.trim() : "";
  };
  let chosen = await configuredVoice();
  const voice = () => callVoice(db, org.id, chosen);
  const first = await voice();
  if (!first.id) return fail("no consent");
  let voiceId: string = first.id, cloned = first.kind === "clone";
  const inbox = await loadOrkesioInbox(db, line.id, org.id);
  const { apiKey } = await loadElevenLabsCredentials(db);
  const xi = async (path: string, method = "GET", body?: unknown) => {
    const r = await fetch("https://api.elevenlabs.io/v1/" + path, {
      method,
      headers: { "xi-api-key": apiKey, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(9500),
      redirect: "error",
    });
    if (method === "DELETE" && (r.ok || r.status === 404)) return {};
    if (!r.ok) return fail("voice " + r.status);
    return r.json();
  };
  if(process.argv.includes("--check-sdr")){
    const {data:chat}=await db.from("conversations").select("id,lead_id,metadata").match({organization_id:org.id,whatsapp_instance_id:line.id,channel:"whatsapp",...(phone?{provider_chat_id:phone+"@s.whatsapp.net"}:{})}).like("provider_chat_id","%@s.whatsapp.net").not("lead_id","is",null).order("last_message_at",{ascending:false}).limit(1).single();
    if(!chat)return fail("conversation");
    const sender=await resolveConversationSender(db,{organizationId:org.id,leadId:chat.lead_id,conversationId:chat.id,agentId:line.metadata.agent_id});
    const tenant=await getContractAccess(org.id,db);
    const internal=await db.rpc("agenda_internal_channel_agents",{p_org:org.id}).select("metadata").eq("id",line.metadata.agent_id).single();
    const q=await db.from("customer_agenda_bookings").select("id,starts_at,service:customer_agenda_resources!inner(service_name),lead:leads!inner(phone_number),chat:conversations!inner(whatsapp_instance_id)").match({organization_id:org.id,status:"booked","chat.whatsapp_instance_id":line.id}).gt("ends_at",new Date().toISOString()).limit(1);
    const ledger=await db.from("voice_sdr_events").select("id").match(key).limit(1);
    const lead=await db.from("leads").select("status,metadata").match({organization_id:org.id,id:chat.lead_id,channel:"whatsapp"}).single();
    const ok={sender:sender?.whatsappInstanceId===line.id,contract:tenant.allowed,agent:!!internal.data?.metadata,enabled:line.metadata?.behavior_config?.agentEnabled===true,automated:!isHumanInterventionActive(chat.metadata),queue:!q.error,ledger:!ledger.error,lead:!!lead.data&&lead.data.status!=="archived"&&!lead.data.metadata?.whatsapp_opt_out&&!lead.data.metadata?.opt_out?.requested_at,app:process.env.NEXT_PUBLIC_APP_URL==="https://www.connectyhub.com.br"};
    console.log(ok);
    if(!Object.values(ok).every(Boolean))return fail("preflight");
    await xi("voices/"+encodeURIComponent(voiceId));
    report("SDR preflight ok");
    return;
  }
  const name = "ConnectyHub • linha " + line.id;
  let agent = "",
    // O agente remoto só é atualizado quando voz, limite ou orientações mudam de verdade.
    signature = "",
    prompt = "",
    maxSeconds = config.max_seconds,
    recorded = !!config.record;
  const speaker: Speaker = { persona: "", company: org.plan_code === "internal" ? "ConnectyHub" : org.name.trim() };
  const loadPrompt = async () => {
    const fields = "name,persona_name,prompt,metadata";
    const own = await db.from("agent_registry").select(fields).match({ id: line.metadata.agent_id, organization_id: org.id }).maybeSingle();
    const row = own.data ?? (org.plan_code === "internal" ? (await db.rpc("agenda_internal_channel_agents", { p_org: org.id }).select(fields).eq("id", line.metadata.agent_id).maybeSingle()).data : null);
    if (!row) return fail("agent");
    speaker.persona = row.persona_name?.trim() || row.name.trim();
    const base = await loadVoiceKnowledge(db, org.id, line.metadata).catch(() => { report("Base de conhecimento indisponível"); return ""; });
    report("Base para a voz: " + base.length + " caracteres, instruções: " + (row.prompt?.length ?? 0));
    return callRules(speaker) + spokenStyle(row.metadata) +
      (row.metadata ? "\n\n" + agentVoicePrompt(normalizeAgentPromptBuilderConfig(row.metadata[promptBuilderMetadataKey])) : "") + spokenKnowledge(row.prompt, base);
  };
  const toolIds = (a: { conversation_config?: { agent?: { prompt?: { tool_ids?: string[] } } } }) => a.conversation_config?.agent?.prompt?.tool_ids ?? [];
  async function remove() {
    if (!agent) return;
    // Apagar o agente leva junto as conversas dele. Enquanto houver gravação a copiar, ele fica, e a próxima abertura reaproveita.
    const waiting = await db.from("voice_call_recordings").select("id", { count: "exact", head: true }).match(key).in("status", ["pending", "refused"]);
    if (waiting.error || waiting.count) return report("Agente mantido: há gravação para copiar");
    const path = "convai/agents/" + encodeURIComponent(agent);
    const tools = await xi(path).then(toolIds, () => []);
    await xi(path, "DELETE");
    // As ferramentas são criadas junto com o agente e não saem sozinhas com ele.
    for (const id of tools) await xi("convai/tools/" + encodeURIComponent(id), "DELETE").catch(() => {});
    agent = "";
    if (existsSync(agentFile)) unlinkSync(agentFile);
    report("Agente do piloto removido");
  }
  const agendaTools = appointmentDeclarations(agendaToolDeclarations, true);
  const register = async () => {
    const wanted = JSON.stringify([voiceId, cloned, maxSeconds, prompt, recorded, agendaTools]);
    if (agent && signature === wanted) return;
    const catalog = await xi("voices/" + encodeURIComponent(voiceId));
    // Uma voz da conta que não é pública nem da própria empresa nunca fala por ela.
    if (!cloned && catalog.category !== "premade") return fail("voice not allowed");
    const wish = spokenAgent({ name, voiceId, cloned, maxSeconds, prompt, recorded, tools: agendaTools });
    const previous = agent || (existsSync(agentFile) ? readFileSync(agentFile, "utf8").trim() : "");
    // Só um "não existe" do serviço autoriza criar outro. Falha de rede tenta de novo depois, sem perder o agente.
    const remote = previous ? await xi("convai/agents/" + encodeURIComponent(previous)).catch((e) => { if (safe(e) === "receiver:voice 404") return null; throw e; }) : null;
    if (remote && remote.name !== name) return fail("unknown agent");
    agent = ""; signature = "";
    if (remote) await xi("convai/agents/" + encodeURIComponent(previous), "PATCH", wish);
    const id = remote ? previous : (await xi("convai/agents/create", "POST", wish)).agent_id;
    if (!id) return fail("missing agent");
    writeFileSync(agentFile, id, { mode: 0o600 });
    agent = id;
    const check = await xi("convai/agents/" + encodeURIComponent(agent));
    // Ferramenta trocada na atualização não sai sozinha da conta.
    for (const old of remote ? toolIds(remote).filter((t: string) => !toolIds(check).includes(t)) : []) await xi("convai/tools/" + encodeURIComponent(old), "DELETE").catch(() => {});
    if (
      check.name !== name ||
      !check.platform_settings?.auth?.enable_auth ||
      check.platform_settings.privacy?.record_voice !== recorded ||
      check.conversation_config?.tts?.voice_id !== voiceId ||
      !check.conversation_config.agent?.prompt?.built_in_tools?.end_call ||
      toolIds(check).length < agendaTools.length ||
      check.conversation_config.conversation.max_duration_seconds !==
        maxSeconds
    ) {
      agent = "";
      return fail("settings");
    }
    signature = wanted;
    report("Voz e configuração privada verificadas");
  };
  const token = async () => {
    const result = await callOrkesio<{ token: string }>(inbox, {
      path: "/calls/token",
      method: "POST",
      body: { ttl_seconds: 120 },
    });
    if (!result.token || !inbox.baseUrl.startsWith("https://"))
      return fail("transport");
    return (
      inbox.baseUrl.replace(/^https/, "wss") +
      "/calls/agent?token=" +
      encodeURIComponent(result.token)
    );
  };
  const idleUpdate = async (status: string) => {
    const r = await table()
      .update({ heartbeat_at: now(), worker_status: status })
      .match(key)
      .is("session_id", null);
    if (r.error) fail("heartbeat");
  };
  // Consulta o saldo no máximo uma vez por minuto enquanto espera. Cada ligação reconfere antes de atender.
  let funds = true, fundsAt = 0;
  const solvent = async () => {
    if (Date.now() - fundsAt > 60000) {
      fundsAt = Date.now();
      funds = await voiceCredit(db, org.id).then((v) => v.enough, () => funds);
    }
    return funds;
  };
  async function listen(c: VoiceControl) {
    const engines = await callOrkesio<{ items: unknown[] }>(inbox, {
      path: "/calls/agents",
    });
    if (!Array.isArray(engines.items) || engines.items.length)
      return fail("line occupied");
    chosen=await configuredVoice();
    const selected=await voice();
    if(!selected.id)return fail("consent");
    voiceId=selected.id;cloned=selected.kind==="clone";
    maxSeconds=c.max_seconds;
    recorded=!!c.record;
    prompt=await loadPrompt();
    await register();
    let session = "",
      live = false,
      result = "Não atendida",
      seconds = 0,
      lastPulse = 0,
      lastStatus = "",
      lastProgress = Date.now();
    // Número desta ligação. Em produção muda a cada chamada.
    let peer="";
    let outgoing=false,closed=false,eventId="";
    // Agenda desta ligação: lida ao atender, sempre com o contato e a conversa dela. Sem agenda, a ligação segue normal.
    let agenda: Awaited<ReturnType<typeof callAgenda>> = null;
    const openAgenda=(lead:string,chat:string,run:string)=>Promise.race([
      callAgenda(db,{org:org!.id,agent:line!.metadata.agent_id,lead,chat,run,live:()=>live&&!closed}),
      wait(5000).then(()=>null)
    ]).then((a)=>{agenda=a;return a?"\n\n"+a.context:""}).catch(()=>{agenda=null;report("Agenda indisponível nesta ligação");return ""});
    // Ligação em curso para o painel. A conversa só é acompanhada quando a pessoa é avisada da gravação, e some ao desligar.
    let liveCall: LiveCall | null = null, liveSave = Promise.resolve();
    const startLive=(event:string)=>(liveCall={event,...(recorded&&{lines:[]})});
    const showLive=(next:LiveCall|null)=>{
      if(!next||!session||closed)return;
      liveCall=next;
      const own=session;
      liveSave=liveSave.then(async()=>{if(!closed)await table().update({live_call:liveCall}).match({...key,session_id:own})}).catch(()=>{});
    };
    const available=()=>!shutdown&&!session&&!closed&&!outgoing;
    const service=scheduler(db,key,phone,speaker,line!.metadata.agent_id,read,available,()=>offerMissed(db,inbox,key,phone,line!.metadata.agent_id,read,available,since));
    let monitor: ReturnType<typeof setInterval> | undefined;
    let protect: ReturnType<typeof setTimeout> | undefined;
    // Mudar uma opção no painel não derruba o motor: cada decisão relê os controles atuais.
    const valid = (s: VoiceControl | null) =>
      !!s && s.authorized_phone===phone && !s.session_id && s.max_seconds===c.max_seconds && !!s.record===recorded && !voiceIdleReason(s);
    let seen: VoiceControl = c;
    const claim = async (caller: string, id: string, from: string) => {
      if (session || shutdown || !id || id.length > 160 || !from) return null;
      if (phone && caller && caller !== phone) return null;
      const current = await read();
      if (!current || !valid(current)||!voiceRoute(current,phone??"qualquer contato")||outgoing) return null;
      // Bind the actual inbound call ID to the offer captured for this exact WhatsApp identity.
      let chatId: string | undefined;
      for (let i = 0; i < 14 && !chatId; i++) {
        const event = await db
          .from("conversation_messages")
          .select("conversation_id,provider_chat_id")
          .match({
            organization_id: org!.id,
            whatsapp_instance_id: line!.id,
            provider_message_id: "call:" + id,
            ...(phone ? { provider_chat_id: phone + "@s.whatsapp.net" } : {}),
            // Quando o atendimento por mensagem assumiu a chamada, a voz não atende junto.
            text_content: "[Ligação recebida pelo WhatsApp]",
            direction: "inbound",
            message_type: "call",
          })
          .gte("occurred_at", new Date(Date.now() - 30000).toISOString())
          .maybeSingle();
        chatId = event.data?.conversation_id;
        peer = event.data?.provider_chat_id?.split("@")[0] ?? "";
        if (!chatId) await wait(250);
      }
      if (!chatId || !phoneAllowed(current, peer)) {
        report("Oferta sem confirmação de identidade");
        return null;
      }
      const [chat, binding, consent] = await Promise.all([
        db
          .from("conversations")
          .select("metadata,lead_id")
          .match({
            id: chatId,
            organization_id: org!.id,
            whatsapp_instance_id: line!.id,
          })
          .single(),
        db
          .from("whatsapp_instances")
          .select("metadata")
          .match({
            id: line!.id,
            organization_id: org!.id,
            status: "connected",
            phone_number: line!.phone_number,
          })
          .single(),
        voice(),
      ]);
      const credit = await voiceCredit(db, org!.id);
      if (
        !chat.data ||
        !chat.data.lead_id ||
        isHumanInterventionActive(chat.data.metadata) ||
        !binding.data ||
        binding.data.metadata?.agent_id !== line!.metadata.agent_id ||
        binding.data.metadata?.behavior_config?.agentEnabled !== true ||
        consent.id !== voiceId ||
        !credit.enough ||
        shutdown
      )
        return null;
      const link = (
        await xi(
          "convai/conversation/get-signed-url?agent_id=" +
            encodeURIComponent(agent),
        )
      ).signed_url;
      if (typeof link !== "string" || !link.startsWith("wss://"))
        return fail("signed url");
      const cap=Math.min(await service.limit(current,"incoming"),credit.seconds);
      if(cap<10||shutdown||closed)return null;
      const unique = randomUUID();
      const r = await table()
        .update({
          remaining: isLive(current) ? current.remaining : current.remaining - 1,
          session_id: unique,
          live_call: startLive(unique),
          stop_session: null,
          worker_status: "connecting",
          heartbeat_at: now(),
          last_attempt_at: now(),
        })
        .match({
          ...key,
          enabled: true,
          receive: true,
          muted: false,
          changed_at: current.changed_at,
          remaining: current.remaining,
        })
        .is("session_id", null)
        .select("line_id")
        .maybeSingle();
      if (!r.data) return null;
      session = unique;
      protect = setTimeout(
        () => void browser?.close(),
        (c.max_seconds + 22) * 1000,
      );
      const log=await db.from("voice_sdr_events").insert({...key,id:unique,kind:"incoming",lead_id:chat.data.lead_id,result:"Atendendo",reserved:cap});
      if(log.error)return fail("log");
      eventId=unique;
      report("Chamada autorizada, atendendo");
      const [who,schedule]=await Promise.all([callContext(db,org!.id,chat.data.lead_id,chatId).catch(()=>({name:"",text:""})),openAgenda(chat.data.lead_id,chatId,unique)]);
      return {url:link,seconds:cap,warn:policyFor(current.policy).warn,variables:{saudacao:incomingGreeting(who.name),roteiro:"A pessoa ligou para você. "+who.text+schedule}};
    };
    try {
      browser = await chromium.launch({
        env: { PATH: process.env.PATH || "", HOME: "/tmp" },
        args: ["--autoplay-policy=no-user-gesture-required"],
      });
      const page = await browser.newPage();
      await page.route("**/*", (r) => {
        const url = new URL(r.request().url());
        if (url.origin !== "http://localhost:34871") return r.abort();
        if (url.pathname === "/engine.gz")
          return r.fulfill({
            path: resolve("engine.gz"),
            contentType: "application/gzip",
          });
        if (url.pathname === "/worker.js")
          return r.fulfill({
            path: resolve("worker.js"),
            contentType: "text/javascript",
          });
        return r.fulfill({
          body: '<!doctype html><script type="module" src="/worker.js"></script>',
          contentType: "text/html",
        });
      });
      await page.exposeFunction("endpoint", token);
      await page.exposeFunction("claimIncoming", claim);
      await page.exposeFunction("claimOutgoing",async()=>{
        if(outgoing||session||closed||shutdown)return null;
        const ticket=await service.take();
        if(!ticket)return null;
        outgoing=true;
        peer=ticket.phone;
        eventId=ticket.event;
        try{
          const schedule=await openAgenda(ticket.lead,ticket.chat,ticket.event);
          const link=(await xi("convai/conversation/get-signed-url?agent_id="+encodeURIComponent(agent))).signed_url;
          if(typeof link!=="string"||!link.startsWith("wss://")||(await voice()).id!==voiceId)return fail("voice");
          const credit=await voiceCredit(db,org!.id);
          if(!credit.enough)return fail("credit");
          const latest=await read();
          if(!latest||!valid(latest))return fail("inactive");
          const cap=Math.min(await service.limit(latest,ticket.kind,ticket.end-26000),credit.seconds);
          if(cap<10||closed||shutdown)return fail("limit");
          await ticket.permission.claim();
          if(closed||shutdown)return fail("inactive");
          const id=randomUUID();
          const claimed=await table().update({
            session_id:id,live_call:startLive(eventId),stop_session:null,remaining:isLive(latest)?latest.remaining:latest.remaining-1,worker_status:"connecting",heartbeat_at:now(),last_attempt_at:now()
          }).match({...key,enabled:true,muted:false,outbound:true,remaining:latest.remaining,changed_at:latest.changed_at,...(ticket.kind==="callback"?{callbacks:true}:{})})
            .is("session_id",null).select("line_id").single();
          if(!claimed.data)return fail("reservation");
          session=id;
          protect=setTimeout(()=>void browser?.close(),(cap+35)*1000);
          const updated=await db.from("voice_sdr_events").update({result:"Confirmada · chamando",reserved:cap}).match({...key,id:eventId}).select("id").single();
          const current=await read();
          if(!updated.data||!current||current.session_id!==id||current.changed_at!==latest.changed_at||current.stop_session||!(await ticket.permission.stillConfirmed(id))||closed||shutdown)return fail("revoked");
          const brief=ticket.permission.brief;
          return {url:link,phone:ticket.phone,seconds:cap,warn:policyFor(latest.policy).warn,variables:{saudacao:brief.first,roteiro:"Você ligou para a pessoa, com a autorização dela. "+brief.prompt+schedule}}
        }catch{
          await service.finish(ticket.event,"Saída bloqueada antes da discagem",0);
          eventId="";
          report("Saída bloqueada antes da discagem");
          return null
        }
      });
      await page.exposeFunction("report", (message: string) =>
        report(message.slice(0, 70)),
      );
      await page.exposeFunction("inCall", (v: boolean) => {
        live = v;
        if (v) report("Chamada ativa");
        if (v && liveCall && !liveCall.since) showLive({ ...liveCall, since: now() });
      });
      await page.exposeFunction("callLine", (who: "agent" | "contact", text: string) => {
        if (liveCall && live) showLive(addLine(liveCall, who === "agent" ? "agent" : "contact", String(text)));
      });
      // O registro nasce no início: se o motor cair no meio, a rotina do sistema ainda busca ou apaga a gravação.
      let spoken = "";
      await page.exposeFunction("callStarted", async (conversation: string) => {
        if (!recorded || !eventId || !/^[\w-]{1,120}$/.test(conversation)) return;
        spoken = conversation;
        const event = await db.from("voice_sdr_events").select("lead_id").match({ ...key, id: eventId }).maybeSingle();
        const saved = await db.from("voice_call_recordings").insert({ ...key, id: eventId, lead_id: event.data?.lead_id ?? null, provider_conversation_id: conversation });
        report(saved.error ? "Falha ao registrar a gravação" : "Gravação registrada");
      });
      await page.exposeFunction("pilotAction", async (tool: RemoteTool) => {
        if (agenda && agenda.tools.some((t) => t.name === tool?.tool_name)) {
          const from = Date.now(), answer = await agenda.invoke(tool);
          report("Agenda: " + tool.tool_name + (answer.ok === true ? " ok" : " sem resultado") + " em " + (Date.now() - from) + " ms");
          return answer;
        }
        if (agendaTools.some((t) => t.name === tool?.tool_name)) return { ok: false, motivo: "Esta empresa não marca horário por ligação. Combine de seguir pelo WhatsApp." };
        if (tool?.tool_name !== dontRecordTool || !eventId) return { ok: false };
        const row = { ...key, id: eventId, provider_conversation_id: spoken, status: "refused" };
        const refused = spoken ? await db.from("voice_call_recordings").upsert(row, { onConflict: "id" }).select("id").maybeSingle() : null;
        report("Contato não quer gravação");
        if (liveCall) showLive({ event: liveCall.event, since: liveCall.since });
        if (!refused?.data) throw Error("refusal");
        return { ok: true };
      });
      await page.exposeFunction("receiverPulse", async (status: string) => {
        lastProgress = Date.now();
        if (shutdown) return { stop: true, muted: true };
        if(!session&&status==="ready"&&!outgoing&&service.hasTicket())return {stop:false,muted:false,dial:true};
        // Entre uma leitura e outra, só procura um "pode ligar" recém-confirmado.
        if(!session&&!outgoing&&status==="ready"&&lastStatus===status)void service.poll(seen).catch(()=>report("Falha na consulta SDR"));
        if (!session && lastStatus === status && Date.now() - lastPulse < 5000)
          return { stop: false, muted: false };
        if (!session && !outgoing && ((await configuredVoice()) !== chosen || !(await solvent())))
          return {stop:true,muted:true};
        const started = session;
        const q = table()
          .update({ heartbeat_at: now(), worker_status: status })
          .match(key);
        const row = await (
          started ? q.eq("session_id", started) : q.is("session_id", null)
        )
          .select(controlFields)
          .maybeSingle();
        if (started !== session) return { stop: false, muted: false };
        const state = row.data as VoiceControl | null;
        if (!state) return { stop: true, muted: true };
        seen=state;
        if (status !== lastStatus) report("Motor " + status);
        lastPulse = Date.now();
        lastStatus = status;
        return {
          stop: session
            ? !(outgoing?state.enabled&&state.outbound&&phoneAllowed(state,peer)&&unexpired(state):voiceRoute(state,peer)) || state.stop_session === session
            : !valid(state),
          muted: state.muted,
        };
      });
      await page.goto("http://localhost:34871/");
      await page.waitForFunction(
        () => typeof window.runPilot === "function",
        undefined,
        { timeout: 8000 },
      );
      monitor = setInterval(() => {
        if (Date.now() - lastProgress > 45000) void browser?.close();
      }, 5000);
      const outcome = await page.evaluate(
        (n) => window.runPilot("receiver", "", n),
        c.max_seconds,
      );
      if ("duration" in outcome) {
        seconds = outcome.duration ?? 0;
        result =
          outcome.ok && outcome.sent && outcome.turns
            ? "Conversa atendida"
            : outcome.ok
              ? "Áudio enviado"
              : !session
                ? "Sem ligação"
                : "Sem áudio de resposta";
        report(
          JSON.stringify({
            result,
            motivo: outcome.reason,
            seconds,
            turns: outcome.turns,
            received: outcome.received,
            sent: outcome.sent,
            interrompida: outcome.interrupted,
            barulho: outcome.noise,
            relogio: outcome.clock,
            buracos: outcome.gaps,
          }),
        );
      }
    } finally {
      closed=true;
      await liveSave;
      await service.close();
      clearInterval(monitor);
      clearTimeout(protect);
      await browser?.close().catch(() => {});
      browser = undefined;
      if(eventId)await service.finish(eventId,live?"Interrompida":result,live?undefined:seconds);
      if (session) {
        const saved = await table()
          .update({
            session_id: null,
            live_call: null,
            stop_session: null,
            heartbeat_at: now(),
            worker_status: "connecting",
            last_result: live ? "Interrompida" : result,
            last_seconds: seconds,
          })
          .match({ ...key, session_id: session });
        if (saved.error) report("Falha ao encerrar sessão");
      }
    }
  }
  try {
    while (!shutdown) {
      const s = await read();
      // Trocar o contato autorizado exige recomeçar com a nova identidade (o contêiner reinicia).
      if (!s || s.authorized_phone !== phone) return fail("contact changed");
      if (s.session_id) {
        if (s.heartbeat_at && Date.parse(s.heartbeat_at) < Date.now() - 60000) {
          await table()
            .update({
              session_id: null,
              live_call: null,
              stop_session: null,
              worker_status: "offline",
              last_result: "Sessão interrompida",
            })
            .match({
              ...key,
              session_id: s.session_id,
              heartbeat_at: s.heartbeat_at,
            });
        }
        await wait(3500);
        continue;
      }
      const idle = voiceIdleReason(s);
      if (idle) {
        // Continua vivo: ao renovar ou religar no painel, volta sozinho em segundos.
        await idleUpdate(idle === "exhausted" ? "exhausted" : "paused");
        await wait(4000);
        continue;
      }
      if (!(await solvent())) {
        await idleUpdate("paused");
        await wait(10000);
        continue;
      }
      await idleUpdate("connecting");
      try {
        await listen(s);
        await wait(1500);
      } catch (e) {
        if (shutdown) break;
        report(safe(e));
        await idleUpdate("error");
        await wait(15000);
      }
    }
  } finally {
    await remove();
    await idleUpdate("offline");
  }
}
const only = process.argv.indexOf("--line");
// Sem --line, este processo só cuida dos outros: abre um motor para cada número com voz ligada.
(only > 0 ? run(process.argv[only + 1], process.argv[only + 2]) : keepLines(db, report, () => shutdown)).catch((e) => {
  report(safe(e));
  process.exitCode = 1;
});
