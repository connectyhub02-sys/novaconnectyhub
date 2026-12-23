import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { resolve } from "node:path";
const from = resolve("src/app/globals.css");
const css = (
  await postcss([tailwind()]).process(
    readFileSync(from, "utf8")
      .replace(/@import url[^\n]+/, "")
      .replace(
        '@import "tailwindcss";',
        '@import "tailwindcss" source(none);\n@source "../components/connectyhub-os/voice*.tsx";',
      ),
    { from },
  )
).css;
import assert from "node:assert/strict";
mkdirSync("tmp/voice-pilot", { recursive: true });
const bundle = await build({
  stdin: {
    contents:
      'import {createRoot} from "react-dom/client";import {VoicePilot} from "./src/components/connectyhub-os/voice-pilot";createRoot(document.querySelector("main")).render(<VoicePilot admin org="test" company="Empresa de teste" tool={new URL(location.href).searchParams.get("tool")||undefined}/>);',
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
    const receiver = {
      enabled: true,
      receive: true,
      outbound: false,
      callbacks: false,
      muted: false,
      status: "ready",
      ending: "0000",
      remaining: 2,
      max_seconds: 90,
      changed_at: "start",
    };
    await page.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body:
            '<!doctype html><meta charset="utf-8"><style>' +
            css +
            '*{box-sizing:border-box}body{margin:0;background:#f3f6fb;font-family:Arial}h1,h2,p{margin:0}.mr-auto{margin-right:auto}</style><link rel="stylesheet" href="/pilot.css"><main></main><script src="/pilot.js"></script>',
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
      const { action, command, control, value,policy } = route
        .request()
        .postDataJSON();
      if (action === "receiver") {
        if (control) receiver[control] = value;
        if(policy) receiver.policy = policy;
        return route.fulfill({ json: { receiver } });
      }
      const due = Date.now() - 5000;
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
            waiting: [
              {
                id: "test-call",
                lead: "p",
                purpose: "return",
                created: due,
                due,
                expires: due + 3600000,
                consent: "rehearsal-only",
                asked: ["ask", "confirm"].includes(command?.kind)
                  ? due + 1000
                  : undefined,
                confirmed: command?.kind === "confirm" ? due + 2000 : undefined,
              },
            ],
            blocked: [],
            uncertain: [],
            history: [],
            paused: false,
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
    await page.getByText("Aguardando ligação").waitFor({ timeout: 4000 });
    const callbacks = page.getByRole("switch", {
      name: "Retornar chamadas perdidas",
    });
    const outbound = page.getByRole("switch", { name: "Realizar chamadas" });
    assert.ok(await callbacks.isDisabled());
    const toggle = async (el, checked) => {
      await el.click();
      await page.waitForFunction(
        ([label, next]) =>
          Array.from(document.querySelectorAll("input[role=switch]")).some(
            (input) =>
              input.parentElement.textContent.includes(label) &&
              input.checked === next &&
              !input.disabled,
          ),
        [
          el === outbound ? "Realizar chamadas" : "Retornar chamadas perdidas",
          checked,
        ],
        { timeout: 4000 },
      );
    };
    await toggle(outbound, true);
    await toggle(callbacks, true);
    assert.equal(receiver.callbacks, true);
    await toggle(callbacks, false);
    await toggle(outbound, false);
    await page.getByRole("button", { name: "Silenciar voz" }).click();
    await page.getByRole("button", { name: "Retomar voz" }).click();
    await page.getByRole("button", { name: "Desligar atendimento" }).click();
    await page.getByRole("button", { name: "Ativar atendimento" }).click();
    await page.getByRole("button", { name: "Desligar atendimento" }).waitFor();
    assert.equal(receiver.enabled, true);
    assert.equal(receiver.muted, false);
    await page.getByRole("switch",{name:"Realizar ligações agendadas"}).check();
    await page.getByRole("switch",{name:"Prospecção comercial (SDR)"}).check();
    await page.getByRole("button",{name:"Tempo e consumo"}).click();
    await page.getByLabel("Comercial (min)").fill("60");
    await page.getByLabel("Minutos por dia",{exact:false}).fill("90");
    await page.getByRole("button",{name:"Salvar opções de voz"}).click();
    await page.getByText("Opções salvas para a próxima ligação.").waitFor({timeout:3000});
    assert.equal(receiver.policy.commercial,60);
    assert.equal(receiver.policy.sdr,true);
    assert.equal(receiver.policy.scheduled,true);
    assert.equal(receiver.policy.daily,90);
    await page.getByRole("button",{name:"SDR e histórico"}).click();
    assert.equal(await page.getByText("Campanhas e listas").isVisible(),true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.getByRole("button",{name:"Ligações",exact:true}).click();
    assert.ok(
      await page.getByText(/Sem resposta ou em caso de dúvida/).isVisible(),
    );
    await page.screenshot({
      path: "tmp/voice-pilot/preview-" + width + ".png",
    });
    assert.equal(
      await page
        .getByRole("button", { name: /Contatos|Drive|Pós-reunião/ })
        .count(),
      0,
    );
    for (const name of [
      "Simulador de SDR",
      "Contatos",
      "Drive",
      "Pós-reunião",
      "Atividade",
    ]) {
      const tool = {
        Contatos: "contacts",
        Drive: "drive",
        "Pós-reunião": "meet",
      }[name];
      if (tool || name === "Atividade")
        await page.goto(
          "http://localhost:31732/" + (tool ? "?tool=" + tool : ""),
        );
      if (tool)
        assert.equal(
          await page.getByRole("button", { name: "Atividade" }).count(),
          0,
        );
      await page
        .getByRole("navigation")
        .getByRole("button", { name, exact: true })
        .click();
      await page
        .getByRole("heading", { name, exact: true, level: 2 })
        .waitFor();
      if (name === "Simulador de SDR") {
        const start = page.getByRole("button", {
          name: "Simular ligação confirmada",
        });
        await page
          .getByText("Simular “Posso ligar?”")
          .waitFor({ timeout: 5000 });
        assert(await start.isDisabled());
        await page.getByText("Simular “Posso ligar?”").click();
        await page.getByText("Simular “Pode ligar”").waitFor({ timeout: 5000 });
        assert(await start.isDisabled());
        await page.getByText("Simular “Pode ligar”").click();
        await page.getByText("Confirmada agora").waitFor({ timeout: 5000 });
        assert(await start.isEnabled());
      }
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
