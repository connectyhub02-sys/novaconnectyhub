"use client";
import { useEffect, useState } from "react";
import { ClipboardList, Copy, FileSpreadsheet, Film, Heart, ShoppingCart, Users } from "lucide-react";
import { hashContacts, readContacts } from "@/lib/meta/audience-file";
import { formEvents, videoEvents } from "@/lib/meta/ads-planning-model";
import { adInput } from "./meta-ad-parts";
import { planningUrl } from "./meta-ads-planning";

type Audience = { id: string; name: string; subtype: string; size: number | null };
type Source = { id: string; name: string; origin: string; picture?: string | null; created?: string | null };
type Kind = "crm" | "file" | "site" | "engagement" | "video" | "form" | "lookalike";
const kinds: { id: Kind; label: string; hint: string; Icon: typeof Users }[] = [
  { id: "crm", label: "Clientes do CRM", hint: "Contatos do seu CRM, criptografados. Para anunciar de novo ou excluir quem já comprou.", Icon: Users },
  { id: "file", label: "Planilha de clientes", hint: "Uma lista sua (CSV ou colada) com telefone e/ou e-mail. Criptografada no seu computador.", Icon: FileSpreadsheet },
  { id: "site", label: "Visitantes da loja", hint: "Quem visitou, pôs no carrinho ou comprou na sua loja (Pixel).", Icon: ShoppingCart },
  { id: "engagement", label: "Engajou no Instagram ou Facebook", hint: "Quem curtiu, comentou, salvou ou mandou mensagem.", Icon: Heart },
  { id: "video", label: "Assistiu aos seus vídeos", hint: "Quem viu um vídeo da Página ou de um anúncio, por poucos segundos ou até o fim.", Icon: Film },
  { id: "form", label: "Abriu o formulário", hint: "Quem abriu e não enviou, para chamar de novo, ou quem enviou, para excluir.", Icon: ClipboardList },
  { id: "lookalike", label: "Semelhante", hint: "Pessoas parecidas com um público que você já tem (ex.: compradores).", Icon: Copy },
];
const subtypeLabel: Record<string, string> = { CUSTOM: "Lista de clientes", WEBSITE: "Loja (Pixel)", ENGAGEMENT: "Engajamento", LOOKALIKE: "Semelhante", IG_BUSINESS: "Instagram" };

