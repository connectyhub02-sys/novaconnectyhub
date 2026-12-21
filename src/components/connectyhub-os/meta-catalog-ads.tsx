"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Package, RefreshCw, ShieldCheck, ShoppingBag, Upload } from "lucide-react";
import { MoneyInput, BudgetChips, adInput } from "./meta-ad-parts";

type Status = {
  storeUrl: string; storeAvailable: boolean; business: string; pixel: boolean; ready: number;
  catalog: { id: string; name: string; productCount: number } | null;
  sets: { id: string; name: string; productCount: number }[];
  skipped: { title: string; reason: string }[];
};
const section = "space-y-3 rounded-xl border border-slate-200 bg-white p-4";

/**
 * Catalog ads (Advantage+ catálogo): the store's products go to Meta, and Meta shows each person the products
 * most likely to interest them. Clicks open the product page in the company's own store.
 */
export function MetaCatalogAds({ companyId }: { companyId?: string }) {
  const url = `/api/dashboard/meta-ads-catalog${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const [status, setStatus] = useState<Status | null>(null), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  const [syncing, setSyncing] = useState(false), [notice, setNotice] = useState("");
  const [name, setName] = useState(""), [setId, setSetId] = useState(""), [budget, setBudget] = useState(20), [ageMin, setAgeMin] = useState(18), [ageMax, setAgeMax] = useState(65);
  const [message, setMessage] = useState(""), [headline, setHeadline] = useState("{{product.name}}"), [description, setDescription] = useState("{{product.price}}");
  const [agree, setAgree] = useState(false), [busy, setBusy] = useState(""), [result, setResult] = useState<{ message: string; uncertain?: boolean } | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Catálogo indisponível."); setError(""); setStatus(d); setSetId(v => v || d.sets?.[0]?.id || ""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Catálogo indisponível."); });
    return () => abort.abort();
  }, [url, revision]);
  async function post(body: Record<string, unknown>) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json(); if (!r.ok) throw Object.assign(Error(d.error || "Não foi possível concluir."), { uncertain: d.uncertain });
    return d;
  }
  async function sync() {
    setSyncing(true); setNotice(""); setError("");
    try {
      const d = await post({ action: "sync" });
      setNotice(`${d.created ? "Catálogo criado na Meta. " : ""}${d.sent} produto(s) enviado(s)${d.retired ? `, ${d.retired} que saíram da loja ficaram como esgotados` : ""}${d.setsCreated.length ? `. Grupos criados: ${d.setsCreated.join(", ")}` : ""}. A Meta leva alguns minutos para mostrar tudo.${d.errors.length ? ` Avisos da Meta: ${d.errors.join("; ")}` : ""}`);
      setRevision(n => n + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível enviar."); } finally { setSyncing(false); }
  }
  async function create(publish: boolean) {
    setBusy(publish ? "publish" : "draft"); setResult(null);
    try {
      const d = await post({ action: "campaign", name: name.trim(), productSetId: setId, dailyBudget: budget, ageMin, ageMax, message: message.trim(), headline: headline.trim(), description: description.trim(),
        publish, ...(publish ? { confirmed: true, approvedDaily: budget } : {}) });
      setResult({ message: d.message });
    } catch (e) { setResult({ message: e instanceof Error ? e.message : "Não foi possível criar.", uncertain: Boolean((e as { uncertain?: boolean }).uncertain) }); } finally { setBusy(""); }
  }
  const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(budget);
  const ready = Boolean(status?.catalog) && name.trim().length >= 2 && Boolean(setId) && budget >= 1 && message.trim().length >= 10 && ageMin >= 18 && ageMax <= 65 && ageMin <= ageMax;
  const done = result && !result.uncertain && /Rascunho|Publicada|Agendada|revisa/i.test(result.message);
  return <div className="space-y-3">
    <section className="flex flex-wrap items-start gap-3 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white px-4 py-3">
      <span className="flex size-10 items-center justify-center rounded-full bg-blue-600 text-white"><ShoppingBag size={19}/></span>
      <div className="min-w-0 flex-1"><h2 className="text-base font-semibold text-slate-900">Anúncios de catálogo</h2>
        <p className="text-xs leading-5 text-slate-600">Os produtos da sua loja vão para a Meta. Ela mostra para cada pessoa os produtos com mais chance de interessar, com foto, nome e preço. O clique abre o produto na sua loja.</p></div>
      <button type="button" onClick={() => setRevision(n => n + 1)} className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50" aria-label="Atualizar"><RefreshCw size={14}/></button>
    </section>
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {!status && !error && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin"/>Consultando a loja e a Meta…</p>}
    {status && <>
      <div className={section}><p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Package size={16} className="text-blue-600"/>1. Produtos na Meta</p>
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Prontos na loja</p><p className="text-lg font-semibold">{status.ready}</p></div>
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">No catálogo da Meta</p><p className="text-lg font-semibold">{status.catalog ? status.catalog.productCount : "Ainda não criado"}</p></div>
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Grupos de produtos</p><p className="text-lg font-semibold">{status.sets.length}</p></div>
        </div>
        {!status.storeAvailable && <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 text-xs text-amber-900"><AlertTriangle size={13} className="mt-0.5 shrink-0"/>A loja está fechada. Abra a loja antes de anunciar, para os cliques chegarem nela.</p>}
        {status.skipped.length > 0 && <div className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600"><p className="font-medium">{status.skipped.length} produto(s) ficam de fora até serem completados:</p>
          <ul className="mt-1 max-h-32 list-disc space-y-0.5 overflow-y-auto pl-5">{status.skipped.map((s, i) => <li key={i}>{s.title || "Sem nome"}: {s.reason}</li>)}</ul></div>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={syncing || !status.ready || !status.storeAvailable} onClick={sync} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">{syncing ? <Loader2 size={14} className="animate-spin"/> : <Upload size={14}/>}{status.catalog ? "Atualizar produtos na Meta" : "Enviar produtos para a Meta"}</button>
          <a href={status.storeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-700 underline">Ver a loja<ExternalLink size={11}/></a>
        </div>
        <p className="text-[11px] text-slate-500">Produtos que saírem da loja ficam como esgotados na Meta; nada é apagado. Rode de novo quando mudar preços ou fotos.</p>
        {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</p>}
      </div>
      {status.catalog && <div className={section}><p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><ShoppingBag size={16} className="text-violet-600"/>2. Campanha de catálogo</p>
        <fieldset disabled={Boolean(busy) || Boolean(done)} className="space-y-3">
          <label className="block text-xs font-medium text-slate-600">Nome da campanha<input className={adInput} maxLength={150} placeholder="Ex.: Catálogo da loja" value={name} onChange={e => setName(e.target.value)}/></label>
          <label className="block text-xs font-medium text-slate-600">Produtos que aparecem
            <select className={adInput} value={setId} onChange={e => setSetId(e.target.value)}>{!status.sets.length && <option value="">A Meta ainda está criando os grupos…</option>}
              {status.sets.map(s => <option key={s.id} value={s.id}>{s.name} ({s.productCount} produto{s.productCount === 1 ? "" : "s"})</option>)}</select></label>
          <MoneyInput label="Verba por dia" value={budget} onChange={setBudget} hint="No máximo R$ 100.000,00 por dia."/>
          <BudgetChips value={budget} onChange={setBudget}/>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-slate-600">Idade mínima<input type="number" min={18} max={65} className={adInput} value={ageMin} onChange={e => setAgeMin(Number(e.target.value))}/></label>
            <label className="text-xs text-slate-600">Idade máxima<input type="number" min={18} max={65} className={adInput} value={ageMax} onChange={e => setAgeMax(Number(e.target.value))}/></label>
          </div>
          <p className="text-[11px] text-slate-500">Brasil inteiro. {status.pixel ? "Com o Pixel conectado, a Meta busca quem compra." : "Sem Pixel, a Meta busca quem clica; conecte o Pixel em Medição e pixel para buscar quem compra."}</p>
          <label className="block text-xs font-medium text-slate-600">Texto do anúncio<textarea rows={4} className={adInput} maxLength={2200} value={message} placeholder="Ex.: Novidades da semana com entrega para todo o Brasil. Escolha o seu!" onChange={e => setMessage(e.target.value)}/></label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600">Título de cada produto<input className={adInput} maxLength={255} value={headline} onChange={e => setHeadline(e.target.value)}/></label>
            <label className="text-xs font-medium text-slate-600">Descrição de cada produto<input className={adInput} maxLength={255} value={description} onChange={e => setDescription(e.target.value)}/></label>
          </div>
          <p className="text-[11px] text-slate-500">{"{{product.name}}"} vira o nome de cada produto e {"{{product.price}}"} o preço, como na Meta. Botão: Comprar agora.</p>
        </fieldset>
        {!done && <div className="space-y-2 rounded-lg border border-slate-200 p-3">
          <p className="text-xs font-semibold text-slate-800">Como criar</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!ready || Boolean(busy)} onClick={() => create(false)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 disabled:opacity-40">{busy === "draft" && <Loader2 size={14} className="animate-spin"/>}Salvar como rascunho</button>
            <button type="button" disabled={!ready || !agree || Boolean(busy)} onClick={() => create(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy === "publish" && <Loader2 size={14} className="animate-spin"/>}Publicar agora</button>
          </div>
          <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>Para publicar: autorizo gastar até <b>{money} por dia</b> nesta campanha.</label>
          <p className="text-[11px] text-slate-500">Rascunho fica pausado, sem gastar.</p>
        </div>}
        {result && <p role="status" className={`flex items-start gap-1.5 rounded-lg px-3 py-2 text-sm ${done ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{done ? <CheckCircle2 size={15} className="mt-0.5 shrink-0"/> : <AlertTriangle size={15} className="mt-0.5 shrink-0"/>}{result.message}</p>}
        <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><ShieldCheck size={13} className="text-emerald-600"/>Tudo fica registrado com o seu usuário.</p>
      </div>}
    </>}
  </div>;
}
