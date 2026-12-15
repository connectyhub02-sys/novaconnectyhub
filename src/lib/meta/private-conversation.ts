import type { WhatsappBehaviorConfig } from "../whatsapp/agent-behavior";

type ChatItem = { direction: string; text_content?: string | null };

export function privateConversationInstructions(
  newestFirst: ChatItem[], incoming: string, behavior: WhatsappBehaviorConfig,
) {
  const firstReply = newestFirst.findIndex(row => row.direction === "outbound");
  const batch = firstReply < 0 ? newestFirst : newestFirst.slice(0, firstReply);
  const text = batch.length ? batch.map(row => row.text_content || "anexo").join(" ") : incoming;
  const greeting = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const greetingOnly = /^(?:(?:oi+|ola+|opa|eai|e ai|hey|hello|hi|salve|bom dia|boa tarde|boa noite|tudo bem|tudo bom|td bem|tudo certo|blz|beleza|como vai|como voce esta)\s*)+$/.test(greeting);
  return {
    greetingOnly,
    instruction: [
      "Responda ao conjunto das últimas mensagens do contato em uma única sequência. Leia as respostas anteriores antes de escrever. Não repita a apresentação, as perguntas já respondidas ou um discurso de vendas.",
      behavior.conversationStyle === "warm" ? "Use um tom caloroso, próximo e espontâneo." :
        behavior.conversationStyle === "discreet" ? "Use um tom discreto e direto." : "Use um tom cordial e direto.",
      behavior.humanizedLanguage && behavior.adaptiveRapportMode !== "off"
        ? "Acompanhe a informalidade e o ritmo da pessoa. Responda primeiro ao que ela perguntou e faça no máximo uma pergunta por vez." : "",
      behavior.textEmojis ? "Use emojis com moderação, se combinarem com a conversa." : "Não use emojis.",
      "Se houver nome pessoal confiável, use o primeiro nome quando soar natural. Não use nomes de empresas, apelidos técnicos ou identificadores como nomes pessoais.",
      behavior.splitMessages ? "Uma ideia por balão. Separe blocos curtos com uma linha em branco real. Não numere os balões." : "",
      greetingOnly ? [
        "O CLIENTE SÓ CUMPRIMENTOU. Neste turno, dê prioridade a uma saudação breve. Responda ao 'tudo bem' quando houver.",
        firstReply < 0 ? "Se fizer sentido, apresente-se só pelo primeiro nome." : "Vocês já conversaram, continue sem se apresentar de novo.",
        "Convide a pessoa a dizer como pode ajudar. Não qualifique, não pergunte sobre objetivos, não fale de estoque, serviços, produtos, preços ou links.",
        behavior.splitMessages ? "Escreva o cumprimento e a pergunta aberta em dois balões curtos separados por linha em branco." : "",
      ].join(" ") : "",
    ].filter(Boolean).join("\n"),
  };
}

// Preserve links, lists and the full approved text. A long tail stays in the last bubble.
export function privateReplyParts(text: string, split: boolean) {
  if (!split) return [text];
  const parts = text.split(/\r?\n\s*\r?\n/).map(part => part.trim()).filter(Boolean);
  if (parts.length === 1 && !text.includes("\n")) {
    const lastQuestion = text.match(/^(.{2,}[.!?])\s+([^.!?]{4,}\?)$/u);
    if (lastQuestion) return [lastQuestion[1], lastQuestion[2]];
  }
  return parts.length <= 4 ? parts : [...parts.slice(0, 3), parts.slice(3).join("\n\n")];
}

export function typingDelayMs(text: string) {
  return Math.min(4500, 750 + Array.from(text).length * 35);
}
