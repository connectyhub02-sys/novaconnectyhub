// Existing receipts, keys and wallets use 100 accounting units per real.
// Preserve fractional centavos for discounted or metered operations.
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 8 });
export function consultationMoney(units: number | string) {
  const value = Number(units);
  return Number.isFinite(value) ? brl.format(value / 100) : "—";
}

type Offer = {code: string; billingCycle: string; priceBrl: number; credits: number};

export function allowsCustomAmount(plan: Offer) {
  return ["intelligence_avulso", "intelligence_dados_avulso"].includes(plan.code)
    && plan.billingCycle === "one_time" && plan.credits === Math.round(plan.priceBrl * 100);
}

// Accept a decimal string from the BRL field. Never accept a wallet amount from the browser.
export function checkoutAmounts(plan: Offer, input: unknown) {
  if (input === undefined) return {priceBrl: plan.priceBrl, credits: plan.credits};
  if (!allowsCustomAmount(plan) || typeof input !== "string" || !/^\d{1,8}([.,]\d{1,2})?$/.test(input)) return null;
  const [whole, fraction = ""] = input.split(/[.,]/);
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (cents < plan.credits || cents > 1_000_000_000) return null;
  return {priceBrl: cents / 100, credits: cents};
}
