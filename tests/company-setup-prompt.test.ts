import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("looks again at the company after the questions, because the shell stays open between pages", () => {
  const code = readFileSync("src/components/connectyhub-os/company-setup-prompt.tsx", "utf8");
  expect(code).toMatch(/\}, \[pathname\]\);/);
  expect(code).toContain('if (pathname === "/dashboard/comecar") { stale.current = true;');
});
