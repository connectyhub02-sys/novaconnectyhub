import { it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { businesses } from "./businesses";
import { createScenario } from "./scenario";

// Replay da conversa real da Pizzaria Macedo (06/12) nas três famílias de atividade. Opt-in: BATERIA=1.
it.skipIf(process.env.BATERIA !== "1")("replay Macedo", async () => {
  mkdirSync("tests/bateria/resultados", { recursive: true });
  const out: string[] = [];
  for (const id of ["pizzaria_delivery", "moda_varejo", "dentista"]) {
    const s = createScenario(businesses.find(b => b.id === id)!, "pix_sent");
    const t0 = Date.now();
    for (const text of ["puts estou sem saldo\ntem como pagar no cartão de credito ?", "blz valeu vou tentar\npagar\nqualquer coisa te chamo",
      "não vai rolar estou sem saldo no cartão\nobrigado\ndeixa pra outro dia", "inclui uma coca 2 litros", "manda mais uma coca", "troca pro pix", "deixa", "show", "fiz o pix", "queria pedir outra pizza, essa antiga pode cancelar"]) {
      const r = await s.turn(text);
      out.push(`${id} | ${JSON.stringify(text)} -> ${r.handler} | ${r.text.replace(/\n/g, " / ").slice(0, 160)} | ${r.buttons.join(",").slice(0, 120)} ${r.error ?? ""}`);
    }
    out.push(`${id} ms=${Date.now() - t0}`);
  }
  writeFileSync("tests/bateria/resultados/smoke.out", out.join("\n"));
}, 120000);
