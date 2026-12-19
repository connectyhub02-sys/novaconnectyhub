"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GraduationCap, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { PageHeader } from "./panel-primitives";
import { AgentCatalogPanel } from "./agent-catalog-panel";
import type { Formation, FormationSkill, FormationStatus } from "@/lib/admin/agent-school";

type Role = { id: string; name: string; sector: string; title: string; operational?: boolean };
type Activity = { id: string; label: string; kind: string };

const statusLook: Record<FormationStatus, { label: string; cell: string; pill: string }> = {
  empty: { label: "Vazia", cell: "bg-slate-100 text-slate-400 hover:bg-slate-200", pill: "bg-slate-100 text-slate-600" },
  training: { label: "Em formação", cell: "bg-amber-100 text-amber-700 hover:bg-amber-200", pill: "bg-amber-50 text-amber-700" },
  trained: { label: "Formado", cell: "bg-emerald-500 text-white hover:bg-emerald-600", pill: "bg-emerald-50 text-emerald-700" },
};
const normalize = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function AgentSchoolConsole({ roles, activities, initialFormations }: { roles: Role[]; activities: Activity[]; initialFormations: Formation[] }) {
  const [formations, setFormations] = useState(initialFormations);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState<"formacoes" | "catalogo">("formacoes");
  const byKey = useMemo(() => new Map(formations.map((f) => [`${f.activityId}:${f.roleId}`, f])), [formations]);
  const counts = useMemo(() => formations.reduce((acc, f) => ({ ...acc, [f.status]: acc[f.status] + 1 }), { empty: 0, training: 0, trained: 0 } as Record<FormationStatus, number>), [formations]);
  const shownActivities = activities.filter((a) => normalize(a.label).includes(normalize(search.trim())));
  const shownRoles = roleFilter === "all" ? roles : roles.filter((r) => r.id === roleFilter);
  const open = formations.find((f) => f.id === openId) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader title="Escola de Agentes" description="A ConnectyHub forma cada função para cada ramo de atuação. Quando um cliente escolhe o ramo da empresa, a equipe dele vem com estas formações. Max coordena a equipe formada." actions={<Link href="/admin/skills" className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Pausar ou retomar funções</Link>} />
      <nav aria-label="Escola" className="flex gap-5 border-b border-slate-200">
        {([["formacoes", "Formações"], ["catalogo", "Catálogo e pacotes"]] as const).map(([id, label]) =>
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-semibold ${tab === id ? "border-blue-700 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>{label}</button>)}
      </nav>
      {tab === "catalogo" ? <AgentCatalogPanel roles={roles} /> : <>
      <section className="grid gap-3 sm:grid-cols-4" aria-label="Resumo da escola">
        {([["Formações", formations.length, "text-slate-900"], ["Formados", counts.trained, "text-emerald-700"], ["Em formação", counts.training, "text-amber-700"], ["Vazias", counts.empty, "text-slate-500"]] as const).map(([label, value, tone]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">{label}</p><p className={`text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
          </div>
        ))}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
          <GraduationCap className="size-4 text-blue-700" aria-hidden="true" />
          <h2 className="mr-auto text-sm font-semibold text-slate-900">Formações por ramo e função</h2>
          <label className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-sm">
            <Search className="size-4 text-slate-400" aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar ramo" aria-label="Buscar ramo" className="w-40 outline-none" />
          </label>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Função" className="h-9 rounded-lg border border-slate-200 px-2 text-sm">
            <option value="all">Todas as funções</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <span className="flex items-center gap-2 text-[11px] text-slate-500">
            {(Object.keys(statusLook) as FormationStatus[]).map((s) => <span key={s} className="inline-flex items-center gap-1"><span className={`size-2.5 rounded-sm ${statusLook[s].cell.split(" ")[0]}`} />{statusLook[s].label}</span>)}
          </span>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-48 bg-white px-2 text-left font-medium text-slate-500">Ramo de atuação</th>
                {shownRoles.map((r) => <th key={r.id} className="min-w-24 px-1 text-center align-bottom font-medium text-slate-600" title={r.title}>{r.name}{r.operational === false && <span className="block text-[10px] font-normal text-amber-700">em preparação</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {shownActivities.map((a) => (
                <tr key={a.id}>
                  <th scope="row" className="sticky left-0 z-10 bg-white px-2 py-1 text-left font-medium text-slate-800">{a.label}<span className="ml-1 text-[10px] font-normal text-slate-400">{a.kind === "professional" ? "profissional" : a.kind === "company" ? "empresa" : ""}</span></th>
                  {shownRoles.map((r) => {
                    const f = byKey.get(`${a.id}:${r.id}`);
                    if (!f) return <td key={r.id} />;
                    return (
                      <td key={r.id} className="p-0">
                        <button type="button" onClick={() => setOpenId(f.id)} aria-label={`${r.name} · ${a.label}: ${statusLook[f.status].label}`}
                          className={`h-8 w-full rounded-md text-[11px] font-medium transition ${statusLook[f.status].cell}`}>
                          {f.status === "trained" ? `v${f.version}` : f.status === "training" ? "em curso" : "—"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </>}
      {open ? (
        <FormationEditor key={open.id} formation={open} role={roles.find((r) => r.id === open.roleId)} activity={activities.find((a) => a.id === open.activityId)}
          onClose={() => setOpenId(null)} onSaved={(next) => setFormations((list) => list.map((f) => f.id === next.id ? next : f))} />
      ) : null}
    </div>
  );
}

function FormationEditor({ formation, role, activity, onClose, onSaved }: {
  formation: Formation; role?: Role; activity?: Activity; onClose: () => void; onSaved: (f: Formation) => void;
}) {
  const [status, setStatus] = useState<FormationStatus>(formation.status);
  const [skills, setSkills] = useState<FormationSkill[]>(formation.skills);
  const [knowledge, setKnowledge] = useState(formation.knowledge);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  async function save() {
    setSaving(true); setMessage(null);
    const response = await fetch("/api/admin/agent-school", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: formation.id, status, skills, knowledge }) }).catch(() => null);
    const data = (await response?.json().catch(() => null)) as { formation?: Formation; error?: string } | null;
    setSaving(false);
    if (!response?.ok || !data?.formation) { setMessage({ tone: "error", text: data?.error ?? "Não foi possível salvar." }); return; }
    onSaved(data.formation);
    setMessage({ tone: "ok", text: data.formation.status === "trained" ? `Formação publicada na versão ${data.formation.version}.` : "Formação salva." });
  }
  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-slate-900/40" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-labelledby="formation-title" className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500">{activity?.label}</p>
            <h2 id="formation-title" className="text-lg font-semibold text-slate-900">{role?.name}</h2>
            <p className="text-xs text-slate-500">{role?.title} · versão {formation.version}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="size-5" /></button>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">Situação</legend>
            <div className="flex gap-2">
              {(Object.keys(statusLook) as FormationStatus[]).map((s) => (
                <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${status === s ? `${statusLook[s].pill} ring-current` : "text-slate-500 ring-slate-200"}`}>{statusLook[s].label}</button>
              ))}
            </div>
          </fieldset>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Skills</span>
              <button type="button" onClick={() => setSkills((l) => [...l, { name: "", description: "" }])} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700"><Plus className="size-3.5" />Adicionar skill</button>
            </div>
            {skills.length ? <ul className="space-y-2">{skills.map((s, i) => (
              <li key={i} className="rounded-lg border border-slate-200 p-2.5">
                <div className="flex gap-2">
                  <input value={s.name} maxLength={80} placeholder="Nome da skill, ex.: Campanhas de captação de imóveis" onChange={(e) => setSkills((l) => l.map((x, j) => j === i ? { ...x, name: e.target.value } : x))}
                    className="h-9 min-w-0 flex-1 rounded-md border border-slate-200 px-2 text-sm outline-none focus:border-blue-500" />
                  <button type="button" aria-label="Remover skill" onClick={() => setSkills((l) => l.filter((_, j) => j !== i))} className="rounded-md p-2 text-slate-400 hover:text-red-600"><Trash2 className="size-4" /></button>
                </div>
                <textarea value={s.description} maxLength={600} rows={2} placeholder="O que o agente sabe fazer com essa skill neste ramo" onChange={(e) => setSkills((l) => l.map((x, j) => j === i ? { ...x, description: e.target.value } : x))}
                  className="mt-2 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-blue-500" />
              </li>
            ))}</ul> : <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">Nenhuma skill ainda. Esta formação está vazia.</p>}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Conhecimento do ramo (memória da formação)</span>
            <textarea value={knowledge} onChange={(e) => setKnowledge(e.target.value.slice(0, 20000))} rows={10}
              placeholder="Como esta função trabalha neste ramo: público, linguagem, regras do setor, o que funciona e o que evitar."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
            <span className="mt-1 block text-right text-[11px] text-slate-400">{knowledge.length.toLocaleString("pt-BR")} / 20.000</span>
          </label>
        </div>
        <footer className="flex items-center gap-3 border-t border-slate-100 px-5 py-3">
          {message ? <p role="status" className={`mr-auto text-xs ${message.tone === "ok" ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p> : <span className="mr-auto" />}
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Fechar</button>
          <button type="button" disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}Salvar formação
          </button>
        </footer>
      </aside>
    </div>
  );
}
