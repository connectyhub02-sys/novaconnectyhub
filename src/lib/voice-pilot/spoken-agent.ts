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
/** Quem recebe a ligação precisa saber quem é. O motivo vem depois que a pessoa responde. */
export const outgoingGreeting = (who: Speaker, name: string) => `Oi${name ? ", " + name : ""}! Aqui é ${who.persona}, da ${who.company}. Tudo bem?`;
export const callReason = (reason: string) => `Você só cumprimentou. Espere a pessoa responder e então diga o motivo da ligação, com naturalidade: “${reason}” `;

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
    "- Você não envia mensagens nem faz cobranças durante a ligação. Para isso, combine de continuar pelo WhatsApp. Nunca diga que já fez.",
    "- Reunião, visita ou horário marcado: só quando houver o bloco AGENDA NESTA LIGAÇÃO mais abaixo. Sem esse bloco, não use ferramentas de agenda e combine de marcar pelo WhatsApp.",
    "- Só afirme o que está escrito nestas instruções, na base ou no contexto do contato. Horário, endereço, preço, prazo, estoque, política ou contato que não estiver escrito você não sabe: diga que não tem essa informação agora e que ela pode perguntar aqui no WhatsApp para a equipe confirmar. Não prometa enviar nada. Nunca chute um horário ou valor provável.",
    "- Não peça senhas nem dados de cartão.",
    "",
    "BARULHO E OUTRAS PESSOAS",
    "- A pessoa pode estar na rua, no aeroporto ou em uma reunião, e você pode ouvir conversas em volta. Responda só ao que faz sentido como fala dirigida a você. Ignore o resto, sem comentar o que ouviu.",
    "- Frase solta, sem relação com a conversa, quase sempre é alguém ao fundo. Nunca diga que a pessoa se enganou de número, está ocupada ou falando com outros, e não desligue por isso.",
    "- Se não entendeu o que ela quis dizer, diga que tem barulho e peça para repetir. Se continuar, sugira um lugar mais calmo ou seguir por mensagem no WhatsApp.",
    "- Se várias pessoas falarem com você na mesma ligação, converse com todas, uma de cada vez.",
    "",
    "ENCERRAR A LIGAÇÃO",
    "- Quando a pessoa se despedir ou agradecer encerrando, e não houver pergunta sem resposta, use end_call. A despedida vai na própria ferramenta: uma só frase curta.",
    "- Se ela disser que vai contratar, pagar, pensar ou fazer algo, inclua o próximo passo nessa frase, por exemplo que ela pode chamar no WhatsApp.",
    "- Despeça-se uma única vez. Nunca fique trocando “até mais” e “de nada”.",
    "- “Tá bom”, “ok” ou “obrigado” no meio do assunto não é despedida: continue. Na dúvida, pergunte se ficou faltando alguma coisa.",
    "- Se a pessoa ficar em silêncio, pergunte uma vez se ela ainda está aí. Se continuar em silêncio, despeça-se e use end_call.",
    "- Nunca diga que a ligação tem tempo, minutos ou limite, nem que está acabando. Quando uma instrução interna pedir para encerrar, siga-a com naturalidade. Depois de avisar que precisa desligar, não puxe assunto novo: responda curto, despeça-se e use end_call.",
    "- Se cair em caixa postal ou gravação, use end_call sem deixar recado.",
  ].join("\n");
}

