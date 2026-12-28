import "server-only";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listOperationUnits } from "@/lib/admin/operation-units";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { runAsAdmin } from "@/lib/supabase/acting-admin";
import { panelActions, panelContracts } from "./catalog";
import { createMaxFile, describeFiles, loadFiles, readFileFields, type FileFields } from "./files";
import { panelHandlers } from "./handlers";
import { carriesSecret, compact, decide, pickPart, withoutSecrets, type Level } from "./policy";
import { productForm } from "./products";

type Row = Record<string, unknown>;
type Handler = (request: NextRequest, context: { params: Promise<Row> }) => Promise<Response>;
type Order = { route: string; params: Row; path: string; query: string; method: string; action: string; body: Row; unitId?: string; files?: FileFields };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const table = "max_panel_changes", waitingMinutes = 5, hourlyLimit = 120;
const record = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Row;
/** Here a dictated text is enough: it becomes the file. */
const textAsFile = ["/api/admin/whatsapp/internal/knowledge", "/api/dashboard/knowledge"];

export function findRoute(path: string) {
  const parts = path.split("/");
  const fits = Object.keys(panelContracts).filter(r => !r.includes("[...")).flatMap(route => {
    const pieces = route.split("/");
    if (pieces.length !== parts.length || !pieces.every((p, i) => p === parts[i] || (p.startsWith("[") && /^[\w-]{1,80}$/.test(parts[i])))) return [];
    return [{ route, params: Object.fromEntries(pieces.flatMap((p, i) => p.startsWith("[") ? [[p.slice(1, -1), parts[i]]] : [])) as Row }];
  });
  // "/plans/presets" is its own route, not a plan called "presets".
  return fits.sort((a, b) => Object.keys(a.params).length - Object.keys(b.params).length)[0] ?? null;
}
/** Max does not invent identifiers: "$uuid" is a new one and "$company" is the company in use. */
function filled(value: unknown, company: string): unknown {
  if (value === "$uuid") return randomUUID();
  if (value === "$company") return company;
  if (Array.isArray(value)) return value.map(v => filled(v, company));
  return value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, filled(v, company)])) : value;
}
export async function readOrder(input: Row, fallback: string): Promise<Order> {
  const [path = "", inline = ""] = String(input.path ?? "").trim().split("?");
  const found = findRoute(path);
  if (!found) throw Error("Essa rota não existe no painel. Procure em panel_actions.");
  const method = String(input.method ?? fallback).toUpperCase();
  if (!panelContracts[found.route][method]) throw Error(`Esta rota aceita ${Object.keys(panelContracts[found.route]).join(", ")}.`);
  const units = await listOperationUnits();
  const unit = input.unitId === undefined ? units[0] : units.find(u => u.id === input.unitId);
  if (!unit) throw Error("Só as empresas da própria ConnectyHub. Para clientes use as operações de clientes.");
  const search = new URLSearchParams([...new URLSearchParams(inline)].map(([k, v]) => [k, String(filled(v, unit.id))]));
  for (const [k, v] of Object.entries(record(filled(record(input.params), unit.id)))) for (const item of Array.isArray(v) ? v : [v]) if (item !== null && item !== undefined) search.append(k, String(item));
  const body = record(filled(record(input.input), unit.id));
  if (carriesSecret(body) || carriesSecret(search.toString())) throw Error("O pedido traz senha ou chave. Isso só o dono digita, na tela.");
  // Inside the client area only the companies of the ConnectyHub itself, whatever the field is called.
  if (found.route.startsWith("/api/dashboard")) for (const id of [body.companyId, body.organizationId, body.company_id, search.get("companyId"), search.get("organizationId")])
    if (id !== undefined && id !== null && !units.some(u => u.id === id)) throw Error("Esta empresa não é da operação da ConnectyHub.");
  const files = readFileFields(input.files, panelContracts[found.route][method].form?.files ?? []);
  const action = [body.action, search.get("action"), search.get("op")].find(a => typeof a === "string") as string | undefined;
  return { ...found, path, query: search.toString(), method, action: action ?? "", body, unitId: unit.id, ...(files ? { files } : {}) };
}
/** The panel's screens send a form, not JSON, wherever a file may go along. */
async function formFor(client: SupabaseClient, order: Order, device: string) {
  const form = new FormData();
  const { text, fileName, ...rest } = order.body;
  const written = textAsFile.includes(order.route) && !order.files;
  if (written) {
    if (typeof text !== "string" || text.trim().length < 10) throw Error("Mande o conteúdo em text, com pelo menos 10 letras, ou um arquivo em attach.");
    form.set("file", new File([text], String(fileName ?? "conteudo.txt").replace(/(\.txt)?$/i, ".txt"), { type: "text/plain" }));
  }
  // Editing a product replaces the whole record: what Max did not mention stays as it is now.
  const values = { ...await productForm(client, order.route, order.body, order.unitId, order.params), ...(textAsFile.includes(order.route) ? rest : order.body) };
  for (const [k, v] of Object.entries(values)) if (v !== null && v !== undefined) form.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  if (order.files) for (const { field, file } of await loadFiles(client, order.files, device)) form.append(field, file);
  return form;
}
async function call(client: SupabaseClient, order: Order, actor: string, device: string) {
  const load = panelHandlers[order.route];
  const handler = load && (await load())[order.method] as Handler | undefined;
  if (!handler) throw Error("Ação indisponível nesta versão.");
  const base = getAppBaseUrl(), headers = new Headers({ origin: new URL(base).origin, "sec-fetch-site": "same-origin", "x-company": order.unitId ?? "", "x-forwarded-for": "max", accept: "application/json" });
  let body: BodyInit | undefined;
  if (order.method !== "GET") {
    const accepts = panelContracts[order.route]?.[order.method]?.form;
    // Some routes take both: an action goes as JSON, a record or a file goes as a form.
    if (accepts && (!accepts.json || order.files || !order.action)) body = await formFor(client, order, device);
    else { body = JSON.stringify(order.body); headers.set("content-type", "application/json"); }
  }
  const request = new NextRequest(`${base}${order.path}${order.query ? `?${order.query}` : ""}`, { method: order.method, headers, body });
  const response = await runAsAdmin({ userId: actor, unitId: order.unitId }, () => handler(request, { params: Promise.resolve(order.params) }));
  if (!response.headers.get("content-type")?.includes("json")) {
    await response.body?.cancel().catch(() => undefined);
    return { status: response.status, data: { aviso: response.status >= 300 && response.status < 400 ? "Isto abre outra página. Só na tela." : "A resposta é um arquivo. Só na tela." } as unknown };
  }
  return { status: response.status, data: await response.json() as unknown };
}
const errorOf = (data: unknown) => { const e = record(data).error; return typeof e === "string" ? e : typeof record(e).message === "string" ? String(record(e).message) : "O painel recusou."; };

/** Changing one passage never requires rewriting the whole text: a long prompt retold by voice loses parts. */
export function applyEdits(text: string, raw: unknown) {
  const edits = (Array.isArray(raw) ? raw : []).map(record);
  if (!edits.length || edits.length > 12) throw Error("Mande de 1 a 12 trechos em edits.");
  const changes: { antes: string; depois: string }[] = [];
  let next = text;
  for (const e of edits) {
    if (typeof e.find !== "string" || typeof e.replace !== "string") throw Error("Cada trecho precisa de find e replace.");
    const find = e.find, replace = e.replace;
    if (!find) next = `${next.trimEnd()}\n\n${replace.trim()}`;
    else {
      const times = next.split(find).length - 1;
      if (times !== 1) throw Error(times ? "Esse trecho aparece mais de uma vez. Mande um trecho maior." : "Não achei esse trecho exato. Leia as instruções de novo.");
      next = next.replace(find, () => replace);
    }
    changes.push({ antes: find, depois: replace });
  }
  if (next.trim().length < 40) throw Error("As instruções ficariam vazias.");
  return { next, changes };
}
async function withEdits(client: SupabaseClient, order: Order, edits: unknown, actor: string, device: string) {
  const inner = order.route === "/api/admin/whatsapp/internal", direct = order.route === "/api/admin/agents/[agentId]/prompt";
  if (order.method !== "PATCH" || (!inner && !direct)) throw Error("edits serve só para instruções de agentes.");
  let id = String(order.params.agentId ?? "");
  if (inner) {
    if (!order.body.sectorId) throw Error("Informe sectorId do agente.");
    const state = await call(client, { ...order, method: "GET", query: new URLSearchParams({ sectorId: String(order.body.sectorId) }).toString(), body: {} }, actor, device);
    if (record(state.data).selectedCompanyId !== order.body.sectorId) throw Error("Setor não encontrado.");
    id = String(record(record(state.data).agent).id ?? "");
  }
  const agent = uuid.test(id) ? await client.from("agent_registry").select("prompt").eq("id", id).maybeSingle() : null;
  if (typeof agent?.data?.prompt !== "string") throw Error("Não consegui ler as instruções atuais.");
  const { next, changes } = applyEdits(agent.data.prompt, edits);
  return { order: { ...order, body: { ...order.body, [inner ? "agentPrompt" : "prompt"]: next } }, changes, before: agent.data.prompt as string };
}

async function perform(client: SupabaseClient, id: string, order: Order, actor: string, device: string, changes?: unknown) {
  let state = "uncertain", status = 0, data: unknown = null;
  try {
    ({ status, data } = await call(client, order, actor, device));
    state = status < 300 ? "done" : status >= 500 || record(data).uncertain === true ? "uncertain" : "refused";
  } catch (e) { data = { error: e instanceof Error && e.message.length < 300 ? e.message : "Falha ao executar." }; }
  const answer = compact(withoutSecrets(data), 5000);
  // The code of an upload is for the computer that asked, never for the history.
  const kept = order.route === "/api/dashboard/social/phone-upload" ? { id: record(answer).id } : answer;
  const note = await client.from(table).update({ state, result: { status, answer: compact(kept, 2500) }, finished_at: new Date().toISOString() }).eq("id", id);
  if (note.error) console.error("max_panel_changes", note.error.message);
  return {
    receiptId: id, state, applied: state === "done", ...(changes ? { changes } : {}),
    ...(state === "done" ? { answer } : { error: errorOf(data) }),
    ...(state === "uncertain" ? { notice: "Não sei se foi aplicado. Leia a situação atual antes de repetir." } : {}),
  };
}

