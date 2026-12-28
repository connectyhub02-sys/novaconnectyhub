import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const office = "11111111-1111-4111-8111-111111111111";
vi.mock("@/lib/admin/operation-units", () => ({ listOperationUnits: async () => [{ id: office }] }));
const seen = vi.hoisted(() => ({ forms: [] as { method: string; path: string; fields: Record<string, string>; files: { field: string; name: string; type: string; text: string }[] }[], json: [] as unknown[] }));
vi.mock("@/lib/max-panel/handlers", () => {
  const handler = async (r: Request) => {
    if (r.headers.get("content-type")?.includes("json")) { seen.json.push(await r.json()); return Response.json({ ok: true }); }
    const fields: Record<string, string> = {}, files = [];
    for (const [k, v] of await r.formData()) if (typeof v === "string") fields[k] = v; else files.push({ field: k, name: v.name, type: v.type, text: await v.text() });
    seen.forms.push({ method: r.method, path: new URL(r.url).pathname + new URL(r.url).search, fields, files });
    return Response.json({ ok: true });
  };
  return { panelHandlers: new Proxy({}, { get: () => async () => ({ GET: handler, POST: handler, PUT: handler, PATCH: handler }) }) };
});
const product = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/lib/max-panel/products", async original => ({ ...await original<object>(), productForm: async (_c: unknown, route: string, body: Record<string, unknown>) => route === "/api/admin/platform-products" && body.productId ? product.value : {} }));
import contracts from "@/lib/max-panel/contracts.json";
import { completeMaxFile, createMaxFile, maxFileType, openMaxFile, startMaxFile, writeMaxFilePart } from "@/lib/max-panel/files";
import { findRoute, maxPanelGateway } from "@/lib/max-panel/gateway";
import { decide, isClosedRoute } from "@/lib/max-panel/policy";
import { memoryClient } from "./helpers-memory-client";

type Row = Record<string, unknown>;
type Form = { files: string[]; fields: string[]; json?: boolean };
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex"), block = 8 * 1024 * 1024, day = 86_400_000;
let db: ReturnType<typeof memoryClient>;
const ask = (input: Row, device = "aparelho") => maxPanelGateway(db.client, input, "dono", device) as Promise<Row>;
async function send(name: string, bytes: Buffer, device = "aparelho") {
  const { id, token } = await ask({ action: "panel_file", name, size: bytes.length }, device) as { id: string; token: string };
  Object.assign(db.tables.max_files.find(r => r.id === id)!, { parts: 0, state: "waiting", hashes: null, expires_at: new Date(Date.now() + day).toISOString() });
  const parts = Array.from({ length: Math.ceil(bytes.length / block) }, (_, i) => bytes.subarray(i * block, (i + 1) * block));
  return { id, token, parts, hashes: parts.map(sha), deliver: async () => {
    await startMaxFile(db.client, token, { size: bytes.length, hashes: parts.map(sha) });
    for (const [i, p] of parts.entries()) await writeMaxFilePart(db.client, token, id, i + 1, p);
    await completeMaxFile(db.client, token, id);
    return id;
  } };
}
beforeEach(() => { db = memoryClient({}); seen.forms.length = 0; seen.json.length = 0; product.value = {}; vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://painel.test"); });

describe("o caminho do arquivo do computador até o painel", () => {
  it("chega inteiro em partes, aceita repetir uma parte e recusa conteúdo trocado", async () => {
    const bytes = Buffer.alloc(block + 1000, 7), f = await send("foto.jpg", bytes);
    expect(await openMaxFile(db.client, f.token)).toEqual({ title: "foto.jpg" });
    await startMaxFile(db.client, f.token, { size: bytes.length, hashes: f.hashes });
    await expect(completeMaxFile(db.client, f.token, f.id)).rejects.toThrow("faltam partes");
    await expect(writeMaxFilePart(db.client, f.token, f.id, 2, f.parts[1])).rejects.toThrow("anterior");
    await writeMaxFilePart(db.client, f.token, f.id, 1, f.parts[0]);
    expect(await writeMaxFilePart(db.client, f.token, f.id, 1, f.parts[0])).toMatchObject({ received: block });
    await expect(writeMaxFilePart(db.client, f.token, f.id, 2, Buffer.alloc(1000, 8))).rejects.toThrow("diferente");
    await writeMaxFilePart(db.client, f.token, f.id, 2, f.parts[1]);
    expect(await completeMaxFile(db.client, f.token, f.id)).toMatchObject({ received: bytes.length });
    await expect(startMaxFile(db.client, f.token, { size: bytes.length, hashes: [f.hashes[1], f.hashes[0]] })).rejects.toThrow("outro arquivo");
  });
  it("não guarda o código e não aceita programa nem arquivo grande demais", async () => {
    const f = await send("lista.csv", Buffer.from("Ana;5547999990000"));
    expect(JSON.stringify(db.tables)).not.toContain(f.token);
    for (const bad of ["virus.exe", "chaves.env", "sem-extensao", "script.ps1", ""]) expect(() => maxFileType(bad)).toThrow();
    expect(await ask({ action: "panel_file", name: "a.mp4", size: 101 * 1024 * 1024 })).toMatchObject({ error: expect.stringContaining("100 MB") });
  });
  it("some depois de um dia", async () => {
    const f = await send("lista.csv", Buffer.from("Ana;5547999990000")); await f.deliver();
    expect(db.stored.size).toBe(1);
    db.tables.max_files[0].expires_at = new Date(Date.now() - 1).toISOString();
    await createMaxFile(db.client, { name: "outro.png", size: 5 }, "dono", "aparelho");
    expect(db.stored.size).toBe(0); expect(db.tables.max_files[0].state).toBe("removed");
  });
});

describe("todo lugar do painel que recebe arquivo", () => {
  const places = Object.entries(contracts as unknown as Record<string, Record<string, { form?: Form }>>).flatMap(([route, methods]) => Object.entries(methods).flatMap(([method, m]) => m.form ? [{ route, method, form: m.form }] : []));
  // A new screen that takes a file through another door fails here, before it is published.
  it("é alcançado pelo Max, também quando surgir uma tela nova", () => {
    const sources = ["admin", "dashboard"].flatMap(area => readdirSync(`src/app/api/${area}`, { recursive: true, withFileTypes: true }).filter(f => f.name === "route.ts")
      .map(f => path.posix.join(f.parentPath.replaceAll("\\", "/"), f.name))).filter(f => /\.formData\(\)/.test(readFileSync(f, "utf8"))).map(f => f.slice("src/app".length, -"/route.ts".length));
    expect(sources.length).toBeGreaterThanOrEqual(15);
    expect([...new Set(places.map(p => p.route))].sort()).toEqual(sources.sort());
    for (const p of places) { expect(p.form.files.length, `${p.route}: nome do campo do arquivo não reconhecido`).toBeGreaterThan(0); expect(isClosedRoute(p.route), p.route).toBe(false); }
  });
  it.each(places.map(p => [`${p.method} ${p.route}`, p] as const))("%s recebe o arquivo como a tela manda", async (_n, p) => {
    const id = await (await send("foto.png", Buffer.from("imagem"))).deliver(), field = p.form.files[0];
    let r = await ask({ action: "panel_change", method: p.method, path: p.route.replace(/\[\w+\]/, office), input: { titulo: "x", ligado: true, lista: [1], vazio: null }, files: { [field]: id } });
    if (r.state === "waiting") { expect(r.summary).toMatchObject({ files: { [field]: ["foto.png"] } }); expect(seen.forms).toHaveLength(0); r = await ask({ action: "panel_confirm", receiptId: r.receiptId }); }
    expect(r).toMatchObject({ state: "done" });
    expect(seen.forms[0]).toMatchObject({ method: p.method, fields: { titulo: "x", ligado: "true", lista: "[1]" }, files: [{ field, name: "foto.png", type: "image/png", text: "imagem" }] });
    expect(seen.forms[0].fields).not.toHaveProperty("vazio");
  });
  it("avisa antes de perguntar quando o arquivo não chegou, é de outro computador ou o campo não existe", async () => {
    const half = (await send("foto.png", Buffer.from("x"))).id, other = await (await send("foto.png", Buffer.from("x"), "outro")).deliver(), own = await (await send("foto.png", Buffer.from("x"))).deliver();
    const change = (files: Row, route = "/api/dashboard/companies/logo") => ask({ action: "panel_change", path: route, input: {}, files });
    for (const id of [half, other]) expect(await change({ logo: id })).toMatchObject({ error: expect.stringContaining("Envie de novo") });
    expect(await change({ avatar: own })).toMatchObject({ error: expect.stringContaining("logo") });
    expect(await change({ file: own }, "/api/dashboard/agenda")).toMatchObject({ error: expect.stringContaining("não recebe") });
    expect(db.tables.max_panel_changes ?? []).toHaveLength(0);
  });
});

describe("produtos, modelos e disparo", () => {
  it("cadastra rascunho na hora e pergunta antes de pôr à venda ou mudar um produto", () => {
    const own = "/api/admin/platform-products", shop = "/api/dashboard/sales-catalog";
    expect(decide(own, "POST", "", { status: "draft", marketplaceStatus: "hidden" })).toBe("free");
    expect(decide(shop, "POST", "", { status: "draft" })).toBe("free");
    // The panel publishes when the status is missing, so silence is not a draft.
    for (const [r, m, b] of [[own, "POST", {}], [own, "POST", { status: "draft" }], [own, "POST", { status: "active", marketplaceStatus: "hidden" }], [own, "PATCH", { productId: "x", status: "draft", marketplaceStatus: "hidden" }], [shop, "POST", {}], [shop, "POST", { itemId: "x", status: "draft" }]] as [string, string, Row][])
      expect(decide(r, m, "", b), JSON.stringify(b)).toBe("confirm");
  });
  it("mudar só o preço mantém o resto do cadastro", async () => {
    product.value = { name: "Curso", commercialDescription: "Completo", price: "97,00", skus: [{ skuCode: "A" }], stockQuantity: null };
    const r = await ask({ action: "panel_change", method: "PATCH", path: "/api/admin/platform-products", input: { productId: office, price: "147,00" } });
    expect(r.summary).toMatchObject({ input: { productId: office, price: "147,00" } });
    await ask({ action: "panel_confirm", receiptId: r.receiptId });
    expect(seen.forms[0].fields).toEqual({ name: "Curso", commercialDescription: "Completo", price: "147,00", skus: '[{"skuCode":"A"}]', productId: office });
  });
  it("nenhum campo da tela de produto fica fora do que é preservado", () => {
    const keys = (file: string, from: string) => { const text = readFileSync(file, "utf8"), i = text.indexOf(from); return text.slice(i, text.indexOf("\n}", i)); };
    const lib = readFileSync("src/lib/max-panel/products.ts", "utf8"), has = (k: string) => new RegExp(`\\b${k}:`).test(lib);
    const own = [...keys("src/components/connectyhub-os/platform-products-console.tsx", "function createDraft").matchAll(/^ {4}(\w+):/gm)].map(m => m[1]);
    const shop = [...readFileSync("src/components/connectyhub-os/sales-catalog-console.tsx", "utf8").matchAll(/^ {4,6}formData\.set\("(\w+)"/gm)].map(m => m[1]);
    expect(own.length).toBeGreaterThan(40); expect(shop.length).toBeGreaterThan(40);
    // Identity, photos and the assembly are already kept by the route itself when they are not sent. The last ones belong to the import form.
    const kept = ["productId", "companyId", "itemId", "keepMediaIds", "foodComposition", "sourceKind", "sourcePlatform", "targetMode", "defaultSalesDestination", "text", "assignedAgentIds", "sourceUrl"];
    expect([...own, ...shop].filter(k => !kept.includes(k) && !has(k))).toEqual([]);
  });
  it("prepara o disparo sem perguntar, mas criar modelo, salvar lista e começar perguntam", async () => {
    const w = "/api/dashboard/integrations/meta/whatsapp";
    expect(decide(w, "POST", "campaign_prepare")).toBe("free");
    expect(decide(w, "POST", "campaign_action", { operation: "pause" })).toBe("free");
    for (const [a, b] of [["create_template", {}], ["send", {}], ["campaign_action", { operation: "start" }], ["campaign_action", { operation: "cancel" }], ["delete_template", {}]] as [string, Row][]) expect(decide(w, "POST", a, b), a).toBe("confirm");
    expect(decide(`${w}/lists`, "POST", "save")).toBe("confirm");
    const id = await (await send("contatos.csv", Buffer.from("Ana;5547999990000"))).deliver();
    await ask({ action: "panel_open", method: "POST", path: `${w}/lists`, input: { action: "preview" }, files: { file: id } });
    expect(seen.forms[0]).toMatchObject({ fields: { action: "preview" }, files: [{ field: "file", type: "text/csv" }] });
    await ask({ action: "panel_change", path: w, input: { action: "campaign_prepare", sender: "1" } });
    expect(seen.json).toEqual([{ action: "campaign_prepare", sender: "1" }]);
  });
  it("as rotas ensinadas existem", () => { for (const r of ["/api/admin/platform-products", "/api/dashboard/sales-catalog"]) { expect(findRoute(r)).not.toBeNull(); expect((contracts as unknown as Record<string, Row>)[r]).toHaveProperty("GET"); } });
});
