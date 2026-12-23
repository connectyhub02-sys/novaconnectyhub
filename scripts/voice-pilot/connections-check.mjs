// Local browser checks. All API responses are fixtures and no requests leave the browser.
import { build } from "esbuild";
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import assert from "node:assert/strict";

const bundle = await build({
  stdin: {
    contents: `
      import {createRoot} from "react-dom/client";
      import {GoogleWorkspaceCards} from "./src/components/connectyhub-os/google-workspace-cards";
      import {ClientAgendaCenter} from "./src/components/connectyhub-os/client-agenda-center";
      createRoot(document.querySelector("main")).render(<>
        <ClientAgendaCenter companies={[{id:"test",name:"Empresa de teste"}]} agents={[]} initialSettings={[]} whatsappInstances={[]} initialCompanyId="test"/>
        <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4"><GoogleWorkspaceCards companyId="test" admin={location.pathname.startsWith("/admin/")}/></div>
      </>);
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  plugins: [
    {
      name: "isolate",
      setup(b) {
        b.onResolve(
          { filter: /customer-agenda-panel$|^next\/navigation$/ },
          (a) => ({ path: a.path, namespace: "fake" }),
        );
        b.onLoad({ filter: /.*/, namespace: "fake" }, () => ({
          contents:
            "export const CustomerAgendaPanel=()=>null, usePathname=()=>location.pathname, useRouter=()=>({});",
        }));
      },
    },
  ],
  jsx: "automatic",
  bundle: true,
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});
const from = resolve("src/app/globals.css");
const css = (
  await postcss([tailwind()]).process(
    readFileSync(from, "utf8")
      .replace(/@import url[^\n]+/, "")
      .replace(
        '@import "tailwindcss";',
        '@import "tailwindcss" source(none);\n@source "../components/connectyhub-os/*.tsx";',
      ),
    { from },
  )
).css;
mkdirSync("tmp/voice-pilot", { recursive: true });
const browser = await chromium.launch();
try {
  for (const [width, path] of [
    [360, "/dashboard/integracoes"],
    [1366, "/admin/conexoes"],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let requests = 0;
    const calendar = {
      enabled: true,
      resources: [
        {
          id: "a",
          kind: "service",
          capacity: 1,
          enabled: true,
          service_name: "Reunião",
          name: "Equipe",
        },
        {
          id: "b",
          kind: "service",
          capacity: 1,
          enabled: true,
          service_name: "Outro serviço",
          name: "Equipe",
        },
      ],
      connections: [
        {
          resource_id: "a",
          account: "teste@example.com",
          meet: true,
          invite_email: false,
        },
      ],
    };
    await page.route("**/*", (route) => {
      const r = route.request(),
        p = new URL(r.url()).pathname;
      if (p === path)
        return route.fulfill({
          contentType: "text/html",
          body:
            '<!doctype html><meta charset="utf-8"><style>' +
            css +
            '</style><body data-connecty-mode="client"><main></main><script src="/test.js"></script></body>',
        });
      if (p === "/test.js")
        return route.fulfill({
          body: bundle.outputFiles[0].text,
          contentType: "text/javascript",
        });
      if (!p.startsWith("/api/dashboard/")) return route.abort();
      requests++;
      assert.equal(r.headers()["x-company"], "test");
      assert.equal(r.postDataJSON().action, "connections");
      if (p.endsWith("agenda/google"))
        assert.equal(r.postDataJSON().companyId, "test");
      return route.fulfill({
        json: p.endsWith("agenda/google")
          ? calendar
          : {
              connections: [{ product: "drive", account: "drive@example.com" }],
            },
      });
    });
    await page.addInitScript(() => {
      window.process = { env: { NODE_ENV: "production" } };
    });
    await page.goto("https://isolated.test" + path + "#google-agenda", {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    assert.deepEqual(errors, []);
    const dialog = page.getByRole("dialog");
    const close = async () => {
      await dialog.getByRole("button", { name: "Fechar", exact: true }).click();
      await dialog.waitFor({ state: "hidden" });
    };
    await dialog.getByText("teste@example.com", { exact: true }).waitFor();
    await dialog
      .getByRole("button", { name: "Conectar Google Agenda" })
      .waitFor();
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await close();
    const meet = await page
      .getByRole("link", { name: "Pós-reunião" })
      .getAttribute("href");
    assert.equal(
      meet,
      path.startsWith("/admin/")
        ? "/admin/operacao/agenda/pos-reuniao"
        : "/dashboard/agenda/pos-reuniao",
    );
    assert.equal(
      await page
        .getByRole("link", { name: /gerenciar Google Agenda/ })
        .getAttribute("href"),
      path + "#google-agenda",
    );
    assert.equal(await page.getByRole("article").count(), 4);
    await page.screenshot({ path: "tmp/voice-pilot/contas-" + width + ".png" });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("button", { name: "Gerenciar Google Drive" }).click();
    assert.equal(
      await dialog
        .getByRole("link", { name: "Abrir Google Drive" })
        .getAttribute("href"),
      path + "/drive",
    );
    await dialog.getByRole("button", { name: "Desconectar" }).click();
    await dialog.getByText("Confirmar desconexão").waitFor();
    await close();
    for (const name of ["Google Meet", "Google Contatos"]) {
      await page.getByRole("button", { name: "Conectar " + name }).click();
      await dialog.getByText("Conectar com o Google").waitFor();
      await close();
    }
    assert.equal(requests, 2);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, path, "OK");
  }
} finally {
  await browser.close();
}