export async function maxPanelGateway(client: SupabaseClient, input: Row, actor: string, device: string) {
  if (input.action === "panel_actions") return panelActions(typeof input.query === "string" ? input.query : "");
  if (input.action === "panel_receipts") {
    const rows = await client.from(table).select("id,route,action,level,state,result,created_at").eq("device", device).order("created_at", { ascending: false }).limit(uuid.test(String(input.receiptId)) ? 50 : 10);
    if (rows.error) throw Error("Recibos indisponíveis.");
    return { receipts: input.receiptId ? rows.data.filter(r => r.id === input.receiptId) : rows.data.map(({ result, ...r }) => ({ ...r, status: record(result).status })) };
  }
  try {
    if (input.action === "panel_file") return await createMaxFile(client, input, actor, device);
    if (input.action === "panel_cancel" || input.action === "panel_confirm") {
      const run = input.action === "panel_confirm";
      if (!uuid.test(String(input.receiptId))) throw Error("Recibo inválido.");
      // One update decides it: a second yes for the same request finds nothing waiting.
      const taken = await client.from(table).update(run ? { state: "running" } : { state: "cancelled", finished_at: new Date().toISOString() })
        .eq("id", String(input.receiptId)).eq("device", device).eq("actor", actor).eq("state", "waiting")
        .gt("created_at", new Date(Date.now() - waitingMinutes * 60000).toISOString()).select("request").maybeSingle();
      if (taken.error || !taken.data) throw Error("Esse pedido já foi decidido ou venceu. Prepare de novo.");
      if (!run) return { state: "cancelled", receiptId: input.receiptId };
      const order = taken.data.request.order as Order;
      // The rules may have changed between the question and the answer.
      if (decide(order.route, order.method, order.action, order.body) === "blocked") throw Error("Esta ação só na tela.");
      return await perform(client, String(input.receiptId), order, actor, device, taken.data.request.changes);
    }
    let order = await readOrder(input, input.action === "panel_open" ? "GET" : "POST"), changes: unknown, before: string | undefined;
    const level: Level = decide(order.route, order.method, order.action, order.body);
    if (level === "blocked") throw Error("Esta parte só na tela: senhas, chaves, cartões, conexões de conta e acessos ficam com o dono.");
    if (input.action === "panel_open") {
      if (level !== "read") throw Error("Isto muda o painel. Use panel_change.");
      const { status, data } = await call(client, order, actor, device);
      if (status >= 400) return { error: errorOf(data), status };
      const clean = withoutSecrets(data), part = typeof input.pick === "string" && input.pick ? pickPart(clean, input.pick) : clean;
      return { route: order.route, answer: compact(part, typeof part === "string" ? 26000 : 14000) };
    }
    if (level === "read") throw Error("Isto é leitura. Use panel_open.");
    if (input.edits !== undefined) ({ order, changes, before } = await withEdits(client, order, input.edits, actor, device));
    // Checked now, so that the yes of the owner never meets a file that did not arrive.
    const attached = order.files ? await describeFiles(client, order.files, device) : undefined;
    const recent = await client.from(table).select("id", { count: "exact", head: true }).eq("device", device).gt("created_at", new Date(Date.now() - 3600000).toISOString());
    if (recent.error || (recent.count ?? 0) >= hourlyLimit) throw Error("Muitas mudanças em uma hora. Parei por segurança.");
    const id = randomUUID();
    const saved = await client.from(table).insert({ id, device, actor, route: order.path.slice(0, 300), method: order.method, action: order.action.slice(0, 80), level,
      request: { order, ...(changes ? { changes } : {}), ...(before !== undefined ? { before } : {}) }, state: level === "free" ? "running" : "waiting" });
    if (saved.error) throw Error("Não consegui registrar o pedido. Nada foi mudado.");
    if (level === "free") return await perform(client, id, order, actor, device, changes);
    return { state: "waiting", receiptId: id, expiresInSeconds: waitingMinutes * 60, summary: { route: order.path, method: order.method, action: order.action, input: compact(withoutSecrets(order.body), 3000), ...(attached ? { files: attached } : {}), ...(changes ? { changes } : {}) },
      notice: "Ainda não fiz. Diga em uma frase o que vai acontecer, com o valor exato quando houver dinheiro, e pergunte se pode." };
  } catch (e) { return { error: e instanceof Error && e.message.length < 400 ? e.message : "Não foi possível concluir." }; }
}
