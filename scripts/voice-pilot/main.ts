import { createServiceClient } from "@/lib/supabase/service";
import { callOrkesio, loadOrkesioInbox } from "@/lib/orkesio/client";
import { loadElevenLabsCredentials } from "@/lib/elevenlabs/credentials";
import {requestPermission} from "./permission";
import { launch } from "./browser";
import { sessionFor } from "./agenda";
import { testVision } from "./vision";
import {
  numbersBR,
  resolveContact,
  type Address,
} from "@/lib/voice-pilot/identity";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const env = process.env;
async function pilot() {
  const mode = process.argv[2] ?? "loopback";
  const unavailable = async () => {
    throw Error("indisponível");
  };
  if (mode === "loopback") {
    console.log(await launch(mode, "", 5, unavailable, unavailable));
    return;
  }
  const db = createServiceClient();
  const { data: org } = await db
    .from("organizations")
    .select("id")
    .eq("slug", "connectyhub-platform-whatsapp")
    .eq("plan_code", "internal")
    .eq("status", "active")
    .single();
  if (!org || !/^\d{4}$/.test(env.CH_TEST_LINE_END ?? ""))
    throw Error("head-office");
  const { data: instance } = await db
    .from("whatsapp_instances")
    .select("id,phone_number")
    .eq("organization_id", org.id)
    .eq("status", "connected")
    .like("phone_number", "%" + env.CH_TEST_LINE_END)
    .single();
  const { data: voice } = await db
    .from("customer_voices")
    .select("provider_voice_id")
    .eq("organization_id", org.id)
    .eq("consent_status", "accepted")
    .eq("status", "ready")
    .eq("name", env.CH_TEST_VOICE)
    .single();
  if (!instance || !voice?.provider_voice_id) throw Error("registration");
  const inbox = await loadOrkesioInbox(db, instance.id, org.id);
  const { apiKey } = await loadElevenLabsCredentials(db);
  const xi = async (path: string, init: RequestInit = {}) =>
    fetch("https://api.elevenlabs.io/v1/" + path, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
    });
  const check = await xi(
    "voices/" + encodeURIComponent(voice.provider_voice_id),
  );
  if (mode === "receipts") {
    const r = await xi("convai/conversations?page_size=20");
    const page = await r.json();
    if (!r.ok) throw Error("recibos indisponíveis");
    const ours = page.conversations.filter(
      (c: { agent_name: string }) =>
        c.agent_name === "ConnectyHub • homologação interna temporária",
    );
    console.log("Recibos identificados do piloto", ours.length);
    for (const c of ours) {
      const detail = await (
        await xi(
          "convai/conversations/" + encodeURIComponent(c.conversation_id),
        )
      ).json();
      console.log({
        seconds: c.call_duration_secs,
        status: c.status,
        costUSD: detail.metadata?.cost_fiat ?? null,
        credits: detail.metadata?.cost ?? null,
      });
    }
    return;
  }
  const agents = await xi("convai/agents?page_size=1");
  console.log(
    "Cadastro e consentimento OK. ElevenLabs voz",
    check.status,
    "agentes",
    agents.status,
  );
  const engines = await callOrkesio<{ items: unknown[] }>(inbox, {
    path: "/calls/agents",
  });
  if (!check.ok || !agents.ok || !engines.items || engines.items.length > 0)
    throw Error("confira linha, motores e permissões");
  const temporary = async () => {
    const response = await callOrkesio<{ token: string }>(inbox, {
      path: "/calls/token",
      method: "POST",
      body: { ttl_seconds: 120 },
    });
    if (!response.token || !inbox.baseUrl.startsWith("https://"))
      throw Error("token");
    return (
      inbox.baseUrl.replace(/^https/, "wss") +
      "/calls/agent?token=" +
      encodeURIComponent(response.token)
    );
  };
  if (mode === "transport") {
    console.log(await launch(mode, "", 5, temporary, unavailable));
    return;
  }
  let number = env.CH_TEST_DESTINATION ?? "";
  if (mode === "inspect") {
    const check = await callOrkesio<
      Array<{ jid: string; isInWhatsapp: boolean; lid: string }>
    >(inbox, {
      path: "/chat/check",
      method: "POST",
      body: { numbers: [number] },
    });
    const list = await callOrkesio<{
      messages: {
        direction: string;
        chat_id: string;
        sent_at: string;
        result: string;
      }[];
    }>(inbox, { path: "/messages", query: { category: "call", limit: 20 } });
    const candidate = check[0]?.jid?.split("@")[0];
    console.log(
      "Contato",
      Object.keys(check[0] ?? {}),
      check[0]?.isInWhatsapp,
      "Tamanho",
      candidate?.length,
      "confere",
      candidate === number,
      "variante BR",
      candidate === number.slice(0, 4) + number.slice(5),
    );
    if (/^55\d{2}9\d{8}$/.test(number)) {
      const v = number.slice(0, 4) + number.slice(5);
      const [alternate] = await callOrkesio<typeof check>(inbox, {
        path: "/chat/check",
        method: "POST",
        body: { numbers: [v] },
      });
      console.log(
        "Mesmo destino WhatsApp?",
        !!alternate?.lid && alternate.lid === check[0]?.lid,
        "sem nono reconhecido",
        alternate?.isInWhatsapp,
        alternate?.jid?.split("@")[0] === v,
      );
    }
    console.log(
      "Chamadas recentes de saída",
      list.messages
        .filter(
          (m) =>
            m.direction === "out" &&
            Date.now() - Date.parse(m.sent_at) < 600000,
        )
        .map((m) => [
          m.result,
          m.chat_id?.split("@")[0].endsWith(number.slice(-8)),
        ]),
    );
    return;
  }
  const seconds = mode === "preview" ? 15 : Number(env.CH_TEST_MAX_SECONDS);
  if (
    !["dial", "receive", "video", "preview"].includes(mode) ||
    !/^55\d{10,11}$/.test(number) ||
    !Number.isInteger(seconds) ||
    seconds < 10 ||
    seconds > 120 ||
    number === instance.phone_number ||
    env.CH_TEST_ACCEPT !== "internal-consented"
  )
    throw Error("autorização");
  if (
    (mode === "receive" || mode === "video") &&
    env.CH_TEST_DEDICATED !== "isolated-line"
  )
    throw Error("Recepção exige linha exclusiva para testes");
  if (mode === "video" && env.CH_TEST_VISION !== "synthetic-consented")
    throw Error("Verifique a autorização para a tela de teste");
  const candidates = numbersBR(number);
  if (
    !candidates.length ||
    candidates.some((n) => numbersBR(instance.phone_number).includes(n))
  )
    throw Error("número inválido");
  const addresses = await callOrkesio<Address[]>(inbox, {
    path: "/chat/check",
    method: "POST",
    body: { numbers: candidates },
  });
  const resolved = resolveContact(
    number,
    addresses,
    env.CH_CONFIRMED_JID_NUMBER,
  );
  if (
    !resolved ||
    (resolved !== number && env.CH_CONFIRMED_JID_NUMBER !== resolved)
  )
    throw Error("Confirme o cadastro exato com o titular antes da discagem");
  number = resolved;
  let live = false;
  const agenda =
    ["dial", "receive"].includes(mode) &&
    ["read", "book-confirmed"].includes(env.CH_TEST_AGENDA ?? "")
      ? await sessionFor(
          db,
          org.id,
          instance.id,
          number,
          () => live,
          env.CH_TEST_AGENDA === "book-confirmed",
        )
      : null;
  const permission=mode==="dial"?await requestPermission(db,org.id,instance.id,number,env.CH_TEST_BOOKING_ID,undefined,{persona:"Eliane",company:"ConnectyHub"}):null;
  const prompt =
    (permission?permission.brief.prompt+" ":"") +
    "Piloto interno da ConnectyHub em português brasileiro. Identifique-se como assistente de IA com voz autorizada. Não se passe por uma pessoa. Respostas curtas, aceite interrupções. Pode explicar atendimento integrado pelo WhatsApp, CRM, automações, agendamento com Meet e apoio do Max. Não invente preços nem ações. Não prometa envio nem pagamento sem recibo. " +
    (agenda
      ? "Consulte a agenda pelas ferramentas. Antes de reservar confirme em voz alta o horário e aguarde o sim do contato. Não ofereça ferramentas que não estejam disponíveis. " +
        agenda.context
      : "Ensaio sem acesso a cadastros, ações ou mensagens. Não confirme reservas. ") +
    (mode === "video"
      ? "Suporte somente sobre a tela de teste. Não peça senhas. Ajude com uma orientação simples por vez a partir de observações recentes."
      : "");
  const agent = await xi("convai/agents/create", {
    method: "POST",
    body: JSON.stringify({
      name: "ConnectyHub • homologação interna temporária",
      conversation_config: {
        agent: {
          language: "pt",
          first_message:permission?.brief.first??
            "Olá! Sou a assistente de inteligência artificial da ConnectyHub, com voz autorizada. Estamos testando o atendimento. Como está chegando o áudio?",
          prompt: {
            llm: "gemini-2.5-flash",
            timezone: "America/Sao_Paulo",
            prompt,
            ...(agenda ? { tools: agenda.tools } : {}),
          },
        },
        tts: {
          model_id: "eleven_v4_turbo",
          voice_id: voice.provider_voice_id,
          agent_output_audio_format: "pcm_16000",
        },
        asr: { user_input_audio_format: "pcm_16000" },
        conversation: { max_duration_seconds: Math.max(60, seconds) },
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
    }),
  });
  const body = await agent.json();
  if (!agent.ok || !body.agent_id)
    throw Error(
      "Eleven " +
        agent.status +
        " " +
        (Array.isArray(body.detail)
          ? body.detail.map((x: { msg: string }) => x.msg).join(",")
          : (body.detail?.message ?? "falha")),
    );
  const id = encodeURIComponent(body.agent_id);
  try {
    const cfg = await (await xi("convai/agents/" + id)).json();
    if (
      !cfg.platform_settings?.auth?.enable_auth ||
      cfg.platform_settings?.privacy?.record_voice !== false ||
      cfg.conversation_config?.tts?.voice_id !== voice.provider_voice_id
    )
      throw Error("voz ou privacidade");
    const signed = async () => {
      const r = await xi("convai/conversation/get-signed-url?agent_id=" + id);
      const link = (await r.json()).signed_url;
      if (!r.ok || !link) throw Error("url assinada");
      if (mode === "dial") {
        const key = createHash("sha256")
          .update(
            instance.id +
              [...candidates].sort()[0] +
              new Date().toISOString().slice(0, 10),
          )
          .digest("hex");
        writeFileSync(
          "tmp/voice-pilot/" + key + ".attempt",
          Date.now().toString(),
          { flag: "wx" },
        );
      }
      return link;
    };
    const result = await launch(mode, number, seconds, temporary, signed, {
      active: (value) => {
        live = value;
      },
      authorize:permission?.claim,
      action: agenda?.invoke,
      analyze: mode === "video" ? testVision(db) : undefined,
    });
    console.log(result);
    if (!result.ok) process.exitCode = 1;
  } finally {
    const removed = await xi("convai/agents/" + id, { method: "DELETE" });
    console.log("Retirada do agente temporário", removed.status);
  }
}
pilot().catch((error) => {
  console.error(
    "Piloto interrompido",
    error.name,
    error.status,
    String(error.message)
      .replace(/https?:\S+|[A-Za-z0-9_-]{18,}|\d{5,}/g, "…")
      .slice(0, 110),
  );
  process.exitCode = 1;
});
