"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Link2, Package, RefreshCw, Trash2 } from "lucide-react";
import { whatsappConversionEvents } from "@/lib/meta/whatsapp-conversion-events";
import { officialField as field, officialPrimary as primary, officialSecondary as secondary } from "./meta-whatsapp-types";

export const measurementEndpoint = "/api/dashboard/integrations/meta/whatsapp/measurement";

type NumberState = {
  phone_number_id: string; waba_id: string; display_phone: string; verified_name: string;
  events_permission: boolean; catalog_permission: boolean;
  measurement: { dataset_id: string | null; enabled: boolean } | null;
};
type EventRow = { id: string; event_name: string; event_id: string; status: string; source: string; error_message: string | null; created_at: string; receipt: { attribution?: string } | null };
type Catalog = { id: string; name: string | null };
type Batch = { id: string; catalog_id: string; item_count: number; status: string; created_at: string };
type Product = { id: string | null; title: string | null; price: string | null; availability: string | null; visibility: string | null };
type State = { catalogReview?: boolean; numbers: NumberState[]; events: EventRow[]; catalogs: Catalog[]; batches: Batch[] };

const eventLabels: Record<string, string> = {
  Purchase: "Compra", LeadSubmitted: "Lead enviado", QualifiedLead: "Lead qualificado", InitiateCheckout: "Início de compra",
  AddToCart: "Adicionou ao carrinho", ViewContent: "Viu produto", OrderCreated: "Pedido criado", OrderShipped: "Pedido enviado",
  OrderDelivered: "Pedido entregue", OrderCanceled: "Pedido cancelado", OrderReturned: "Pedido devolvido", CartAbandoned: "Carrinho abandonado",
  RatingProvided: "Avaliação enviada", ReviewProvided: "Comentário enviado",
};
const statusLabels: Record<string, string> = { pending: "Na fila", sending: "Enviando", sent: "Enviado à Meta", failed: "Falhou", cancelled: "Cancelado", processing: "Processando", finished: "Concluído" };

async function request<T>(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Não foi possível concluir.");
  return data as T;
}
const post = <T,>(body: Record<string, unknown>) => request<T>(measurementEndpoint, { method: "POST", body: JSON.stringify(body) });

