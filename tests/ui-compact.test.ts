import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// docs/diretrizes-interface.md: controles compactos. O limite só pode diminuir.
const LIMIT = 350;
const root = "src/components/connectyhub-os";
it("não ganha botões altos novos no painel", () => {
  const tall = readdirSync(root).filter(f => f.endsWith(".tsx") && !f.endsWith(".test.tsx"))
    .reduce((sum, f) => sum + (readFileSync(`${root}/${f}`, "utf8").match(/min-h-(?:10|11|12)\b/g)?.length ?? 0), 0);
  expect(tall).toBeLessThanOrEqual(LIMIT);
});
it("a tela de Publicações usa só os controles compactos", () => {
  for (const f of ["social-content-browser", "social-sync-bar", "social-publishing-console"])
    expect(readFileSync(`${root}/${f}.tsx`, "utf8")).not.toMatch(/min-h-(?:10|11|12)\b/);
});

it("a regra geral compacta as telas do painel e não alcança loja nem checkout", () => {
  const css = readFileSync("src/app/globals.css", "utf8"), block = css.slice(css.indexOf("Painel compacto"));
  const selectors = block.split("\n").filter(l => /^\s*[^\s/*@}].*\{/.test(l));
  expect(selectors.length).toBeGreaterThan(10);
  for (const line of selectors) expect(line).toContain(".connecty-shell-content");
  expect(css).toContain("min-height: var(--ch-touch, 44px)");
});

it("os botões padrão têm cor também nas janelas, que ficam fora do painel", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  for (const line of css.split("\n").filter(l => /^\s*\S.*\.ch-mini[^{]*\{/.test(l) && !l.includes(":not(")))
    expect(line).toContain(":is([data-connecty-mode], body) .ch-mini");
});
