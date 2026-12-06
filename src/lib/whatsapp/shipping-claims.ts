// Promises about shipping in the agent's text are checked by the system, never trusted to the model's arithmetic.

const freeShippingClaim = /\b(?:frete\s+(?:(?:[ée]|fica|sai|vai\s+ser|ser[áa])\s+)?(?:gr[áa]tis|gratuito|por\s+nossa\s+conta|zerado|free)|sem\s+(?:custo\s+de\s+)?frete|isen[çc][ãa]o\s+(?:de|do)\s+frete|n[ãa]o\s+paga\s+(?:o\s+)?frete)/i;
const negatedFreeShipping = /\b(?:n[ãa]o\s+(?:temos|oferecemos|h[áa]|fazemos|trabalhamos\s+com|entra|tem|existe|possui|se\s+aplica|oferece)|sem\s+frete\s+gr[áa]tis|frete\s+gr[áa]tis\s+n[ãa]o\s+(?:entra|se\s+aplica|est[áa]))\b/i;
const brl = (value: number) => value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const parseBrl = (value: string) => Number(value.replace(/\./g, "").replace(",", "."));

function isConditionalOrUpsellFreeShippingSentence(sentence: string, minimum: number | null) {
  if (minimum === null) return false;
  if (/\b(?:passou\s+de|atingiu|j[áa]\s+(?:ganhou|entrou|atingiu|garantiu))\b/i.test(sentence)) {
    return false;
  }
  if (/\b(?:para\s+(?:atingir|alcan[çc]ar|completar|fechar|ganhar|liberar|garantir|aproveitar|levar)|d[áa]\s+para\s+(?:adicionar|colocar|incluir|completar|fechar)|se\s+(?:voc[êe]\s+)?(?:quiser\s+aproveitar|adicionar|colocar|incluir|completar|fechar)|faltam?\s+(?:s[oó]\s+|apenas\s+)?R\$|atingir\s+o\s+valor\s+do\s+frete\s+gr[áa]tis)\b/i.test(sentence)) {
    return true;
  }
  if (/\bpor\s+nossa\s+conta\b/i.test(sentence)) {
    return false;
  }
  const thresholdMatch = sentence.match(/\b(?:acima\s+de|a\s+partir\s+de)\s*R\$\s*([\d.]+(?:,\d{1,2})?)/i);
  if (thresholdMatch) {
    const mentioned = parseBrl(thresholdMatch[1]);
    if (Number.isFinite(mentioned) && mentioned >= minimum) {
      return true;
    }
  }
  return false;
}

/** The order total written in a message ("Total ... R$ 503,80"), when there is one. */
export function readWrittenOrderTotal(text: string) {
  const match = text.match(/total[^\n]*?R\$\s*([\d.]+,\d{2})/i);
  return match ? parseBrl(match[1]) : null;
}

/** Free-shipping thresholds of the active shipping rules (e.g. "800" or "800,00"). */
export function readFreeShippingThresholds(rules: Array<{ active: boolean; freeShippingThreshold: string | null }> | null | undefined) {
  return (rules ?? []).filter(rule => rule.active && rule.freeShippingThreshold)
    .map(rule => Number(String(rule.freeShippingThreshold).replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".")))
    .filter(value => Number.isFinite(value) && value > 0);
}

/**
 * A free-shipping promise stays only when the written total reaches the configured threshold. Otherwise the
 * sentence becomes what is true (how much is missing, and that shipping comes from the ZIP code). The order
 * and payment always use the real quote; this keeps the conversation from promising what checkout won't honor.
 */
export function correctFreeShippingClaim(text: string, thresholds: number[], recentTexts: string[] = []) {
  if (!freeShippingClaim.test(text)) return text;
  const minimum = thresholds.filter(value => Number.isFinite(value) && value > 0).sort((a, b) => a - b)[0] ?? null;
  const total = readWrittenOrderTotal(text) ?? recentTexts.map(readWrittenOrderTotal).find((value): value is number => value !== null) ?? null;
  if (minimum !== null && total !== null && total >= minimum) return text;
  const truth = minimum === null
    ? "O frete eu calculo certinho com o seu CEP."
    : total === null
      ? `O frete fica grátis a partir de R$ ${brl(minimum)} em algumas regiões; o seu eu confirmo certinho com o CEP.`
      : `O frete fica grátis a partir de R$ ${brl(minimum)} em algumas regiões; neste pedido faltam R$ ${brl(minimum - total)}. O frete eu calculo certinho com o seu CEP.`;
  let replaced = false;
  const rewritten = text.split("\n").map(line => line.split(/(?<=[.!?])\s+/).map(sentence => {
    if (!freeShippingClaim.test(sentence) || negatedFreeShipping.test(sentence) || isConditionalOrUpsellFreeShippingSentence(sentence, minimum)) return sentence;
    if (replaced) return "";
    replaced = true;
    return truth;
  }).filter(Boolean).join(" ")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return replaced ? rewritten : text;
}
