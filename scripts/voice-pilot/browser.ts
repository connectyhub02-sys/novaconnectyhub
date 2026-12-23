import { chromium } from "playwright";
import { build } from "esbuild";
import { resolve } from "node:path";
import type {} from "./worker";
import type { RemoteTool } from "../../src/lib/voice-pilot/appointments";

// Closed browser context. No microphone, customer dashboard, or public web server.
export async function launch(
  mode: string,
  number: string,
  seconds: number,
  endpoint: () => Promise<string>,
  signed: () => Promise<string>,
  hooks?: {
    authorize?:()=>Promise<void>;
    action?: (t: RemoteTool) => Promise<unknown>;
    analyze?: (image: string) => Promise<string>;
    active: (value: boolean) => void;
  },
) {
  const bundle = await build({
    entryPoints: ["scripts/voice-pilot/worker.ts"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
  });
  const browser = await chromium.launch({
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const page = await browser.newPage();
    await page.route("http://localhost:34871/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/engine.gz")
        return route.fulfill({
          path: resolve(
            "node_modules/@orkesio-labs/sdk-calls/wasm/app.wasm.gz",
          ),
          contentType: "application/gzip",
        });
      if (path === "/worker.js")
        return route.fulfill({
          body: bundle.outputFiles[0].text,
          contentType: "text/javascript",
        });
      return route.fulfill({
        body: '<!doctype html><script type="module" src="/worker.js"></script>',
        contentType: "text/html",
      });
    });
    await page.exposeFunction("authorize",async ()=>{
      if(mode!=="dial"||!hooks?.authorize)throw Error("Falta confirmação atual");
      await hooks.authorize();
    });
    await page.exposeFunction("endpoint", endpoint);
    await page.exposeFunction("signed", signed);
    await page.exposeFunction(
      "pilotAction",
      (t: RemoteTool) => hooks?.action?.(t) ?? { ok: false },
    );
    await page.exposeFunction("inCall", (value: boolean) =>
      hooks?.active(value),
    );
    await page.exposeFunction(
      "pilotVision",
      (image: string) => hooks?.analyze?.(image) ?? "",
    );
    await page.exposeFunction("report", (s: string) => console.log(s));
    await page.goto("http://localhost:34871/");
    await page.waitForFunction(
      () => typeof window.runPilot === "function",
      undefined,
      { timeout: 8000 },
    );
    const watchdog = setTimeout(
      () => void browser.close(),
      (seconds + 65) * 1000,
    );
    try {
      return await page.evaluate(
        ([m, n, s]: [string, string, number]) => window.runPilot(m, n, s),
        [mode, number, seconds] as [string, string, number],
      );
    } finally {
      clearTimeout(watchdog);
    }
  } finally {
    await browser.close();
  }
}
