"use client";

import { useEffect, useState } from "react";
import { Loader2, Package, ShieldCheck, Store, X } from "lucide-react";
import { catalogLevels, catalogPlans } from "@/lib/agent-catalog/roles";
import type { CatalogOffer, CatalogPackage } from "@/lib/admin/agent-catalog";

type Role = { id: string; name: string; operational?: boolean };
type Draft = { kind: "offer" | "package"; key: string; values: Record<string, unknown> };

const levelLabel = Object.fromEntries(catalogLevels.map((l) => [l.id, l.label]));
const planLabel = Object.fromEntries(catalogPlans.map((p) => [p.id, p.label]));
const money = (v: number | null) => v === null ? "Sem preço" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const input = "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal";

export function AgentCatalogPanel({ roles }: { roles: Role[] }) {
  const [offers, setOffers] = useState<CatalogOffer[] | null>(null);
  const [packages, setPackages] = useState<CatalogPackage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/agent-catalog").then((r) => r.json()).then((data) => {
      if (data.error) return setError(data.error);
      setOffers(data.offers); setPackages(data.packages);
    }).catch(() => setError("Não foi possível carregar o catálogo."));
  }, []);

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;
  const editOffer = (o: CatalogOffer) => { setMessage(null); setDraft({ kind: "offer", key: o.id, values: { roleId: o.roleId, level: o.level, forSale: o.forSale,
    priceBrlMonth: o.priceBrlMonth ?? "", minPlan: o.minPlan, monthlyCreditCap: o.monthlyCreditCap, dailyTaskLimit: o.dailyTaskLimit, description: o.description } }); };
  const editPackage = (p: CatalogPackage) => { setMessage(null); setDraft({ kind: "package", key: p.id, values: { slug: p.slug, name: p.name, description: p.description,
    roleIds: p.roleIds, level: p.level, forSale: p.forSale, priceBrlMonth: p.priceBrlMonth ?? "", minPlan: p.minPlan, monthlyCreditCap: p.monthlyCreditCap } }); };
  const set = (k: string, v: unknown) => setDraft((d) => d && { ...d, values: { ...d.values, [k]: v } });

  async function save() {
    if (!draft) return;
    setSaving(true); setMessage(null);
    const v = draft.values;
    const body = { kind: draft.kind, ...v, priceBrlMonth: v.priceBrlMonth === "" ? null : Number(v.priceBrlMonth),
      monthlyCreditCap: Number(v.monthlyCreditCap), ...(draft.kind === "offer" ? { dailyTaskLimit: Number(v.dailyTaskLimit) } : {}) };
    const res = await fetch("/api/admin/agent-catalog", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setSaving(false);
    if (!res?.ok) return setMessage(data?.error ?? "Não foi possível salvar.");
    if (data.offer) setOffers((list) => list?.map((o) => o.id === data.offer.id ? data.offer : o) ?? null);
    if (data.package) setPackages((list) => list.map((p) => p.id === data.package.id ? data.package : p));
    setDraft(null);
  }

  if (error) return <p className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>;
  if (!offers) return <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" />Carregando catálogo…</p>;
  const byRole = roles.map((r) => ({ role: r, offers: offers.filter((o) => o.roleId === r.id) })).filter((g) => g.offers.length);
  const forSale = offers.filter((o) => o.forSale).length + packages.filter((p) => p.forSale).length;
  const offer = draft?.kind === "offer" ? offers.find((o) => o.id === draft.key) : null;

  return <div className="space-y-5">
    <p className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900"><ShieldCheck size={18} className="mt-0.5 shrink-0" />
      Agentes que o cliente contrata além da equipe do plano. Cada nível tem plano mínimo e teto mensal de créditos de IA, para o cliente pequeno não esgotar a carteira. Só vai à venda com preço, teto e a função funcionando. {forSale} à venda agora.</p>

    <section className="rounded-xl border border-slate-200 bg-white">
      <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3"><Package className="size-4 text-blue-700" /><h2 className="text-sm font-semibold">Pacotes</h2></header>
      <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
        {packages.map((p) => <button key={p.id} type="button" onClick={() => editPackage(p)} className="rounded-xl border border-slate-200 p-3 text-left hover:border-blue-300">
          <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{p.name}</p><SaleTag forSale={p.forSale} operational={p.operational} /></div>
          <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>
          <p className="mt-2 flex flex-wrap gap-1">{p.roleIds.map((id) => <span key={id} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{roleName(id)}</span>)}</p>
          <p className="mt-2 text-xs text-slate-600">{levelLabel[p.level]} · a partir do {planLabel[p.minPlan]} · {money(p.priceBrlMonth)}/mês · teto {p.monthlyCreditCap} créditos</p>
        </button>)}
      </div>
    </section>

    <section className="rounded-xl border border-slate-200 bg-white">
      <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3"><Store className="size-4 text-blue-700" /><h2 className="text-sm font-semibold">Agentes avulsos por nível</h2></header>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="text-left text-slate-500"><th className="px-4 py-2 font-medium">Função</th>{catalogLevels.map((l) => <th key={l.id} className="px-2 py-2 font-medium">{l.label}</th>)}</tr></thead>
          <tbody>{byRole.map(({ role, offers: list }) => <tr key={role.id} className="border-t border-slate-100">
            <th scope="row" className="px-4 py-2 text-left font-medium text-slate-800">{role.name}{role.operational === false && <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-normal text-amber-700">em preparação</span>}</th>
            {catalogLevels.map((l) => { const o = list.find((x) => x.level === l.id); return <td key={l.id} className="px-2 py-1.5">
              {o && <button type="button" onClick={() => editOffer(o)} className={`w-full min-w-40 rounded-lg border px-2 py-1.5 text-left hover:border-blue-300 ${o.forSale ? "border-emerald-200 bg-emerald-50" : "border-slate-200"}`}>
                <span className="block font-medium text-slate-800">{money(o.priceBrlMonth)}{o.forSale ? " · à venda" : ""}</span>
                <span className="block text-[11px] text-slate-500">{planLabel[o.minPlan]}+ · {o.monthlyCreditCap} créditos · {o.dailyTaskLimit}/dia</span>
              </button>}</td>; })}
          </tr>)}</tbody>
        </table>
      </div>
    </section>

    {draft && <div role="dialog" aria-modal="true" aria-label="Editar oferta" className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" onClick={() => !saving && setDraft(null)}>
      <div className="h-full w-full max-w-md space-y-4 overflow-y-auto bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="font-semibold">{draft.kind === "offer" ? `${roleName(String(draft.values.roleId))} · ${levelLabel[String(draft.values.level)]}` : "Pacote"}</h2>
          <button onClick={() => setDraft(null)} aria-label="Fechar" className="rounded p-1 hover:bg-slate-100"><X size={18} /></button></div>
        {draft.kind === "package" && <>
          <label className="block text-sm font-medium">Nome<input value={String(draft.values.name)} maxLength={80} onChange={(e) => set("name", e.target.value)} className={input} /></label>
          <label className="block text-sm font-medium">Descrição<textarea value={String(draft.values.description)} maxLength={600} rows={3} onChange={(e) => set("description", e.target.value)} className={input} /></label>
          <fieldset><legend className="text-sm font-medium">Funções do pacote</legend><div className="mt-1 flex flex-wrap gap-1.5">{roles.map((r) => {
            const list = draft.values.roleIds as string[]; const on = list.includes(r.id);
            return <button type="button" key={r.id} onClick={() => set("roleIds", on ? list.filter((x) => x !== r.id) : [...list, r.id])}
              className={"rounded-lg border px-2 py-1 text-xs " + (on ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-700")}>{r.name}</button>; })}</div></fieldset>
          <label className="block text-sm font-medium">Nível<select value={String(draft.values.level)} onChange={(e) => set("level", e.target.value)} className={input}>{catalogLevels.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
        </>}
        <label className="block text-sm font-medium">Preço por mês (R$)<input type="number" min={0} step="0.01" value={String(draft.values.priceBrlMonth)} onChange={(e) => set("priceBrlMonth", e.target.value)} placeholder="Sem preço" className={input} /></label>
        <label className="block text-sm font-medium">Plano mínimo<select value={String(draft.values.minPlan)} onChange={(e) => set("minPlan", e.target.value)} className={input}>{catalogPlans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label className="block text-sm font-medium">Teto de créditos de IA por mês<input type="number" min={0} value={String(draft.values.monthlyCreditCap)} onChange={(e) => set("monthlyCreditCap", e.target.value)} className={input} />
          <span className="mt-1 block text-xs font-normal text-slate-500">Ao chegar no teto, o agente pausa e avisa o cliente em vez de esgotar a carteira.</span></label>
        {draft.kind === "offer" && <>
          <label className="block text-sm font-medium">Tarefas por dia<input type="number" min={0} value={String(draft.values.dailyTaskLimit)} onChange={(e) => set("dailyTaskLimit", e.target.value)} className={input} /></label>
          <label className="block text-sm font-medium">O que este nível faz<textarea value={String(draft.values.description)} maxLength={600} rows={3} onChange={(e) => set("description", e.target.value)} className={input} /></label>
        </>}
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={draft.values.forSale === true} disabled={offer?.operational === false} onChange={(e) => set("forSale", e.target.checked)} />À venda para os clientes</label>
        {offer?.operational === false && <p className="text-xs text-amber-700">Esta função ainda está em preparação. Dá para definir preço e formar na Escola, mas a venda só abre quando ela funcionar.</p>}
        {message && <p className="text-sm text-red-600">{message}</p>}
        <div className="flex justify-end gap-2"><button onClick={() => setDraft(null)} className="rounded-lg px-3 py-2 text-sm">Cancelar</button>
          <button onClick={save} disabled={saving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? "Salvando…" : "Salvar"}</button></div>
      </div>
    </div>}
  </div>;
}

function SaleTag({ forSale, operational }: { forSale: boolean; operational: boolean }) {
  if (forSale) return <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">à venda</span>;
  return <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{operational ? "fora de venda" : "em preparação"}</span>;
}
