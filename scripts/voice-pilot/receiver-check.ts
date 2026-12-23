import { createServiceClient } from "@/lib/supabase/service";
import { loadElevenLabsCredentials } from "@/lib/elevenlabs/credentials";
import { callOrkesio, loadOrkesioInbox } from "@/lib/orkesio/client";
import { chromium } from "playwright-core";
async function check() {
  const db = createServiceClient();
  const org = (
    await db
      .from("organizations")
      .select("id")
      .match({
        slug: "connectyhub-platform-whatsapp",
        status: "active",
        plan_code: "internal",
      })
      .single()
  ).data;
  if (!org) throw Error("org");
  const line = (
    await db
      .from("whatsapp_instances")
      .select("id")
      .match({ organization_id: org.id, status: "connected" })
      .like("phone_number", "%8233")
      .single()
  ).data;
  if (!line) throw Error("line");
  const inbox = await loadOrkesioInbox(db, line.id, org.id);
  const agents = await callOrkesio<{ items: unknown[] }>(inbox, {
    path: "/calls/agents",
  });
  console.log("motores", agents.items?.length);
  const { apiKey } = await loadElevenLabsCredentials(db);
  const get = async (path: string) => {
    const r = await fetch("https://api.elevenlabs.io/v1/" + path, {
      headers: { "xi-api-key": apiKey },
      redirect: "error",
    });
    if (!r.ok) throw Error("Eleven " + r.status);
    return r.json();
  };
  const voices = await db
    .from("customer_voices")
    .select("provider_voice_id")
    .match({
      organization_id: org.id,
      consent_status: "accepted",
      status: "ready",
      name: "Eliane · v4 Turbo",
    })
    .single();
  if (!voices.data?.provider_voice_id) throw Error("consent");
  await get("voices/" + encodeURIComponent(voices.data.provider_voice_id));
  console.log("Voz autorizada");
  if (agents.items?.length !== 0 || process.argv[2] !== "transport") return;
  const browser = await chromium.launch({
    env: { HOME: "/tmp", PATH: process.env.PATH || "" },
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const page = await browser.newPage();
    await page.route("**/*", (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== "http://localhost:34871") return r.abort();
      if (url.pathname === "/engine.gz")
        return r.fulfill({
          path: "engine.gz",
          contentType: "application/gzip",
        });
      if (url.pathname === "/worker.js")
        return r.fulfill({ path: "worker.js", contentType: "text/javascript" });
      return r.fulfill({
        body: '<!doctype html><script type="module" src="/worker.js"></script>',
        contentType: "text/html",
      });
    });
    await page.exposeFunction("endpoint", async () => {
      const resp = await callOrkesio<{ token: string }>(inbox, {
        path: "/calls/token",
        method: "POST",
        body: { ttl_seconds: 120 },
      });
      if (!resp.token || !inbox.baseUrl.startsWith("https://"))
        throw Error("token");
      return (
        inbox.baseUrl.replace(/^https/, "wss") +
        "/calls/agent?token=" +
        encodeURIComponent(resp.token)
      );
    });
    await page.exposeFunction("report", () => {});
    await page.exposeFunction("inCall", () => {});
    await page.goto("http://localhost:34871/");
    await page.waitForFunction(
      () => typeof window.runPilot === "function",
      undefined,
      { timeout: 8000 },
    );
    console.log(
      "Transporte Orkesio",
      await page.evaluate(() => window.runPilot("transport", "", 5)),
    );
  } finally {
    await browser.close();
  }
}
check().catch(() => {
  console.error("Confira o cadastro, a voz e o transporte.");
  process.exitCode = 1;
});
