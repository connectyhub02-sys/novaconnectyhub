// Prova da despedida no WhatsApp com o modelo real do agente. Só consulta a IA: não envia mensagem nem grava nada.
import { createServiceClient } from "@/lib/supabase/service";
import { loadGeminiCredentials } from "@/lib/gemini/credentials";
import { endConversationToolDeclaration, mayBeGoodbye } from "@/lib/whatsapp/conversation-ending";
import { callNowToolDeclaration } from "@/lib/voice-pilot/call-request";

const done = "O plano Start custa R$ 197 por mês e já inclui o agente no WhatsApp.", bye = "Por nada! Até mais.", ask = "Você prefere o plano mensal ou anual?";
const cases: Array<[string, string, boolean]> = [
  [done, "show, muito obrigado pela atenção viu", true], [done, "beleza então, bom descanso pra você", true], [done, "Então tá bom, obrigado, tá? Eu vou contratar. Até mais", true],
  [done, "fechou, vou ver aqui e qualquer coisa te chamo", true], [bye, "de nada", true], [bye, "igualmente, fica com Deus", true], [bye, "opa valeu mesmo, tmj", true],
  [done, "tá bom", false], [done, "obrigado, quero contratar agora", false], [done, "legal, me manda o link", false], [ask, "mensal, obrigado", false], [ask, "pode ser", false],
  [bye, "ah, esqueci, quero saber do prazo", false], [done, "obrigado, me explica como funciona a loja", false], [bye, "me liga", false],
];
async function main() {
  const db = createServiceClient(), { apiKey, model } = await loadGeminiCredentials(db) as { apiKey: string; model: string };
  const { data } = await db.from("whatsapp_instances").select("metadata").like("phone_number", "%8233").single();
  const { data: agents } = await db.from("agent_registry").select("prompt,model_id").eq("id", data?.metadata.agent_id).limit(1);
  const used = agents?.[0]?.model_id || model;
  let right = 0;
  for (const [agent, text, expected] of cases) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${used}:generateContent?key=${apiKey}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      systemInstruction: { parts: [{ text: agents?.[0]?.prompt ?? "Você é Eliane, atendente da ConnectyHub." }] },
      contents: [{ role: "user", parts: [{ text: "Quanto custa?" }] }, { role: "model", parts: [{ text: agent }] }, { role: "user", parts: [{ text }] }],
      tools: [{ functionDeclarations: [endConversationToolDeclaration, callNowToolDeclaration] }] }) });
    const j = await r.json();
    const used_ = (j.candidates?.[0]?.content?.parts ?? []).some((p: { functionCall?: { name: string } }) => p.functionCall?.name === "encerrar_conversa") && mayBeGoodbye(text);
    if (!r.ok) console.log(r.status, JSON.stringify(j).slice(0, 200));
    if (used_ === expected) right++;
    console.log(used_ === expected ? "ok  " : "ERRO", used_ ? "encerra" : "segue  ", "|", text);
  }
  console.log(`${right} de ${cases.length} · ${used}`);
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });
