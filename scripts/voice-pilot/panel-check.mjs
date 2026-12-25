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
        '@import "tailwindcss" source(none);\n@source "../components/connectyhub-os/{voice*,agent-voice,behavior-controls,panel-tabs}.tsx";\n@source "../components/ui/tooltip.tsx";',
      ),
    { from },
  )
).css;
import assert from "node:assert/strict";
mkdirSync("tmp/voice-pilot", { recursive: true });
const bundle = await build({
  stdin: {
    contents:
      'import {createRoot} from "react-dom/client";import {VoicePilot} from "./src/components/connectyhub-os/voice-pilot";import {AgentVoice} from "./src/components/connectyhub-os/agent-voice";import {panelTheme} from "./src/lib/ui/panel-theme";import {TooltipProvider} from "./src/components/ui/tooltip";createRoot(document.querySelector("main")).render(<div data-connecty-mode="admin" style={{...panelTheme,padding:location.search.startsWith("?agent")?12:0}}><TooltipProvider>{location.search.startsWith("?agent")?<AgentVoice onChooseVoice={()=>{document.title="voz"}} internal={location.search!=="?agent-client"} org="test" line={location.search==="?agent-off"?undefined:"one"}/>:<VoicePilot admin={location.search!=="?client"} org="test" company="Empresa de teste" tool={new URL(location.href).searchParams.get("tool")||undefined}/>}</TooltipProvider></div>);',
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  outfile: "pilot.js",
  jsx: "automatic",
  bundle: true,
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
// Seis segundos de "fala" com pausas, em WAV: o navegador precisa decodificar e tocar de verdade.
const wav = (() => {
  const rate = 8000, n = rate * 6, b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 6) * 12000 * Math.abs(Math.sin(i / 2600)) * (i % 16000 < 12500 ? 1 : 0.03)), 44 + i * 2);
  return b;
})();
let audioDown = false;
try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    // O Chrome atual devolve uma promessa nas rolagens; o Chromium do teste ainda não.
    await page.addInitScript(() => {
      for (const name of ["scrollIntoView", "scrollTo", "scrollBy", "scroll"]) {
        const real = Element.prototype[name];
        Element.prototype[name] = function (...args) { real.apply(this, args); return Promise.resolve({ interrupted: false }); };
      }
    });
    let liveNow = [], hungUp = null;
    const errors = [];
    page.on("pageerror", (e) => { errors.push(e.message); console.error(e.message); });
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
      expires_at: "2026-12-26T15:00:00Z",
      used: 40,
      session_id: null,
      policy: null,
    };
    // Mesma regra do servidor, para o teste cobrir o que a pessoa vê.
    const view = () => {
      const checks = [["enabled", "Atendimento por voz ligado", receiver.enabled, "Ligue o atendimento por voz."],
        ["receive", "Receber ligações ligado", receiver.receive, "Ligue “Receber ligações”."],
        ["muted", "Voz sem pausa", !receiver.muted, "Retome a voz."],
        ["engine", "Motor de voz conectado", receiver.status === "ready", "Aguarde um momento, costuma levar menos de um minuto. Enquanto isso, quem ligar recebe resposta por mensagem."]]
        .map(([id, label, ok, fix]) => ({ id, label, ok, fix }));
      return { ...receiver, checks, verdict: { ready: checks.every((c) => c.ok), first: checks.find((c) => !c.ok)?.fix ?? null, connecting: receiver.enabled && receiver.receive && !receiver.muted && receiver.status === "connecting" } };
    };
    await page.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body:
            '<!doctype html><meta charset="utf-8"><style>' +
            css +
            '*{box-sizing:border-box}body{margin:0;background:#f3f6fb;font-family:Arial}h1,h2,p{margin:0}.mr-auto{margin-right:auto}</style><link rel="stylesheet" href="/pilot.css"><main class="connecty-shell-content"></main><script>window.process={env:{}}</script><script src="/pilot.js"></script>',
        });
      if (path.startsWith("/pilot."))
        return route.fulfill({
          body: Buffer.from(
            bundle.outputFiles.find((f) => f.path.endsWith(path.slice(1)))
              .contents,
          ),
          contentType: path.endsWith("css") ? "text/css" : "text/javascript",
        });
      if(path.endsWith("/whatsapp/lists")){
        const url=new URL(route.request().url());
        assert.equal(url.searchParams.get("company"),"test");
        assert.equal(url.searchParams.get("admin"),page.url().endsWith("?client")?null:"1");
        if(route.request().method()==="POST"){
          assert.ok(route.request().postData().includes("Contato Demo"));
          return route.fulfill({json:{report:{valid:1,errors:0,duplicates:0,total:1,rows:[{line:2,name:"Contato Demo",phone:"5511999990000",status:"valid"}]}}})
        }
        return route.fulfill({json:{contacts:[{phone:"5511999990000",name:"Contato Demo"}],next:null}});
      }
      if (path === "/api/dashboard/voice-pilot/recording") return route.fulfill(audioDown ? { status: 503 } : { contentType: "audio/mpeg", body: wav });
      if (path !== "/api/dashboard/voice-pilot") return route.abort();
      if (route.request().postDataJSON().action === "live") return route.fulfill({ json: { live: liveNow } });
      const { action, command, control, value,policy } = route
        .request()
        .postDataJSON();
      if (action === "receiver") {
        if (control === "hangup") { hungUp = route.request().postDataJSON().session; liveNow = []; return route.fulfill({ json: { receiver: view() } }); }
        if (control && control !== "renew") receiver[control] = value;
        if(policy) receiver.policy = policy;
        return route.fulfill({ json: { receiver: view(), queue:[],events:[] } });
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
            recording: i === 0 ? { id: "gravada", status: "ready" } : i === 2 ? { id: "outra", status: "discarded" } : null,
          })),
        },
        recording: { recording: { id: "gravada", expires_at: "2027-03-22T15:00:00Z", summary: "Quer conhecer o plano Pro. Ficou de responder amanhã pelo WhatsApp.",
          transcript: [{ who: "agent", at: 0, text: "Oi, Pessoa! Tudo bem?" }, { who: "contact", at: 6, text: "Tudo! Quero saber do plano Pro." }] } },
        "recording-delete": { ok: true },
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
    await page.getByText("Atendida · 00:01:37").first().waitFor({ timeout: 5000 });
    await page
      .getByText("Duração indisponível", { exact: false })
      .waitFor({ timeout: 3000 });
    page.setDefaultTimeout(5000);
    assert.equal(await page.getByRole("switch").count(),0);
    await page.getByText("00:24:15",{exact:true}).waitFor();
    assert.equal(await page.getByRole("button", { name: "Ouvir" }).count(), 1);
    await page.getByText("Gravação descartada").waitFor();
    await page.getByRole("button", { name: "Ouvir" }).click();
    await page.getByText("Ficou de responder amanhã", { exact: false }).waitFor();
    await page.getByText("Quero saber do plano Pro", { exact: false }).waitFor();
    await page.locator('[data-wave="ready"]').waitFor();
    await page.getByText("0:06", { exact: true }).last().waitFor();
    await page.getByRole("button", { name: "Tocar gravação" }).click();
    await page.waitForFunction(() => document.querySelector("audio").currentTime > 1.5);
    await page.getByRole("button", { name: "Velocidade 1x" }).click();
    assert.equal(await page.evaluate(() => document.querySelector("audio").playbackRate), 1.5);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.waitForTimeout(600);
    await page.screenshot({ path: "tmp/voice-pilot/gravacao-" + width + ".png" });
    await page.getByRole("button", { name: "Pausar gravação" }).click();
    await page.getByLabel("Posição da gravação").fill("4");
    assert.ok(Math.abs(await page.evaluate(() => document.querySelector("audio").currentTime) - 4) < 0.2);
    await page.getByRole("button", { name: "Fechar gravação" }).click();
    audioDown = true;
    await page.getByRole("button", { name: "Ouvir" }).click();
    await page.getByText("Não foi possível carregar o áudio.").waitFor();
    audioDown = false;
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await page.locator('[data-wave="ready"]').waitFor();
    await page.getByRole("button", { name: "Apagar" }).click();
    await page.getByRole("button", { name: "Sim, apagar" }).click();
    await page.getByText("Gravação apagada.").waitFor();
    await page.getByRole("button", { name: "Fechar gravação" }).click();
    await page.getByText("Nenhuma ligação em curso agora").waitFor();
    liveNow = [{ session: "a130e16c-f705-46ee-8818-21f9718aa9ac", line: "one", revision: "r", number: "Linha 1", name: "Pessoa de teste", ending: "0000", inbound: true, status: "active", seconds: 65, limit: 600, manages: true,
      lines: [{ who: "agent", at: 0, text: "Oi, Pessoa! Tudo bem?" }, { who: "contact", at: 5, text: "Tudo! Quero saber do plano Pro." }] }];
    await page.getByLabel("Conversa ao vivo").waitFor({ timeout: 8000 });
    await page.getByText("00:01:07").waitFor();
    await page.getByLabel("Ligações em curso").scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.screenshot({ path: "tmp/voice-pilot/ao-vivo-" + width + ".png" });
    await page.getByRole("button", { name: "Encerrar" }).click();
    await page.getByText("Nenhuma ligação em curso agora").waitFor();
    assert.equal(hungUp, "a130e16c-f705-46ee-8818-21f9718aa9ac");
    await page.getByLabel("Direção").selectOption("out");
    await page.getByText("15 chamadas no filtro").waitFor();
    await page.screenshot({path:"tmp/voice-pilot/dashboard-"+width+".png"});
    await page.getByRole("button",{name:"Histórico do SDR"}).click();
    await page.getByText("Nenhuma reserva de voz.").waitFor();
    await page.getByRole("button",{name:"Listas e campanhas"}).click();
    await page.getByRole("button",{name:"Importar arquivo"}).click();
    await page.getByText("Selecionar arquivo").waitFor();
    assert.equal(await page.locator("dialog").count(),0);
    await page.getByRole("button",{name:"Cancelar"}).click();
    await page.getByRole("button",{name:"Importar do atendimento"}).click();
    await page.getByRole("button",{name:"Buscar contatos"}).click();
    await page.getByText("Contato Demo",{exact:false}).click();
    await page.getByRole("button",{name:"Conferir seleção (1)"}).click();
    await page.getByLabel("Nome da lista").fill("Piloto");
    await page.getByRole("button",{name:"Conferir contatos"}).click();
    await page.getByText("Confira antes de salvar").waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.goto("http://localhost:31732/?agent");
    await page.getByText("Pronto para atender").waitFor();
    const toggle = (name) => page.locator("button[aria-pressed]").filter({ hasText: name });
    // Estado visível: o trilho precisa contrastar com o fundo e mudar de cor ao ligar.
    const track = (name) => toggle(name).locator("[aria-hidden=true].rounded-full").first().evaluate((el) => ({ track: getComputedStyle(el).backgroundColor, knob: getComputedStyle(el.firstElementChild).backgroundColor }));
    const press = async (name, on) => {
      await toggle(name).click();
      await page.waitForFunction(([label, next]) => [...document.querySelectorAll("button[aria-pressed]")].some((b) => b.textContent.includes(label) && b.getAttribute("aria-pressed") === String(next) && !b.disabled), [name, on]);
    };
    const on = await track("Receber ligações"), off = await track("Ligar quando pedirem");
    assert.equal(on.knob, "rgb(255, 255, 255)"); assert.notEqual(on.track, on.knob); assert.notEqual(off.track, off.knob); assert.notEqual(on.track, off.track);
    assert.ok(await toggle("Retornar perdidas").isDisabled());
    await page.screenshot({ path: "tmp/voice-pilot/agente-pronto-" + width + ".png", fullPage: true });
    await press("Receber ligações", false);
    await page.getByText("Escolha o que o agente pode fazer").waitFor();
    await page.screenshot({ path: "tmp/voice-pilot/agente-bloqueado-" + width + ".png", fullPage: true });
    await press("Receber ligações", true);
    await press("Gravar ligações", true);
    assert.equal(receiver.record, true);
    await press("Ligar quando pedirem", true);
    await press("Retornar perdidas", true);
    await press("Ligações agendadas", true);
    await press("Prospecção (SDR)", true);
    assert.equal(receiver.policy.sdr, true);
    await press("24 horas", false);
    await page.getByLabel("Início").fill("08:00");
    await page.getByLabel("Comercial").fill("8");
    await page.getByLabel("Minutos por dia").fill("30");
    await page.getByRole("button", { name: "Salvar horários e tempos" }).click();
    await page.getByRole("button", { name: "Salvar horários e tempos" }).waitFor({ state: "detached" });
    assert.deepEqual([receiver.policy.start, receiver.policy.commercial, receiver.policy.daily, receiver.policy.sdr], ["08:00", 8, 30, true]);
    await page.getByRole("button", { name: "Pausar voz" }).click();
    await page.getByRole("button", { name: "Retomar voz" }).click();
    await page.getByRole("button", { name: "Pausar voz" }).waitFor();
    receiver.session_id = "a130e16c-f705-46ee-8818-21f9718aa9ac"; receiver.status = "active";
    await page.goto("http://localhost:31732/?agent");
    await page.getByText("Em ligação", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Encerrar ligação" }).waitFor();
    assert.ok(await toggle("Prospecção (SDR)").isDisabled());
    await page.screenshot({ path: "tmp/voice-pilot/agente-em-ligacao-" + width + ".png", fullPage: true });
    receiver.session_id = null; receiver.status = "ready";
    receiver.live = true;
    await page.goto("http://localhost:31732/?agent");
    await page.getByText("Pronto para atender").waitFor();
    for (const gone of ["Limite do teste", "Renovar teste", "Minutos por dia"]) assert.equal(await page.getByText(gone).count(), 0);
    await page.getByLabel("Recebida").fill("7");
    await page.getByRole("button", { name: "Salvar horários e tempos" }).click();
    await page.getByRole("button", { name: "Salvar horários e tempos" }).waitFor({ state: "detached" });
    assert.equal(receiver.policy.incoming, 7);
    await page.screenshot({ path: "tmp/voice-pilot/agente-producao-" + width + ".png", fullPage: true });
    Object.assign(receiver, { price: 96, voice: "standard" });
    await page.goto("http://localhost:31732/?agent-client");
    await page.getByText("R$ 0,96 por minuto falado").waitFor();
    await page.getByText("Ligações usam só áudio premium").waitFor();
    assert.equal(await page.getByRole("link", { name: "Ver histórico de ligações" }).getAttribute("href"), "/dashboard/ligacoes");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.screenshot({ path: "tmp/voice-pilot/agente-cliente-" + width + ".png", fullPage: true });
    // Voz de baixo custo: ligar o atendimento pede a troca antes.
    receiver.enabled = false;
    await page.goto("http://localhost:31732/?agent-client");
    const power = page.getByRole("button", { name: "Atendimento por voz" });
    // Desligado, nenhuma opção aparece ligada, mesmo que esteja guardada assim.
    await power.waitFor();
    assert.equal(await page.locator("button[aria-pressed=true]").count(), 0);
    receiver.receive = false; receiver.outbound = false;
    await power.click();
    await page.getByRole("dialog").getByText("Escolha uma voz premium").waitFor();
    assert.equal(receiver.enabled, false);
    await page.screenshot({ path: "tmp/voice-pilot/agente-voz-premium-" + width + ".png" });
    await page.getByRole("dialog").getByRole("button", { name: "Escolher voz premium" }).click();
    assert.equal(await page.title(), "voz");
    assert.equal(receiver.enabled, false);
    await power.click();
    await page.getByRole("button", { name: "Ligar com a voz padrão" }).click();
    await page.getByText("Escolha o que o agente pode fazer").waitFor();
    await page.screenshot({ path: "tmp/voice-pilot/agente-escolher-" + width + ".png" });
    await page.getByRole("button", { name: "Receber ligações" }).click();
    await page.getByText("Pronto para atender").waitFor();
    assert.equal(receiver.enabled, true);
    receiver.status = "connecting";
    await page.getByText("Conectando a voz").waitFor({ timeout: 12000 });
    assert.equal(await page.getByText("Não vai atender agora").count(), 0);
    await page.screenshot({ path: "tmp/voice-pilot/agente-conectando-" + width + ".png" });
    receiver.status = "ready";
    Object.assign(receiver, { live: false, price: null, voice: "clone" });
    assert.equal(await page.locator("details,dialog").count(), 0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.goto("http://localhost:31732/?agent-off");
    await page.getByText("WhatsApp desconectado").waitFor();
    assert.equal(await page.locator("button[aria-pressed]").count(), 0);
    await page.goto("http://localhost:31732/?agent");
    assert.equal(
      await page
        .getByRole("button", { name: /Contatos|Drive|Pós-reunião/ })
        .count(),
      0,
    );
    await page.goto("http://localhost:31732/");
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
    await page.goto("http://localhost:31732/?client");
    await page.getByText("Atendida · 00:01:37").first().waitFor();
    assert.equal(await page.getByRole("button",{name:"Histórico do SDR"}).count(),0);
    assert.equal(await page.getByRole("switch").count(),0);
    await page.getByRole("button",{name:"Listas e campanhas"}).click();
    assert.equal(await page.getByRole("link",{name:"Abrir campanhas oficiais"}).getAttribute("href"),"/dashboard/chat-meta?tab=campaigns");
    await page.getByRole("button",{name:"Importar arquivo"}).click();
    await page.getByLabel("Nome da lista").fill("Planilha de teste");
    await page.getByLabel("Arquivo da lista").setInputFiles({name:"teste.csv",mimeType:"text/csv",buffer:Buffer.from("nome;telefone\nContato Demo;5511999990000")});
    await page.getByRole("button",{name:"Conferir contatos"}).click();
    await page.getByText("Confira antes de salvar").waitFor();
    assert.equal(await page.locator("dialog").count(),0);
    assert.deepEqual(errors, []);
    console.log(width, "px: dashboard, SDR, importação, comportamento e Google OK");
    await page.close();
  }
} finally {
  await browser.close();
}