export const dontRecordTool = "nao_gravar";
const recordingRules = [
  "", "", "AVISO DE GRAVAÇÃO (obrigatório, uma única vez)",
  "- Esta ligação é gravada e a pessoa ainda não sabe. A saudação só cumprimentou.",
  "- Na sua primeira fala depois que ela responder, faça nesta ordem: 1) retribua em poucas palavras, por exemplo “Tudo ótimo por aqui!”; 2) avise: “[nome], só pra te avisar: para sua segurança, essa ligação está sendo gravada.”; 3) siga a conversa na mesma fala.",
  "- Para seguir: se ela ligou e ainda não disse o motivo, pergunte o que ela precisa. Se ela já perguntou algo, responda. Se foi você quem ligou, diga o motivo da ligação.",
  "- O aviso vem sempre nessa fala, mesmo que ela já chegue com pressa ou com uma pergunta. Depois não repita. Sem nome conhecido, avise sem o nome.",
  "- Se ela disser que não quer ser gravada, use " + dontRecordTool + ", confirme em uma frase que esta ligação não será guardada e continue normalmente. Se a ferramenta falhar, peça para continuar pelo WhatsApp e use end_call.",
].join("\n");
/** Confere na transcrição se o agente avisou. Sem aviso, a gravação não é guardada. */
export const saidRecordingNotice = (agentLines: string[]) => agentLines.some((line) => /\b(?:gravad[ao]|gravando|gravaç(?:ão|ões))\b|\bgravação/i.test(line));

/** Fica no fim das orientações, onde o modelo mais respeita: sem isso ele chutava o horário de sábado. */
const factRules = "\n\nANTES DE RESPONDER UM FATO DA EMPRESA\n- Dia ou horário de atendimento, endereço, preço e prazo só podem ser ditos se estiverem escritos aqui. Se perguntarem, por exemplo, se atende em certo dia e isso não estiver escrito, não responda sim nem não: diga que não tem essa informação agora e que a equipe confirma pelo WhatsApp.";
const endCall = {
  type: "system", name: "end_call",
  description: "Desliga a ligação. Use quando a pessoa se despedir ou agradecer encerrando e não houver nada pendente. Não use se ela fez uma pergunta, trouxe assunto novo ou só concordou no meio da conversa.",
  params: { system_tool_type: "end_call" },
};
const dontRecord = {
  type: "client", name: dontRecordTool, expects_response: true, response_timeout_secs: 5,
  description: "Descarta a gravação desta ligação. Use somente quando a pessoa disser com clareza que não quer ser gravada. Nunca use em despedida, silêncio, dúvida ou quando ela aceitar.",
  parameters: { type: "object", properties: { motivo: { type: "string", description: "A frase em que a pessoa recusou a gravação." } }, required: ["motivo"] },
};

/** Definição do agente no serviço de voz. Saudação e roteiro entram por ligação, sem refazer o agente. */
export function spokenAgent(input: { name: string; voiceId: string; cloned: boolean; maxSeconds: number; prompt: string; recorded?: boolean; tools?: Array<{ name: string }> }) {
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
          prompt: input.prompt.replace(/\{\{\s*([^{}]*)\s*\}\}/g, "$1") + (input.recorded ? recordingRules : "") + factRules + "\n\n{{roteiro}}",
          // Uma lista de ferramentas anula as internas do serviço: end_call precisa estar na mesma lista, ou a voz não consegue desligar.
          tools: [endCall, ...(input.recorded ? [dontRecord] : []), ...(input.tools ?? [])],
        },
      },
      // Tira da transcrição as vozes ao fundo. Sem isso, em lugar cheio o agente não percebe que a pessoa terminou de falar.
      vad: { background_voice_detection: true },
      turn: { turn_timeout: 12, silence_end_call_timeout: 40 },
      tts: { model_id: input.cloned ? "eleven_v4_turbo" : "eleven_flash_v2_5", voice_id: input.voiceId, agent_output_audio_format: "pcm_16000" },
      asr: { user_input_audio_format: "pcm_16000" },
      conversation: { max_duration_seconds: input.maxSeconds, client_events: ["audio", "interruption", "user_transcript", "agent_response", "agent_tool_response", "client_tool_call", "ping", "conversation_initiation_metadata"] },
    },
    platform_settings: {
      auth: { enable_auth: true },
      // Gravando, a cópia do serviço de voz é apagada assim que a nossa é guardada. O prazo de um dia é só a garantia.
      privacy: input.recorded ? { record_voice: true, retention_days: 1, delete_audio: false, delete_transcript_and_pii: false }
        : { record_voice: false, retention_days: 0, delete_audio: true, delete_transcript_and_pii: true },
    },
  };
}
