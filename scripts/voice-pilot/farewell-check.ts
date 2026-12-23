// Prova da despedida com a IA de voz real, só por texto. Não usa WhatsApp e não liga para ninguém.
import { createServiceClient } from "@/lib/supabase/service";
import { loadElevenLabsCredentials } from "@/lib/elevenlabs/credentials";
import { callRules, incomingGreeting, spokenAgent } from "@/lib/voice-pilot/spoken-agent";

const scenarios: Record<string, string[]> = {
  "despedida simples": ["Oi, tudo certo. Só queria saber se vocês atendem por WhatsApp.", "Ah legal. Então tá bom, obrigado, tá? Até mais."],
  "vai contratar": ["Quanto custa o plano mais barato?", "Beleza, eu vou contratar. Obrigado, tchau tchau."],
  "frase fora do comum": ["Me explica rapidinho o que vocês fazem.", "Show, era isso. Bom descanso aí pra você, viu."],
  "obrigado no meio": ["Oi, queria tirar umas dúvidas.", "Tá bom, obrigado. E como eu crio um agente?"],
  "silêncio": ["Oi, queria saber dos horários."],
  "não inventa": ["Qual o horário de atendimento de vocês?", "E qual o endereço da loja?"],
  "concorda e segue": ["Vocês têm loja também?", "Ah tá, ok."],
};
async function main() {
  const db = createServiceClient();
  const { apiKey } = await loadElevenLabsCredentials(db);
  const voice = process.argv[2];
  const xi = async (path: string, method = "GET", body?: unknown) => {
    const r = await fetch("https://api.elevenlabs.io/v1/" + path, { method, headers: { "xi-api-key": apiKey, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    if (!r.ok) throw Error(path.split("?")[0] + " " + r.status + " " + text.slice(0, 500));
    return text ? JSON.parse(text) : {};
  };
  const { agent_id } = await xi("convai/agents/create", "POST", spokenAgent({ name: "ConnectyHub • prova de despedida", voiceId: voice, cloned: process.argv[3] !== "publica", maxSeconds: 120,
    prompt: callRules({ persona: "Eliane", company: "ConnectyHub" }) + "\n\nPlanos: Start R$ 197 por mês. A ConnectyHub cria agentes de IA que atendem no WhatsApp e tem loja integrada. Para criar um agente: menu Agentes, botão Novo agente." }));
  try {
    for (const [title, lines] of Object.entries(scenarios)) {
      if (process.argv[4] && title !== process.argv[4]) continue;
      const { signed_url } = await xi("convai/conversation/get-signed-url?agent_id=" + agent_id);
      await new Promise<void>((done) => {
        const ws = new WebSocket(signed_url), t0 = Date.now(), left = [...lines];
        let audio = 0, last = 0, next: ReturnType<typeof setTimeout> | undefined;
        const at = () => ((Date.now() - t0) / 1000).toFixed(1) + "s";
        const finish = setTimeout(() => { console.log("  " + at() + " segue na linha (não desligou)"); ws.close(); }, title === "silêncio" ? 75000 : 32000);
        const say = () => { const text = left.shift(); if (!text) return; console.log("  " + at() + " PESSOA: " + text); ws.send(JSON.stringify({ type: "user_message", text })); };
        console.log("== " + title);
        const mute = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ user_audio_chunk: Buffer.alloc(3200).toString("base64") })); }, 100);
        ws.onopen = () => ws.send(JSON.stringify({ type: "conversation_initiation_client_data", dynamic_variables: { saudacao: incomingGreeting("Magno"), roteiro: "" } }));
        ws.onmessage = ({ data }) => {
          const m = JSON.parse(String(data));
          if (m.type === "ping") ws.send(JSON.stringify({ type: "pong", event_id: m.ping_event.event_id }));
          else if (m.type === "audio") { audio += m.audio_event.audio_base_64.length * 0.75 / 32000; last = Date.now(); clearTimeout(next); next = setTimeout(say, 2500); }
          else if (m.type === "agent_response") console.log("  " + at() + " AGENTE: " + m.agent_response_event.agent_response);
          else if (m.type !== "conversation_initiation_metadata") console.log("  " + at() + " [" + m.type + "] " + JSON.stringify(m).slice(0, 260));
        };
        ws.onclose = (e) => { clearInterval(mute); clearTimeout(finish); clearTimeout(next); console.log(`  ${at()} FIM código ${e.code} ${e.reason} | áudio recebido ${audio.toFixed(1)}s, último trecho ${((Date.now() - last) / 1000).toFixed(1)}s antes`); done(); };
        ws.onerror = () => console.log("  erro de conexão");
      });
    }
  } finally { await xi("convai/agents/" + agent_id, "DELETE"); console.log("agente de prova removido"); }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