/** Saved audiences from the ecosystem's own data, to target or exclude in any campaign. */
export function MetaAudiencesPanel({ companyId }: { companyId?: string }) {
  const url = "/api/dashboard/meta-tools?" + new URLSearchParams(companyId ? { companyId } : {});
  const [list, setList] = useState<Audience[] | null>(null), [kind, setKind] = useState<Kind>("crm"), [nonce, setNonce] = useState(0);
  const [form, setForm] = useState({ name: "", segment: "buyers", consent: false, event: "PageView", days: 30, source: "instagram", origin: "", percent: 1, url: "", videos: [] as string[], videoEvent: "video_view_50_percent", forms: [] as string[], formEvent: "lead_generation_dropoff" });
  const [sources, setSources] = useState<Partial<Record<"video" | "form", { items: Source[]; note: string }>>>({});
  const [sheet, setSheet] = useState<{ rows: [string, string][]; skipped: number; tooMany: boolean; file: string } | null>(null);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=audiences", { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setList(d.audiences ?? []); })
      .catch(e => { if (!abort.signal.aborted) { setList([]); setError(e instanceof Error ? e.message : "Não foi possível ler os públicos."); } });
    return () => abort.abort();
  }, [url, nonce]);
  const need = (kind === "video" || kind === "form") && !sources[kind] ? kind : null;
  useEffect(() => {
    if (!need) return;
    const abort = new AbortController();
    fetch(`${planningUrl(companyId)}&view=${need === "video" ? "videos" : "forms"}`, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error);
      const items: Source[] = need === "video" ? d.videos : (d.forms ?? []).map((f: { id: string; name: string; status: string }) => ({ id: f.id, name: f.name, origin: f.status === "ACTIVE" ? "" : "Arquivado" }));
      setSources(s => ({ ...s, [need]: { items, note: d.partial ? "A Meta liberou só uma parte dos vídeos agora." : "" } })); })
      .catch(e => { if (!abort.signal.aborted) setSources(s => ({ ...s, [need]: { items: [], note: e instanceof Error && e.message ? e.message : "Não foi possível carregar a lista." } })); });
    return () => abort.abort();
  }, [need, companyId]);
  const picker = (key: "videos" | "forms", source: "video" | "form", empty: string) => { const data = sources[source]; return <div>
    {!data ? <p className="text-xs text-slate-500">Carregando…</p> : <>{data.note && <p className="mb-1 text-xs text-amber-800">{data.note}</p>}
      {!data.items.length && !data.note && <p className="text-xs text-slate-500">{empty}</p>}
      {data.items.length > 0 && <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">{data.items.map(v => <li key={v.id}><label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-xs hover:bg-slate-50">
        <input type="checkbox" checked={form[key].includes(v.id)} onChange={() => set({ [key]: form[key].includes(v.id) ? form[key].filter(x => x !== v.id) : [...form[key], v.id].slice(0, 50) })}/>
        {v.picture && <img src={v.picture} alt="" className="size-9 rounded object-cover"/>}{/* eslint-disable-line @next/next/no-img-element -- Meta CDN */}
        <span className="min-w-0 flex-1 truncate">{v.name}</span><span className="shrink-0 text-slate-500">{[v.origin, v.created ? new Date(v.created).toLocaleDateString("pt-BR") : ""].filter(Boolean).join(" · ")}</span></label></li>)}</ul>}</>}</div>; };
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  async function create() {
    setBusy(true); setError(""); setMessage("");
    let rows: [string, string][] = [];
    if (kind === "file" && sheet) { setMessage("Criptografando os contatos no seu computador…"); rows = await hashContacts(sheet.rows); }
    const body = { name: form.name.trim(), kind, ...(kind === "crm" ? { segment: form.segment, consent: form.consent } : {}), ...(kind === "file" ? { rows, consent: form.consent } : {}),
      ...(kind === "site" ? { event: form.event, days: form.days, ...(form.url.trim() ? { url_contains: form.url.trim() } : {}) } : {}),
      ...(kind === "video" ? { video_ids: form.videos, video_event: form.videoEvent } : {}), ...(kind === "form" ? { form_ids: form.forms, form_event: form.formEvent, days: Math.max(1, Math.min(90, form.days)) } : {}),
      ...(kind === "engagement" ? { source: form.source, days: form.days } : {}), ...(kind === "lookalike" ? { origin_audience_id: form.origin, percent: form.percent } : {}) };
    try {
      const r = await fetch(url + "&action=create_audience", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível criar.");
      setMessage(`Público "${d.name}" criado.${d.sent ? ` ${d.sent} contatos enviados criptografados.` : ""} ${d.note ?? "Ele aparece nas campanhas em Público e posicionamentos."}`);
      setForm({ ...form, name: "" }); setSheet(null); setNonce(n => n + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar."); }
    finally { setBusy(false); }
  }
  const ready = form.name.trim().length > 1 && (kind !== "crm" || form.consent) && (kind !== "file" || (form.consent && (sheet?.rows.length ?? 0) >= 20)) && (kind !== "lookalike" || form.origin) && (kind !== "video" || form.videos.length > 0) && (kind !== "form" || form.forms.length > 0);
  return <section aria-label="Públicos" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div><h2 className="font-semibold text-slate-900">Públicos do seu ecossistema</h2>
      <p className="text-xs text-slate-500">Use os dados do CRM, da loja e das redes para mostrar o anúncio a quem importa, e para não gastar com quem já comprou.</p></div>
    <div className="grid gap-2 sm:grid-cols-2">{kinds.map(({ id, label, hint, Icon }) =>
      <button key={id} type="button" onClick={() => setKind(id)} className={`flex items-start gap-3 rounded-xl border p-3 text-left ${kind === id ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 hover:border-blue-300"}`}>
        <Icon size={18} className="mt-0.5 text-blue-600"/><span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{hint}</span></span></button>)}</div>
    <div className="space-y-3 rounded-xl border border-slate-200 p-3">
      <label className="block text-xs font-medium text-slate-600">Nome do público<input className={adInput} maxLength={120} placeholder="Ex.: Compradores dos últimos meses" value={form.name} onChange={e => set({ name: e.target.value })}/></label>
      {kind === "crm" && <>
        <label className="block text-xs font-medium text-slate-600">Quais contatos<select className={adInput} value={form.segment} onChange={e => set({ segment: e.target.value })}>
          <option value="buyers">Compradores</option><option value="qualified">Qualificados</option><option value="all">Todos os contatos</option><option value="lost">Perdidos</option></select></label>
        <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={form.consent} onChange={e => set({ consent: e.target.checked })}/>
          <span>Confirmo que são clientes ou interessados da minha empresa. Telefone e e-mail vão criptografados para a Meta; quem pediu para sair dos contatos fica de fora.</span></label>
      </>}
      {kind === "file" && <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-600">Arquivo CSV ou TXT (uma pessoa por linha, com telefone e/ou e-mail)
          <input type="file" accept=".csv,.txt,text/csv,text/plain" className="mt-1 block w-full text-xs" onChange={async e => { const f = e.target.files?.[0]; if (!f) return;
            if (f.size > 15 * 1024 * 1024) { setError("Arquivo acima de 15 MB. Divida a lista."); return; }
            setError(""); setSheet({ ...readContacts(await f.text()), file: f.name }); }}/></label>
        <label className="block text-xs font-medium text-slate-600">Ou cole a lista aqui<textarea rows={4} className={adInput} placeholder={"(11) 99999-0000, maria@email.com\njoao@email.com"} onChange={e => setSheet(e.target.value.trim() ? { ...readContacts(e.target.value), file: "" } : null)}/></label>
        {sheet && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{sheet.rows.length.toLocaleString("pt-BR")} contatos válidos{sheet.file ? ` em ${sheet.file}` : ""}{sheet.skipped ? ` · ${sheet.skipped.toLocaleString("pt-BR")} linhas sem telefone ou e-mail ignoradas` : ""}{sheet.tooMany ? " · só os primeiros 50.000 vão" : ""}.{sheet.rows.length < 20 ? " São necessários pelo menos 20 (o ideal é a partir de 100)." : ""}</p>}
        <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={form.consent} onChange={e => set({ consent: e.target.checked })}/>
          <span>Confirmo que são clientes ou interessados da minha empresa e que posso usar esses dados para anúncios (LGPD). Telefone e e-mail são criptografados aqui no computador; só os códigos vão para a Meta.</span></label>
      </div>}
      {kind === "site" && <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-xs font-medium text-slate-600">Quem<select className={adInput} value={form.event} onChange={e => set({ event: e.target.value })}>
          <option value="PageView">Visitou a loja</option><option value="ViewContent">Viu um produto</option><option value="AddToCart">Pôs no carrinho</option><option value="InitiateCheckout">Começou a pagar</option><option value="Purchase">Comprou</option></select></label>
        <label className="block text-xs font-medium text-slate-600">Nos últimos (dias)<input className={adInput} type="number" min={1} max={180} value={form.days} onChange={e => set({ days: Number(e.target.value) || 30 })}/></label>
        <label className="block text-xs font-medium text-slate-600 sm:col-span-2">Só em páginas com este trecho no endereço (opcional)<input className={adInput} maxLength={100} placeholder="/produtos/tenis" value={form.url} onChange={e => set({ url: e.target.value })}/>
          <span className="block font-normal text-slate-400">Ex.: quem viu um produto ou uma categoria específica.</span></label>
      </div>}
      {kind === "engagement" && <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-xs font-medium text-slate-600">Onde<select className={adInput} value={form.source} onChange={e => set({ source: e.target.value })}><option value="instagram">Instagram</option><option value="facebook">Página do Facebook</option></select></label>
        <label className="block text-xs font-medium text-slate-600">Nos últimos (dias)<input className={adInput} type="number" min={1} max={365} value={form.days} onChange={e => set({ days: Number(e.target.value) || 90 })}/></label>
      </div>}
      {kind === "video" && <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-600">Quem entra<select className={adInput} value={form.videoEvent} onChange={e => set({ videoEvent: e.target.value })}>{Object.entries(videoEvents).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
        <p className="text-xs font-medium text-slate-600">Vídeos</p>{picker("videos", "video", "Nenhum vídeo na Página nem na conta de anúncios.")}
      </div>}
      {kind === "form" && <div className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-2"><label className="block text-xs font-medium text-slate-600">Quem entra<select className={adInput} value={form.formEvent} onChange={e => set({ formEvent: e.target.value })}>{Object.entries(formEvents).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
          <label className="block text-xs font-medium text-slate-600">Nos últimos (dias, até 90)<input className={adInput} type="number" min={1} max={90} value={form.days} onChange={e => set({ days: Number(e.target.value) || 30 })}/></label></div>
        <p className="text-xs font-medium text-slate-600">Formulários</p>{picker("forms", "form", "Nenhum formulário nesta Página ainda.")}
      </div>}
      {kind === "lookalike" && <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-xs font-medium text-slate-600">Parecido com<select className={adInput} value={form.origin} onChange={e => set({ origin: e.target.value })}><option value="">Escolha um público</option>
          {(list ?? []).filter(a => a.subtype !== "LOOKALIKE").map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label className="block text-xs font-medium text-slate-600">Tamanho: {form.percent}% do Brasil<input type="range" min={1} max={10} value={form.percent} onChange={e => set({ percent: Number(e.target.value) })} className="mt-3 w-full"/>
          <span className="block font-normal text-slate-400">1% é o mais parecido; 10% alcança mais gente, menos parecida.</span></label>
      </div>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
      <button type="button" disabled={!ready || busy} onClick={create} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Criando…" : "Criar público"}</button>
    </div>
    <div><p className="text-sm font-semibold text-slate-900">Públicos salvos</p>
      {list === null ? <p className="text-xs text-slate-500">Carregando…</p> : list.length === 0 ? <p className="text-xs text-slate-500">Nenhum público nesta conta ainda.</p>
        : <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">{list.map(a => <li key={a.id} className="flex items-center justify-between gap-2 px-3 py-2">
          <span className="min-w-0 truncate">{a.name}</span><span className="shrink-0 text-xs text-slate-500">{subtypeLabel[a.subtype] ?? a.subtype}{a.size ? ` · ~${a.size.toLocaleString("pt-BR")}` : " · em formação"}</span></li>)}</ul>}
    </div>
  </section>;
}
