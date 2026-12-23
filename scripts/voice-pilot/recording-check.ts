// Prova da gravação com os serviços reais, sem ligar nem mandar mensagem: conversa por texto com a voz,
// guarda no armazenamento, abre, e apaga tudo. As tabelas são de memória; só as credenciais vêm do banco.
import { createServiceClient } from "@/lib/supabase/service";
import { loadElevenLabsCredentials } from "@/lib/elevenlabs/credentials";
import { callRules, incomingGreeting, spokenAgent } from "@/lib/voice-pilot/spoken-agent";
import { standardVoices } from "@/lib/voice-pilot/call-voice";
import { openRecording, processRecordings, removeRecording } from "@/lib/voice-pilot/recordings";
import { commerceDatabase } from "../../tests/helpers/commerce-database";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const real = createServiceClient();
  const memory = commerceDatabase({ voice_call_recordings: [], intelligence_events: [] });
  const db = { from: (t: string) => (t === "integration_credentials" ? real : (memory.client as unknown as typeof real)).from(t) } as typeof real;
  const { apiKey } = await loadElevenLabsCredentials(real);
  const xi = async (path: string, method = "GET", body?: unknown) => {
    const r = await fetch("https://api.elevenlabs.io/v1/" + path, { method, headers: { "xi-api-key": apiKey, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    if (!r.ok) throw Error(path.split("/")[1] + " " + r.status);
    return text ? JSON.parse(text) : {};
  };
  const talk = async (agent: string, lines: string[]) => {
    const { signed_url } = await xi("convai/conversation/get-signed-url?agent_id=" + agent);
    let id = "", refused = false;
    await new Promise<void>((done) => {
      const ws = new WebSocket(signed_url);
      let quiet: ReturnType<typeof setTimeout>;
      const mic = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ user_audio_chunk: Buffer.alloc(3200).toString("base64") })), 100);
      ws.onopen = () => ws.send(JSON.stringify({ type: "conversation_initiation_client_data", dynamic_variables: { saudacao: incomingGreeting("Magno", true), roteiro: "" } }));
      ws.onmessage = ({ data }) => {
        const e = JSON.parse(String(data));
        if (e.type === "ping") ws.send(JSON.stringify({ type: "pong", event_id: e.ping_event.event_id }));
        if (e.type === "conversation_initiation_metadata") id = e.conversation_initiation_metadata_event.conversation_id;
        if (e.type === "agent_response") console.log("Agente:", e.agent_response_event.agent_response);
        if (e.type === "client_tool_call") { refused = e.client_tool_call.tool_name === "nao_gravar"; ws.send(JSON.stringify({ type: "client_tool_result", tool_call_id: e.client_tool_call.tool_call_id, result: '{"ok":true}', is_error: false })); }
        if (e.type === "audio") { clearTimeout(quiet); quiet = setTimeout(() => { const text = lines.shift(); if (text) { console.log("Pessoa:", text); ws.send(JSON.stringify({ type: "user_message", text })); } }, 4500); }
      };
      ws.onclose = () => { clearInterval(mic); done(); };
      setTimeout(() => ws.close(), 55000);
    });
    return { id, refused };
  };
  const { agent_id } = await xi("convai/agents/create", "POST", spokenAgent({ name: "ConnectyHub • prova de gravação", voiceId: standardVoices.female, cloned: false, maxSeconds: 60, prompt: callRules({ persona: "Eliane", company: "ConnectyHub" }), recorded: true }));
  try {
    const kept = await talk(agent_id, ["Quero conhecer o plano Pro, amanhã eu te mando mensagem para fechar.", "Era só isso, obrigado, tchau."]);
    const no = await talk(agent_id, ["Não quero que grave não.", "Beleza, depois eu chamo, tchau."]);
    console.log("aceitou sem recusa indevida:", !kept.refused, "| recusa entendida:", no.refused);
    const row = (id: string, conversation: string, status: string) => ({ id, organization_id: "prova", line_id: "prova", lead_id: "prova", provider_conversation_id: conversation, status, object_key: null, tries: 0, created_at: new Date(Date.now() - 60000).toISOString(), expires_at: new Date(Date.now() + 9e6).toISOString() });
    const rows = memory.tables.voice_call_recordings;
    rows.push(row("prova-1", kept.id, "pending"), row("prova-2", no.id, no.refused ? "refused" : "pending"));
    await wait(50000);
    for (let i = 0; i < 6 && rows.some((r) => ["pending", "refused"].includes(String(r.status))); i++) { await processRecordings(db); await wait(5000); }
    console.log(rows.map((r) => [r.status, r.tries, (r.transcript as unknown[] | null)?.length ?? 0, r.summary]));
    const key = String(rows[0].object_key), audio = await openRecording(db, key);
    console.log("áudio aberto:", audio.length, "bytes, mp3:", audio.subarray(0, 3).toString() === "ID3" || audio[0] === 0xff);
    for (const c of [kept.id, no.id]) console.log("cópia no serviço de voz:", await xi("convai/conversations/" + c).then(() => "AINDA EXISTE", (e) => e.message));
    await removeRecording(db, "prova-1", "discarded");
    console.log("depois de apagar:", await openRecording(db, key).then(() => "AINDA EXISTE", () => "apagado"), rows[0].status);
  } finally {
    const tools = await xi("convai/agents/" + agent_id).then((a) => a.conversation_config?.agent?.prompt?.tool_ids ?? [], () => []);
    await xi("convai/agents/" + agent_id, "DELETE");
    for (const id of tools) await xi("convai/tools/" + id, "DELETE");
    console.log("ferramentas removidas:", tools.length);
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : "falha"); process.exitCode = 1; });
