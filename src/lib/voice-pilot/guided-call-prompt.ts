/** O recado é o assunto. Ele não muda as regras de fala, nem libera o que a agente não pode prometer. */
export function guidedPrompt(guidance: string, text: string) {
  return "Foi a equipe da sua empresa que pediu esta ligação; a pessoa não pediu e pode não estar esperando. Você só cumprimentou. Espere ela responder e pergunte se pode falar um minuto. " +
    "Se não puder, combine de seguir pelo WhatsApp e despeça-se. Se puder, diga quem pediu, quando o recado disser, e trate do assunto com as suas palavras, sem ler: " + JSON.stringify(guidance.slice(0, 1500)) +
    " Cumpra só esse recado. Se pedirem algo que ele não cobre, anote e diga que a equipe responde pelo WhatsApp. No fim, repita em uma frase o que ficou combinado. " + text;
}
