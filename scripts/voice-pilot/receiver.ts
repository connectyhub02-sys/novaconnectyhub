// Single-line inbound service. No dial, messaging, wallet or Google API is exposed to Chromium.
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
  controlFields,
  type VoiceControl,
} from "@/lib/voice-pilot/line-control";
import { isHumanInterventionActive } from "@/lib/whatsapp/human-intervention";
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
  const read = () => readVoiceControl(db, org.id, line.id);
  const table = () => db.from("voice_line_controls");
  const config = await read();
  if (!config) return fail("not provisioned");
  const phone = config.authorized_phone;
  const voice = async () =>
    (
      await db
        .from("customer_voices")
        .select("provider_voice_id")
        .match({
          organization_id: org.id,
          consent_status: "accepted",
          status: "ready",
          name: "Eliane · v4 Turbo",
        })
        .single()
    ).data?.provider_voice_id;
  const voiceId = await voice();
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
  const name = "ConnectyHub • recepção interna Eliane";
  let agent = "";
  async function remove() {
    if (!agent) return;
    await xi("convai/agents/" + encodeURIComponent(agent), "DELETE");
    agent = "";
    if (existsSync(agentFile)) unlinkSync(agentFile);
    report("Agente do piloto removido");
  }
  const register = async () => {
    if (agent) return;
    await xi("voices/" + encodeURIComponent(voiceId));
    if (existsSync(agentFile)) agent = readFileSync(agentFile, "utf8").trim();
    if (!agent) {
      const result = await xi("convai/agents/create", "POST", {
        name,
        conversation_config: {
          agent: {
            language: "pt",
            first_message:
              "Oi! Aqui é a Eliane, assistente de IA da ConnectyHub. Como posso te ajudar?",
            prompt: {
              llm: "gemini-2.5-flash",
              timezone: "America/Sao_Paulo",
              prompt:
                "Você é Eliane, assistente de IA da ConnectyHub com voz autorizada, em atendimento por telefone. Fale português brasileiro, de forma natural, com frases curtas. Ouça a pessoa, aceite interrupções e responda ao assunto dela. É uma chamada recebida, nunca diga que não pode atender. Se for teste, converse normalmente e responda diretamente. Em suporte, resolva uma dúvida de cada vez, sem qualificação comercial. Se houver interesse comercial, pergunte uma coisa por vez sobre ramo, volume de mensagens e objetivo, sem repetir respostas. Explique somente os recursos pertinentes da ConnectyHub: atendimento integrado pelo WhatsApp, catálogo e pedidos, CRM, automações, agenda com Google Meet e assistência do Max. Não invente preços, promessas, ações, dados de cadastro nem agendamento. Não há ferramentas de envio ou reserva neste teste. Não solicite senhas. Para ações que exigem acesso ao painel, oriente continuar pelo WhatsApp. Não tente se passar por uma pessoa.",
            },
          },
          tts: {
            model_id: "eleven_v4_turbo",
            voice_id: voiceId,
            agent_output_audio_format: "pcm_16000",
          },
          asr: { user_input_audio_format: "pcm_16000" },
          conversation: { max_duration_seconds: config!.max_seconds },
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
        config!.max_seconds
    ) {
      agent = "";
      return fail("settings");
    }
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
    await register();
    let session = "",
      live = false,
      result = "Não atendida",
      seconds = 0,
      lastPulse = 0,
      lastStatus = "",
      lastProgress = Date.now();
    let monitor: ReturnType<typeof setInterval> | undefined;
    let protect: ReturnType<typeof setTimeout> | undefined;
    const valid = (s: VoiceControl | null) =>
      !!s &&
      voiceRoute(s, phone) &&
      !s.muted &&
      !s.session_id &&
      s.remaining > 0 &&
      s.max_seconds === c.max_seconds;
    const claim = async (caller: string, id: string, from: string) => {
      if (session || shutdown || !id || id.length > 160 || !from) return null;
      if (caller && caller !== phone) return null;
      const current = await read();
      if (!current || !valid(current)) return null;
      // Bind the actual inbound call ID to the offer captured for this exact WhatsApp identity.
      let chatId: string | undefined;
      for (let i = 0; i < 14 && !chatId; i++) {
        const event = await db
          .from("conversation_messages")
          .select("conversation_id")
          .match({
            organization_id: org!.id,
            whatsapp_instance_id: line!.id,
            provider_message_id: "call:" + id,
            provider_chat_id: phone + "@s.whatsapp.net",
            direction: "inbound",
            message_type: "call",
          })
          .gte("occurred_at", new Date(Date.now() - 30000).toISOString())
          .maybeSingle();
        chatId = event.data?.conversation_id;
        if (!chatId) await wait(250);
      }
      if (!chatId) {
        report("Oferta sem confirmação de identidade");
        return null;
      }
      const [chat, binding, consent] = await Promise.all([
        db
          .from("conversations")
          .select("metadata")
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
      const unique = randomUUID();
      const r = await table()
        .update({
          remaining: current.remaining - 1,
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
          authorized_phone: phone,
          remaining: current.remaining,
        })
        .is("session_id", null)
        .gt("expires_at", now())
        .select("line_id")
        .maybeSingle();
      if (!r.data) return null;
      session = unique;
      protect = setTimeout(
        () => void browser?.close(),
        (c.max_seconds + 22) * 1000,
      );
      report("Chamada autorizada, atendendo");
      return link;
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
        if (!session && lastStatus === status && Date.now() - lastPulse < 10000)
          return { stop: false, muted: false };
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
        if (status !== lastStatus) report("Motor " + status);
        lastPulse = Date.now();
        lastStatus = status;
        return {
          stop: session
            ? !voiceRoute(state, phone) || state.stop_session === session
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
              : "Sem áudio de resposta";
        report(
          JSON.stringify({
            result,
            seconds,
            turns: outcome.turns,
            received: outcome.received,
            sent: outcome.sent,
          }),
        );
      }
    } finally {
      clearInterval(monitor);
      clearTimeout(protect);
      await browser?.close().catch(() => {});
      browser = undefined;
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
    }
  }
  try {
    while (!shutdown) {
      const s = await read();
      if (
        !s ||
        s.authorized_phone !== phone ||
        Date.parse(s.expires_at) <= Date.now()
      )
        break;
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
      if (!s.remaining) {
        await idleUpdate("exhausted");
        break;
      }
      if (!s.enabled || !s.receive || s.muted) {
        await idleUpdate("paused");
        await wait(6000);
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
