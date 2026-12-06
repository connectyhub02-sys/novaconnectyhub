/**
 * Camada A: cada frase em cada empresa e estado de pagamento, a partir de um pedido fechado,
 * e depois sequências aleatórias de 3 a 7 mensagens (o lead "humano e aleatório").
 * Saída: tests/bateria/resultados/*.jsonl. Não altera nenhum arquivo do produto.
 */
import { describe, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { businesses } from "./businesses";
import { baseUtterances, fill, variants, type Category } from "./corpus";
import { createScenario, type OrderState } from "./scenario";
import { evaluate } from "./oracle";

const states: OrderState[] = ["pix_sent", "card_sent", "boleto_sent"];
const only = process.env.BATERIA_EMPRESAS?.split(",");
const selected = only ? businesses.filter(business => only.includes(business.id)) : businesses;
if (process.env.BATERIA === "1") mkdirSync("tests/bateria/resultados", { recursive: true });

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 2 ** 32; };
}

// Opt-in: BATERIA=1 npx vitest run tests/bateria/battery.test.ts (BATERIA_V2=1 para order_tools_v2).
describe.skipIf(process.env.BATERIA !== "1")("camada A - interceptadores reais da fase pós-pagamento", () => {
  it.each(selected.map(business => [business.id, business] as const))("frases isoladas: %s", async (_id, business) => {
    const rows: string[] = [];
    for (const state of states) {
      for (const [category, phrases] of Object.entries(baseUtterances) as [Category, string[]][]) {
        for (const phrase of phrases) {
          for (const variant of variants) {
            const text = variant.apply(fill(phrase, business.addonTitle, business.secondTitle));
            const scenario = createScenario(business, state);
            const previous = scenario.ctx.messages.filter(row => row.direction === "outbound").at(-1)?.text_content ?? null;
            const outcome = await scenario.turn(text);
            const findings = evaluate(category, outcome, state, previous);
            rows.push(JSON.stringify({ business: business.id, archetype: business.archetype, state, category, phrase, variant: variant.id, text,
              handler: outcome.handler, reply: outcome.text, buttons: outcome.buttons, allowsCheckout: outcome.allowsCheckout,
              paymentState: outcome.paymentState, error: outcome.error ?? null, findings }));
          }
        }
      }
    }
    writeFileSync(`tests/bateria/resultados/isoladas-${business.id}.jsonl`, rows.join("\n"));
  }, 1_800_000);

  it.each(selected.map(business => [business.id, business] as const))("sequências aleatórias: %s", async (_id, business) => {
    const rows: string[] = [];
    const categories = Object.keys(baseUtterances) as Category[];
    const random = seeded([...business.id].reduce((sum, char) => sum + char.charCodeAt(0), 0));
    for (let index = 0; index < 120; index++) {
      const state = states[index % states.length];
      const scenario = createScenario(business, state);
      const length = 3 + Math.floor(random() * 5);
      const steps = [];
      // Metade das sequências começa pela situação do Macedo: troca de pagamento e depois desabafo.
      const plan: Category[] = index % 2 === 0
        ? ["trocar_para_cartao", ...Array.from({ length: length - 1 }, () => categories[Math.floor(random() * categories.length)])]
        : Array.from({ length }, () => categories[Math.floor(random() * categories.length)]);
      for (const category of plan) {
        const phrases = baseUtterances[category];
        const variant = variants[Math.floor(random() * variants.length)];
        const text = variant.apply(fill(phrases[Math.floor(random() * phrases.length)], business.addonTitle, business.secondTitle));
        const previous = scenario.ctx.messages.filter(row => row.direction === "outbound").at(-1)?.text_content ?? null;
        const outcome = await scenario.turn(text);
        steps.push({ category, variant: variant.id, text, handler: outcome.handler, reply: outcome.text, buttons: outcome.buttons,
          paymentState: outcome.paymentState, error: outcome.error ?? null, findings: evaluate(category, outcome, state, previous) });
      }
      rows.push(JSON.stringify({ business: business.id, archetype: business.archetype, state, sequence: index, steps }));
    }
    writeFileSync(`tests/bateria/resultados/sequencias-${business.id}.jsonl`, rows.join("\n"));
  }, 1_800_000);
});
