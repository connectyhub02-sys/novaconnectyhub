import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("tmp/voice-pilot", { recursive: true });
const bundle = await build({
  stdin: {
    contents:
      'import {createRoot} from "react-dom/client";import {VoicePilot} from "./src/components/connectyhub-os/voice-pilot";createRoot(document.querySelector("main")).render(<VoicePilot org="test" company="Empresa de teste"/>);',
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  outfile: "pilot.js",
  jsx: "automatic",
  bundle: true,
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});
const browser = await chromium.launch();
try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#f3f6fb;font-family:Arial}h1,h2,p{margin:0}.mr-auto{margin-right:auto}</style><link rel="stylesheet" href="/pilot.css"><main></main><script src="/pilot.js"></script>',
        });
      if (path.startsWith("/pilot."))
        return route.fulfill({
          body: Buffer.from(
            bundle.outputFiles.find((f) => f.path.endsWith(path.slice(1)))
              .contents,
          ),
          contentType: path.endsWith("css") ? "text/css" : "text/javascript",
        });
      if (path !== "/api/dashboard/voice-pilot") return route.abort();
      const { action } = route.request().postDataJSON();
      const fixture = {
        status: {
          lines: [
            { id: "one", label: "Linha 1" },
            { id: "two", label: "Linha 2" },
          ],
          connections: ["contacts", "meet", "drive"].map((product) => ({
            product,
            account: "teste@example.com",
          })),
          bookings: [
            {
              id: "b",
              starts_at: "2026-12-22T15:00:00Z",
              lead: { display_name: "Pessoa de teste" },
            },
          ],
        },
        meet: {
          record: { status: "review" },
          saved: { note: "Nota salva", presence: "unknown" },
          canReview: true,
        },
        leads: { leads: [{ id: "p", display_name: "Pessoa de teste" }] },
        linked: { files: [{ id: "abcdefgh", name: "Manual de teste" }] },
        calls: {
          calls: Array.from({ length: 30 }, (_, i) => ({
            id: String(i),
            result: i % 2 ? "busy" : "answered",
            ending: "0000",
            inbound: i % 2 === 0,
            seconds: i === 1 ? null : i % 2 ? 0 : 97,
            at: "2026-12-22T15:00:00Z",
          })),
        },
        rehearsal: {
          state: {
            spent: 0,
            budget: 5000,
            active: null,
            waiting: [],
            blocked: [],
            uncertain: [],
            history: [],
            paused: true,
          },
          revision: 0,
        },
        contacts: {
          contacts: [
            {
              id: "people/test",
              name: "Pessoa de teste",
              phone: "0000",
              selectable: true,
            },
          ],
          next: "",
        },
      };
      return route.fulfill({ json: fixture[action] ?? {} });
    });
    await page.goto("http://localhost:31732/");
    await page.getByText("Atendida · 97s").first().waitFor({ timeout: 5000 });
    await page
      .getByText("Duração indisponível", { exact: false })
      .waitFor({ timeout: 3000 });
    await page.screenshot({
      path: "tmp/voice-pilot/preview-" + width + ".png",
    });
    for (const name of [
      "Retornos e SDR",
      "Contatos",
      "Drive",
      "Pós-reunião",
      "Atividade",
    ]) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name, exact: true })
        .click();
      await page.getByRole("heading", { name, exact: true }).waitFor();
      if (name === "Contatos") {
        await page.getByText("Ver contatos").click();
        await page.getByText("Pessoa de teste").click();
        assert(await page.getByText("Importar seleção (1)").isEnabled());
      }
      if (name === "Pós-reunião") {
        await page.getByLabel("Reunião", { exact: true }).selectOption("b");
        await page.getByText("Consultar", { exact: true }).click();
        assert.equal(
          await page.getByLabel("Ata", { exact: true }).inputValue(),
          "Nota salva",
        );
      }
      if (name === "Drive") {
        await page.getByLabel("Nome do lead").fill("Pessoa");
        await page.getByText("Pesquisar", { exact: true }).click();
        await page.getByLabel("Lead", { exact: true }).selectOption("p");
        await page.getByText("Últimos vínculos do contato").click();
        await page.getByText("Manual de teste").waitFor({ timeout: 3000 });
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        "overflow " + width + " " + name,
      );
    }
    assert.deepEqual(errors, []);
    console.log(width, "px: 5 seções e seleção de contato OK");
    await page.close();
  }
} finally {
  await browser.close();
}