export function MetaMeasurementCatalog() {
  const [state, setState] = useState<State | null>(null), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    let alive = true;
    request<State>(measurementEndpoint)
      .then((data) => { if (alive) { setState(data); setError(""); } })
      .catch((e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [version]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true); setError(""); setNotice("");
    try { await action(); setNotice(done); load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-6 p-4 sm:p-6" aria-label="Medição e catálogo">
      <header>
        <h2 className="text-xl font-bold text-slate-900">Medição e catálogo</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Mostre à Meta quais conversas dos seus anúncios viraram venda ou lead qualificado, e mantenha o catálogo do WhatsApp em dia.
          Os dois recursos usam a conta Meta da sua empresa e respeitam as permissões que você autorizou.
        </p>
      </header>
      {notice && <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm text-blue-700">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!state && !error && <p role="status" className="text-sm text-slate-500">Carregando…</p>}
      {state && !state.numbers.length && <p className="rounded-xl border border-dashed border-blue-200 p-6 text-sm text-slate-600">Conecte um número do WhatsApp oficial para usar a medição e o catálogo.</p>}
      {state && state.numbers.length > 0 && (
        <>
          {!state.catalogReview && <Measurement state={state} busy={busy} run={run} />}
          <CatalogPanel state={state} busy={busy} run={run} />
        </>
      )}
    </section>
  );
}

type PanelProps = { state: State; busy: boolean; run: (action: () => Promise<unknown>, done: string) => Promise<void> };

function Measurement({ state, busy, run }: PanelProps) {
  const [number, setNumber] = useState(state.numbers[0].phone_number_id), [phone, setPhone] = useState(""), [eventName, setEventName] = useState("QualifiedLead"), [value, setValue] = useState("");
  const selected = state.numbers.find((item) => item.phone_number_id === number) ?? state.numbers[0];
  const enabled = selected.measurement?.enabled === true;
  function record() {
    const amount = value ? Number(value.replace(",", ".")) : undefined;
    return post({
      action: "record_conversion", phone_number_id: selected.phone_number_id, phone, event_name: eventName,
      // One id per operator action: a double click is not counted twice.
      event_id: `panel-${crypto.randomUUID()}`,
      ...(amount !== undefined ? { custom_data: { value: amount, currency: "BRL" } } : {}),
    });
  }
  return (
    <article className="space-y-4 rounded-2xl border border-blue-100 bg-white p-4">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900"><BarChart3 size={18} className="text-blue-600" />Conversões do WhatsApp</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-slate-600">Número
          <select className={`${field} mt-1`} value={selected.phone_number_id} onChange={(e) => setNumber(e.target.value)}>
            {state.numbers.map((item) => <option key={item.phone_number_id} value={item.phone_number_id}>{item.verified_name} · {item.display_phone}</option>)}
          </select>
        </label>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${enabled ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>{enabled ? "Medição ligada" : "Medição desligada"}</span>
        {selected.events_permission
          ? <button type="button" className={enabled ? secondary : primary} disabled={busy} onClick={() => void run(() => post({ action: "set_measurement", phone_number_id: selected.phone_number_id, enabled: !enabled }), enabled ? "Medição desligada. Eventos na fila foram cancelados." : "Medição ligada. O conjunto de dados da Meta foi criado para esta conta.")}>{enabled ? "Desligar medição" : "Ligar medição"}</button>
          : <p className="text-sm text-slate-600">Para ligar, reconecte o número e autorize <strong>eventos de conversão</strong> na tela da Meta.</p>}
      </div>
      {enabled && (
        <div className="space-y-3 rounded-xl bg-blue-50/40 p-3">
          <p className="text-sm text-slate-700">Registrar uma conversão de um contato. Se ele chegou por um anúncio de clique para WhatsApp nos últimos 7 dias, a Meta atribui ao anúncio.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-slate-600">Telefone do contato<input className={`${field} mt-1`} value={phone} placeholder="+5511999990000" onChange={(e) => setPhone(e.target.value)} /></label>
            <label className="text-xs text-slate-600">Evento
              <select className={`${field} mt-1`} value={eventName} onChange={(e) => setEventName(e.target.value)}>
                {whatsappConversionEvents.map((name) => <option key={name} value={name}>{eventLabels[name] ?? name}</option>)}
              </select>
            </label>
            <label className="text-xs text-slate-600">Valor em R$ {eventName === "Purchase" ? "(obrigatório)" : "(opcional)"}<input className={`${field} mt-1 w-32`} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></label>
            <button type="button" className={primary} disabled={busy || !phone} onClick={() => void run(record, "Conversão registrada. Ela será enviada à Meta em até um minuto.")}>Registrar conversão</button>
          </div>
        </div>
      )}
      {state.events.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-slate-500"><tr><th className="py-1">Evento</th><th>Origem</th><th>Situação</th><th>Quando</th></tr></thead>
          <tbody>{state.events.map((row) => (
            <tr key={row.id} className="border-t border-slate-100">
              <td className="py-2">{eventLabels[row.event_name] ?? row.event_name}{row.receipt?.attribution === "ad_click" && <span className="ml-2 text-xs text-blue-600">via anúncio</span>}</td>
              <td>{row.source === "api" ? "API" : row.source === "panel" ? "Painel" : "Pedido"}</td>
              <td className={row.status === "sent" ? "text-green-700" : row.status === "failed" ? "text-red-700" : "text-slate-600"} title={row.error_message ?? undefined}>{statusLabels[row.status] ?? row.status}</td>
              <td className="text-slate-500">{new Date(row.created_at).toLocaleString("pt-BR")}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </article>
  );
}

const emptyProduct = { id: "", title: "", description: "", price: "", link: "", image_link: "" };

function CatalogPanel({ state, busy, run }: PanelProps) {
  const [available, setAvailable] = useState<Array<Catalog & { linked: boolean }> | null>(null), [catalog, setCatalog] = useState(state.catalogs[0]?.id ?? "");
  const [products, setProducts] = useState<Product[] | null>(null), [product, setProduct] = useState(emptyProduct), [error, setError] = useState("");
  const permission = state.numbers.some((item) => item.catalog_permission);
  const [productsVersion, setProductsVersion] = useState(0);
  useEffect(() => {
    if (!catalog) return;
    let alive = true;
    request<{ data: Product[] }>(`${measurementEndpoint}?catalog=${encodeURIComponent(catalog)}`)
      .then((data) => { if (alive) { setProducts(data.data); setError(""); } })
      .catch((e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [catalog, productsVersion, state]);

  return (
    <article className="space-y-4 rounded-2xl border border-blue-100 bg-white p-4">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900"><Package size={18} className="text-blue-600" />Catálogo do WhatsApp</h3>
      {state.catalogReview && <p className="text-sm text-blue-800">Ambiente de avaliação · Use apenas o catálogo ConnectyHub - Meta Review e um código de teste como CH-DEMO-01.</p>}
      {!permission && <p className="text-sm text-slate-600">Para gerenciar produtos, reconecte o número e autorize o <strong>catálogo</strong> na tela da Meta.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-end gap-3">
        {state.catalogs.length > 0 && (
          <label className="text-xs text-slate-600">Catálogo vinculado
            <select className={`${field} mt-1`} value={catalog} onChange={(e) => setCatalog(e.target.value)}>
              {state.catalogs.map((item) => <option key={item.id} value={item.id}>{item.name ?? item.id}</option>)}
            </select>
          </label>
        )}
        <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => setAvailable((await request<{ catalogs: Array<Catalog & { linked: boolean }> }>(`${measurementEndpoint}?view=waba_catalogs`)).catalogs), "Catálogos da sua conta do WhatsApp carregados.")}><Link2 size={15} />Vincular catálogo</button>
        {catalog && <button type="button" className={secondary} disabled={busy} onClick={() => setProductsVersion((value) => value + 1)}><RefreshCw size={15} />Atualizar produtos</button>}
      </div>
      {available && (
        <ul className="space-y-2">
          {!available.length && <li className="text-sm text-slate-600">Nenhum catálogo conectado a esta conta do WhatsApp. Crie um no Gerenciador de Comércio da Meta e conecte ao WhatsApp.</li>}
          {available.map((item) => (
            <li key={item.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-2 text-sm">
              <span>{item.name}</span>
              {item.linked ? <span className="text-xs text-green-700">Vinculado</span>
                : <button type="button" className={primary} disabled={busy} onClick={() => void run(async () => { await post({ action: "link_catalog", catalog_id: item.id }); setCatalog(item.id); setAvailable(null); }, "Catálogo vinculado.")}>Vincular</button>}
            </li>
          ))}
        </ul>
      )}
      {catalog && permission && (
        <form className="grid gap-2 rounded-xl bg-blue-50/40 p-3 sm:grid-cols-3" onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await post({ action: "upsert_products", catalog_id: catalog, items: [{ ...product, price: Number(product.price.replace(",", ".")) }] });
            setProduct(emptyProduct);
          }, "Produto enviado à Meta. A atualização aparece no catálogo em alguns minutos.");
        }}>
          <p className="text-sm font-medium text-slate-800 sm:col-span-3">Adicionar ou atualizar produto</p>
          {([["id", "Código do produto (SKU)"], ["title", "Nome"], ["price", "Preço em R$"], ["description", "Descrição"], ["link", "Link do produto (https)"], ["image_link", "Link da imagem (https)"]] as const).map(([key, label]) => (
            <label key={key} className="text-xs text-slate-600">{label}<input required className={`${field} mt-1 w-full`} value={product[key]} onChange={(e) => setProduct({ ...product, [key]: e.target.value })} /></label>
          ))}
          <div className="sm:col-span-3"><button type="submit" className={primary} disabled={busy}>Salvar no catálogo</button></div>
        </form>
      )}
      {products && (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-slate-500"><tr><th className="py-1">Código</th><th>Produto</th><th>Preço</th><th>Disponibilidade</th><th /></tr></thead>
          <tbody>{products.map((item) => (
            <tr key={item.id ?? item.title} className="border-t border-slate-100">
              <td className="py-2 text-slate-500">{item.id}</td><td>{item.title}</td><td>{item.price}</td><td>{item.availability}</td>
              <td className="text-right">{item.id && permission && !state.catalogReview && <button type="button" aria-label={`Remover ${item.title ?? item.id}`} className="text-slate-400 hover:text-red-600" disabled={busy} onClick={() => void run(() => post({ action: "delete_products", catalog_id: catalog, ids: [item.id] }), "Remoção enviada à Meta.")}><Trash2 size={15} /></button>}</td>
            </tr>
          ))}</tbody>
          {!products.length && <tbody><tr><td colSpan={5} className="py-3 text-sm text-slate-500">Nenhum produto neste catálogo.</td></tr></tbody>}
        </table>
      )}
      {state.batches.length > 0 && (
        <p className="text-xs text-slate-500">Últimos envios: {state.batches.slice(0, 3).map((batch) => `${batch.item_count} item(ns) · ${statusLabels[batch.status] ?? batch.status}`).join(" · ")}</p>
      )}
    </article>
  );
}
