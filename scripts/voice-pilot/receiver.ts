// One internal line. Only the server can consume the WhatsApp receipt for a specific booking.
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
import {agentVoicePrompt,callContext,loadVoiceKnowledge,spokenKnowledge} from "@/lib/voice-pilot/brief";
import {normalizeAgentPromptBuilderConfig,promptBuilderMetadataKey} from "@/lib/whatsapp/agent-prompt-templates";
import type {} from "./worker";

const db = createServiceClient();
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const agentFile = "/state/receiver-agent";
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
async function run() {
  const org = (
    await db
      .from("organizations")
      .select("id")
      .match({
        slug: "connectyhub-platform-whatsapp",
        status: "active",
        plan_code: "internal",
      })
      .single()
  ).data;
  if (!org) return fail("organization");
  const line = (
    await db
      .from("whatsapp_instances")
      .select("id,metadata,phone_number")
      .match({ organization_id: org.id, status: "connected" })
      .like("phone_number", "%8233")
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
  // Read the saved agent voice, never a separate call preference or a name fallback.
  const configuredVoice = async () => {
    const instance = await db.from("whatsapp_instances").select("metadata")
      .match({id:line.id,organization_id:org.id,status:"connected"}).single();
    const metadata=instance.data?.metadata;
    if(metadata?.agent_id!==line.metadata.agent_id)return null;
    const id=metadata?.behavior_config?.audioVoiceId;
    return typeof id==="string" && id.trim() ? id.trim() : null;
  };
  const voice = async () => {
    const id = await configuredVoice();
    if(!id)return null;
    const approved=await db.from("customer_voices").select("provider_voice_id")
      .match({organization_id:org.id,provider_voice_id:id,consent_status:"accepted",status:"ready"}).single();
    return approved.data?.provider_voice_id;
  };
  let voiceId = await voice();
  if (!voiceId) return fail("no consent");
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
  const name = "ConnectyHub • recepção interna Eliane";
  let agent = "",
    // O agente remoto só é refeito quando voz, limite ou orientações mudam de verdade.
    signature = "",
    knowledge = "",
    maxSeconds = config.max_seconds;
  const loadKnowledge = async () => {
    const own = await db.from("agent_registry").select("prompt,metadata").match({ id: line.metadata.agent_id, organization_id: org.id }).maybeSingle();
    const row = own.data ?? (await db.rpc("agenda_internal_channel_agents", { p_org: org.id }).select("prompt,metadata").eq("id", line.metadata.agent_id).maybeSingle()).data;
    const base = await loadVoiceKnowledge(db, org.id, line.metadata).catch(() => { report("Base de conhecimento indisponível"); return ""; });
    report("Base para a voz: " + base.length + " caracteres, instruções: " + (row?.prompt?.length ?? 0));
    return (row?.metadata ? agentVoicePrompt(normalizeAgentPromptBuilderConfig(row.metadata[promptBuilderMetadataKey])) : "") + spokenKnowledge(row?.prompt, base);
  };
  async function remove() {
    if (!agent) return;
    await xi("convai/agents/" + encodeURIComponent(agent), "DELETE");
    agent = "";
    if (existsSync(agentFile)) unlinkSync(agentFile);
    report("Agente do piloto removido");
  }
  const register = async (brief?:{first:string;prompt:string}) => {
    const wanted = JSON.stringify([voiceId, maxSeconds, knowledge, brief ?? null]);
    if (agent && signature === wanted) return;
    if (agent) await remove();
    await xi("voices/" + encodeURIComponent(voiceId));
    if (existsSync(agentFile)){
      const previous=readFileSync(agentFile,"utf8").trim();
      const remote=await xi("convai/agents/"+encodeURIComponent(previous));
      if(remote.name!==name) return fail("unknown agent");
      agent=previous;await remove();
    }
    if (!agent) {
      const result = await xi("convai/agents/create", "POST", {
        name,
        conversation_config: {
          agent: {
            language: "pt",
            first_message:brief?.first??
              "Oi! Aqui é a Eliane, assistente de IA da ConnectyHub. Como posso te ajudar?",
            prompt: {
              llm: "gemini-2.5-flash",
              timezone: "America/Sao_Paulo",
              prompt:brief?"Você é a Eliane, assistente de IA da ConnectyHub. Fale com naturalidade em português brasileiro, com frases curtas. Não invente preços, ações nem compromissos. Oriente continuar por WhatsApp para ações no painel. "+brief.prompt+knowledge:
                "Você é Eliane, assistente de IA da ConnectyHub com voz autorizada, em atendimento por telefone. Fale português brasileiro, de forma natural, com frases curtas. Ouça a pessoa, aceite interrupções e responda ao assunto dela. É uma chamada recebida, nunca diga que não pode atender. Se for teste, converse normalmente e responda diretamente. Em suporte, resolva uma dúvida de cada vez, sem qualificação comercial. Se houver interesse comercial, pergunte uma coisa por vez sobre ramo, volume de mensagens e objetivo, sem repetir respostas. Explique somente os recursos pertinentes da ConnectyHub: atendimento integrado pelo WhatsApp, catálogo e pedidos, CRM, automações, agenda com Google Meet e assistência do Max. Não invente preços, promessas, ações, dados de cadastro nem agendamento. Nesta ligação você não envia nada nem faz reservas. Não solicite senhas. Para ações que exigem acesso ao painel, oriente continuar pelo WhatsApp. Não tente se passar por uma pessoa."+knowledge,
            },
          },
          tts: {
            model_id: "eleven_v4_turbo",
            voice_id: voiceId,
            agent_output_audio_format: "pcm_16000",
          },
          asr: { user_input_audio_format: "pcm_16000" },
          conversation: { max_duration_seconds: maxSeconds },
        },
        platform_settings: {
          auth: { enable_auth: true },
          privacy: {
            record_voice: false,
            retention_days: 0,
            delete_audio: true,
            delete_transcript_and_pii: true,
          },
        },
      });
      if (!result.agent_id) return fail("missing agent");
      agent = result.agent_id;
      writeFileSync(agentFile, agent, { mode: 0o600 });
    }
    const check = await xi("convai/agents/" + encodeURIComponent(agent));
    if (
      check.name !== name ||
      !check.platform_settings?.auth?.enable_auth ||
      check.platform_settings.privacy?.record_voice !== false ||
      check.conversation_config?.tts?.voice_id !== voiceId ||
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
  async function listen(c: VoiceControl) {
    const engines = await callOrkesio<{ items: unknown[] }>(inbox, {
      path: "/calls/agents",
    });
    if (!Array.isArray(engines.items) || engines.items.length)
      return fail("line occupied");
    const selected=await voice();
    if(!selected)return fail("consent");
    if(voiceId!==selected){await remove();voiceId=selected}
    maxSeconds=c.max_seconds;
    knowledge=await loadKnowledge();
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
    let outgoing=false,closed=false,eventId="",outgoingAgent=false;
    const available=()=>!shutdown&&!session&&!closed&&!outgoing;
    const service=scheduler(db,key,phone,line!.metadata.agent_id,read,available,()=>offerMissed(db,inbox,key,phone,line!.metadata.agent_id,read,available,since));
    let monitor: ReturnType<typeof setInterval> | undefined;
    let protect: ReturnType<typeof setTimeout> | undefined;
    // Mudar uma opção no painel não derruba o motor: cada decisão relê os controles atuais.
    const valid = (s: VoiceControl | null) =>
      !!s && s.authorized_phone===phone && !s.session_id && s.max_seconds===c.max_seconds && !voiceIdleReason(s);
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
      if (
        !chat.data ||
        !chat.data.lead_id ||
        isHumanInterventionActive(chat.data.metadata) ||
        !binding.data ||
        binding.data.metadata?.agent_id !== line!.metadata.agent_id ||
        binding.data.metadata?.behavior_config?.agentEnabled !== true ||
        consent !== voiceId ||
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
      const cap=await service.limit(current,"incoming");
      if(cap<10||shutdown||closed)return null;
      const unique = randomUUID();
      const r = await table()
        .update({
          remaining: isLive(current) ? current.remaining : current.remaining - 1,
          session_id: unique,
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
      const context=await callContext(db,org!.id,chat.data.lead_id,chatId).catch(()=>"");
      return {url:link,seconds:cap,warn:policyFor(current.policy).warn,context};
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
          // Prepare the voice before consuming the one-time authorization.
          await remove();
          outgoingAgent=true;
          await register(ticket.permission.brief);
          const link=(await xi("convai/conversation/get-signed-url?agent_id="+encodeURIComponent(agent))).signed_url;
          if(typeof link!=="string"||!link.startsWith("wss://")||await voice()!==voiceId)return fail("voice");
          const latest=await read();
          if(!latest||!valid(latest))return fail("inactive");
          const cap=await service.limit(latest,ticket.kind,ticket.end-26000);
          if(cap<10||closed||shutdown)return fail("limit");
          await ticket.permission.claim();
          if(closed||shutdown)return fail("inactive");
          const id=randomUUID();
          const claimed=await table().update({
            session_id:id,stop_session:null,remaining:isLive(latest)?latest.remaining:latest.remaining-1,worker_status:"connecting",heartbeat_at:now(),last_attempt_at:now()
          }).match({...key,enabled:true,muted:false,outbound:true,remaining:latest.remaining,changed_at:latest.changed_at,...(ticket.kind==="callback"?{callbacks:true}:{})})
            .is("session_id",null).select("line_id").single();
          if(!claimed.data)return fail("reservation");
          session=id;
          protect=setTimeout(()=>void browser?.close(),(cap+35)*1000);
          const updated=await db.from("voice_sdr_events").update({result:"Confirmada · chamando",reserved:cap}).match({...key,id:eventId}).select("id").single();
          const current=await read();
          if(!updated.data||!current||current.session_id!==id||current.changed_at!==latest.changed_at||current.stop_session||!(await ticket.permission.stillConfirmed(id))||closed||shutdown)return fail("revoked");
          return {url:link,phone:ticket.phone,seconds:cap,warn:policyFor(latest.policy).warn}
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
      });
      await page.exposeFunction("pilotAction", () => ({ ok: false }));
      await page.exposeFunction("receiverPulse", async (status: string) => {
        lastProgress = Date.now();
        if (shutdown) return { stop: true, muted: true };
        if(!session&&status==="ready"&&!outgoing&&service.hasTicket())return {stop:false,muted:false,dial:true};
        // Entre uma leitura e outra, só procura um "pode ligar" recém-confirmado.
        if(!session&&!outgoing&&status==="ready"&&lastStatus===status)void service.poll(seen).catch(()=>report("Falha na consulta SDR"));
        if (!session && lastStatus === status && Date.now() - lastPulse < 5000)
          return { stop: false, muted: false };
        if (!session && !outgoing && (await configuredVoice()) !== voiceId)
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
            relogio: outcome.clock,
            buracos: outcome.gaps,
          }),
        );
      }
    } finally {
      closed=true;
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
            stop_session: null,
            heartbeat_at: now(),
            worker_status: "connecting",
            last_result: live ? "Interrompida" : result,
            last_seconds: seconds,
          })
          .match({ ...key, session_id: session });
        if (saved.error) report("Falha ao encerrar sessão");
      }
      if(outgoingAgent) await remove();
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
run().catch((e) => {
  report(safe(e));
  process.exitCode = 1;
});
