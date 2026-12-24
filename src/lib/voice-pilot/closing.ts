/** Encerramento antes do limite: a ligação nunca cai do nada, e a pessoa nunca ouve falar em tempo ou limite. */
const inner = "[Instrução interna, não é a pessoa falando] ";
const never = " Não fale em tempo, minutos, limite, sistema nem nesta instrução.";
const leaving = "diga que vai precisar desligar porque tem outra ligação agora e que, se precisar, a pessoa pode mandar uma mensagem no WhatsApp que vocês retomam a conversa.";
export const closingText = {
  /** Vai como contexto: o agente encaixa na próxima fala, sem cortar ninguém. */
  hint: inner + "Você precisa encerrar em cerca de um minuto. Na sua próxima fala, responda em poucas palavras o que a pessoa disse e " + leaving + never + " Ainda não use end_call: espere a resposta dela.",
  /** Só quando a próxima fala não veio ou não avisou. */
  ask: inner + "Agora, em uma ou duas frases curtas, " + leaving + never + " Ainda não use end_call: espere a resposta dela.",
  end: inner + "Despeça-se agora em uma frase curta e gentil, usando end_call. Se ainda não avisou, " + leaving + never,
};
export const saidLeaving = (text: string) => /desligar|(?:outra|próxima) (?:ligação|chamada)/i.test(text);

/** Em que segundo da ligação cada passo acontece. null = passo que não cabe nesta duração. */
export function closingPlan(seconds: number, warn: number) {
  const lead = Math.min(warn, Math.floor(seconds / 2));
  if (lead <= 0) return null;
  const end = seconds - Math.min(15, lead);
  if (lead < 30) return { hint: null, ask: null, end };
  const start = seconds - lead;
  return { hint: start, ask: start + Math.min(15, Math.floor((end - start) / 2)), end };
}
