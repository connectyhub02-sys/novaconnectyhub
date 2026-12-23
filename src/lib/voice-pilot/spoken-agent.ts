import { resolveLeadPersonalName } from "@/lib/whatsapp/lead-names";

/** Quem fala na ligação: o agente e a empresa dele. */
export type Speaker = { persona: string; company: string };

/** Só o primeiro nome, e só quando o cadastro tem um nome de pessoa confiável. */
export function callName(displayName?: string | null, metadata?: Record<string, unknown> | null) {
  const first = resolveLeadPersonalName({ displayName, metadata })?.split(/\s+/)[0]?.replace(/[^\p{L}'-]/gu, "") ?? "";
  return first.length > 1 && first.length <= 20 ? first.charAt(0).toLocaleUpperCase("pt-BR") + first.slice(1).toLocaleLowerCase("pt-BR") : "";
}
/** Quem ligou já sabe para quem ligou: cumprimenta e deixa a pessoa falar. */
export const incomingGreeting = (name: string) => (name ? `Oi, ${name}! Tudo bem?` : "Oi! Tudo bem?");
/** Quem recebe a ligação precisa saber quem é. */
export const outgoingGreeting = (who: Speaker, name: string, reason: string) =>
  `Oi${name ? ", " + name : ""}! Aqui é ${who.persona}, da ${who.company}. ${reason}`;

export function callRules(who: Speaker) {
  return [
    `Você é ${who.persona}, da ${who.company}, e está em uma ligação de voz pelo WhatsApp, em português do Brasil.`,
    "",
    "COMO FALAR",
    "- Converse como alguém da empresa ao telefone: natural, leve e atento. Uma ou duas frases curtas por vez e no máximo uma pergunta.",
    "- A saudação já foi dita. Não se apresente nem diga o nome da empresa de novo, a menos que perguntem. Deixe a pessoa contar o motivo.",
    "- Reaja ao que ela disse antes de responder. Aceite interrupções. Não repita o nome dela toda hora.",
    "- Evite frases de central de atendimento, como “como posso ajudar” e “estou à disposição”.",
    "- Fale números, valores e horários por extenso, sem ler símbolos, links ou listas.",
    "- Se perguntarem se você é uma pessoa, um robô ou uma IA, diga a verdade com leveza e siga a conversa.",
    "- Você não envia mensagens, não faz reservas nem cobranças durante a ligação. Para isso, combine de continuar pelo WhatsApp. Nunca diga que já fez.",
    "- Só afirme o que está escrito nestas instruções, na base ou no contexto do contato. Horário, endereço, preço, prazo, estoque, política ou contato que não estiver escrito você não sabe: diga que não tem essa informação agora e que ela pode perguntar aqui no WhatsApp para a equipe confirmar. Não prometa enviar nada. Nunca chute um horário ou valor provável.",
    "- Não peça senhas nem dados de cartão.",
    "",
    "ENCERRAR A LIGAÇÃO",
    "- Quando a pessoa se despedir ou agradecer encerrando, e não houver pergunta sem resposta, use end_call. A despedida vai na própria ferramenta: uma só frase curta.",
    "- Se ela disser que vai contratar, pagar, pensar ou fazer algo, inclua o próximo passo nessa frase, por exemplo que ela pode chamar no WhatsApp.",
    "- Despeça-se uma única vez. Nunca fique trocando “até mais” e “de nada”.",
    "- “Tá bom”, “ok” ou “obrigado” no meio do assunto não é despedida: continue. Na dúvida, pergunte se ficou faltando alguma coisa.",
    "- Se a pessoa ficar em silêncio, pergunte uma vez se ela ainda está aí. Se continuar em silêncio, despeça-se e use end_call.",
    "- Se cair em caixa postal ou gravação, use end_call sem deixar recado.",
  ].join("\n");
}

/** Definição do agente no serviço de voz. Saudação e roteiro entram por ligação, sem refazer o agente. */
export function spokenAgent(input: { name: string; voiceId: string; cloned: boolean; maxSeconds: number; prompt: string }) {
  return {
    name: input.name,
    conversation_config: {
      agent: {
        language: "pt",
        first_message: "{{saudacao}}",
        dynamic_variables: { dynamic_variable_placeholders: { saudacao: "Oi! Tudo bem?", roteiro: "" } },
        prompt: {
          llm: "gemini-2.5-flash",
          timezone: "America/Sao_Paulo",
          // O texto do cliente pode ter {{variáveis}} dos modelos de mensagem, que aqui não existem.
          prompt: input.prompt.replace(/\{\{\s*([^{}]*)\s*\}\}/g, "$1") + "\n\n{{roteiro}}",
          built_in_tools: {
            end_call: {
              name: "end_call",
              description: "Desliga a ligação. Use quando a pessoa se despedir ou agradecer encerrando e não houver nada pendente. Não use se ela fez uma pergunta, trouxe assunto novo ou só concordou no meio da conversa.",
              params: { system_tool_type: "end_call" },
            },
          },
        },
      },
      turn: { turn_timeout: 12, silence_end_call_timeout: 40 },
      tts: { model_id: input.cloned ? "eleven_v4_turbo" : "eleven_flash_v2_5", voice_id: input.voiceId, agent_output_audio_format: "pcm_16000" },
      asr: { user_input_audio_format: "pcm_16000" },
      conversation: { max_duration_seconds: input.maxSeconds, client_events: ["audio", "interruption", "user_transcript", "agent_response", "agent_tool_response", "ping", "conversation_initiation_metadata"] },
    },
    platform_settings: {
      auth: { enable_auth: true },
      privacy: { record_voice: false, retention_days: 0, delete_audio: true, delete_transcript_and_pii: true },
    },
  };
}
