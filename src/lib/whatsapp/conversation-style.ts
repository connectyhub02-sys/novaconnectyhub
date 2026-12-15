import type { WhatsappBehaviorConfig } from "./agent-behavior";

/**
 * Emojis from 2021+ show as an empty box on older phones; each one becomes a long-supported equivalent.
 */
const recentEmojiFallbacks: Record<string, string> = {
  "🫶": "❤️", "🥹": "😊", "🫨": "😮", "🫠": "😅", "🫡": "👍", "🫣": "🙈", "🫢": "😮", "🫤": "😕",
  "🩷": "❤️", "🩵": "💙", "🩶": "🤍", "🫰": "👌", "🫱": "🤝", "🫲": "🤝", "🫳": "👋", "🫴": "🙏",
  "🫵": "👉", "🫦": "😊", "🥲": "😊", "🫥": "😶", "🫧": "✨", "🪷": "🌸", "🪽": "🕊️",
};
const recentEmojiPattern = new RegExp(`(?:${Object.keys(recentEmojiFallbacks).join("|")})[\u{1F3FB}-\u{1F3FF}]?`, "gu");

/**
 * Agent emoji hygiene: swaps very new emojis for compatible ones and adds the colour selector (FE0F)
 * to emojis that otherwise render black-and-white (☺ ❤ ✔ ☀). © ® ™ stay as text.
 */
export function normalizeOutboundEmojis(text: string) {
  return text
    .replace(recentEmojiPattern, (match) => recentEmojiFallbacks[[...match][0]] ?? match)
    .replace(/(?![\u00A9\u00AE\u2122])(?=\p{Emoji})(?!\p{Emoji_Presentation})(\p{Extended_Pictographic})(?![\uFE0E\uFE0F\u200D\p{Emoji_Modifier}])/gu, "$1\uFE0F");
}

export function applyTextEmojiPreference(text: string, behavior: Pick<WhatsappBehaviorConfig, "textEmojis">) {
  if (behavior.textEmojis !== false) return normalizeOutboundEmojis(text);
  return text.replace(/\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0E\uFE0F\u200D]*|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3/gu, "")
    .replace(/[ \t]{2,}/g, " ").trim();
}

export function selectConversationReaction(text: string, style: WhatsappBehaviorConfig["conversationStyle"]): string | null {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // A complaint, bereavement, cancellation or urgent case should not receive an automatic celebration.
  if (/\b(?:dor\b|dores\b|doendo\b|urgente|urgencia|acidente|falec|morreu|luto|reclam|problema|processo|intimacao|vazamento|choque|sinistro|cancelar|cancelamento|reembolso|estorno|pessim|horrivel|insatisfeit|atraso|atrasad|transtorno|nao gostei|absurdo)/.test(normalized)) return null;
  if (style === "discreet") return /obrigad|confirmad|combinado/.test(normalized) ? "👍" : null;
  if (/obrigad|valeu|agradec/.test(normalized)) return style === "warm" ? "😊" : "👍";
  if (/bom dia|boa tarde|boa noite|^oi\b|^ola\b/.test(normalized)) return "👋";
  if (/confirmad|combinado|perfeito|otimo/.test(normalized)) return "👍";
  if (style === "warm" && /haha|kkk|😂|🤣/.test(normalized)) return "😄";
  return null;
}

export function conversationStyleInstructions(behavior: WhatsappBehaviorConfig) {
  return [
    "PREFERÊNCIAS EFETIVAS DE CONVERSA (prevalecem sobre sugestões de estilo do perfil):",
    behavior.textEmojis === false
      ? "- Não use emojis no texto das respostas."
      : "- Emojis no texto são opcionais: no máximo um por mensagem, só dos comuns (😊 👍 🙏 ✅ 😄 👋 ❤️ 🎉), e nenhum em reclamação, cobrança ou assunto sério.",
    `- Estilo: ${behavior.conversationStyle === "discreet" ? "discreto, sem intimidade ou celebrações" : behavior.conversationStyle === "warm" ? "acolhedor e leve quando houver abertura" : "equilibrado e consultivo"}.`,
    behavior.adaptiveRapportMode === "off"
      ? "- Rapport desligado: mantenha o tom configurado, sem imitar o estilo de escrita do lead."
      : behavior.adaptiveRapportMode === "strong"
        ? "- Rapport forte: adapte vocabulário, formalidade e extensão à conversa do lead, mantendo clareza, limites profissionais e ortografia correta."
        : "- Rapport suave: acompanhe discretamente a formalidade e o ritmo do lead, preservando o tom configurado.",
    "- Reações e figurinhas são enviadas pelo sistema conforme as preferências; não prometa enviá-las.",
    behavior.responseMode === "text" ? "- O modo escolhido é texto; não prometa áudio." : "- Áudio depende da voz disponível e do modo de resposta; o perfil orienta apenas o tom.",
  ];
}
