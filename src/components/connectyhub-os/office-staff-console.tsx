"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bot, Building2, Code2, FlaskConical, Handshake, Headset, Images, Megaphone, Plus, Server, ShieldCheck, ShoppingBag, Sparkles, UserMinus, Wallet, Workflow, X } from "lucide-react";

type Department = { id: string; name: string; floor: number; capacity: number; positions: string[] };
type SkillItem = { id: string; sector: string; title: string; specialist: string };
type Agent = { id: string; name: string; role: string; sector: string; skills: string[]; newSkill: string | null; status: string; hiredBy: string };
type Attendant = { id: string; name: string; channel: string; paused: boolean };
type SchoolRole = { id: string; name: string; sector: string; title: string; operational: boolean; status: "empty" | "training" | "trained"; version: number };
type School = { activity: { id: string; label: string } | null; roles: SchoolRole[] };
const formationLabel = { empty: "Vazia", training: "Em formação", trained: "Formado" } as const;

const icons: Record<string, typeof Building2> = { management: Building2, support: Headset, sales: ShoppingBag, social: Images, ads: Megaphone,
  automation: Workflow, tools: Sparkles, engineering: Code2, infra: Server, finance: Wallet, quality: ShieldCheck, success: Handshake, research: FlaskConical };
const states: Record<string, string> = { draft: "Em configuração", online: "Trabalhando", paused: "Pausado", needs_review: "Em revisão" };

export function OfficeStaffConsole({ departments, skills, agents, school, attendants }: { departments: Department[]; skills: SkillItem[]; agents: Agent[]; school: School; attendants: Attendant[] | null }) {
  const router = useRouter();
  const [hiring, setHiring] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", schoolRole: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const skillTitle = useMemo(() => Object.fromEntries(skills.map(s => [s.id, s.title])), [skills]);
  const occupied = (sector: string) => agents.filter(a => a.sector === sector).length + (sector === "management" ? 1 : 0) + (sector === "support" ? attendants?.length ?? 0 : 0);
  const total = departments.reduce((n, d) => n + d.capacity, 0);
  const staffed = agents.length + 1 + (attendants?.length ?? 0);
  const department = departments.find(d => d.id === hiring);

  const ready = (r: SchoolRole) => r.status === "trained" && r.operational;
  function open(sector: string) { setHiring(sector); setMessage(null); setForm({ name: "", schoolRole: school.roles.find(r => r.sector === sector && ready(r))?.id ?? "" }); }

  async function hire() {
    if (!hiring) return;
    if (form.name.trim().length < 2) return setMessage("Dê um nome ao agente.");
    if (!form.schoolRole) return setMessage("Escolha um agente formado pela Escola.");
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admin/office/agents", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ sector: hiring, ...form, receiptId: crypto.randomUUID() }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMessage(data?.error ?? "Não foi possível contratar agora.");
    setHiring(null); router.refresh();
  }

  async function dismiss(agent: Agent) {
    if (!window.confirm(`Desligar ${agent.name}? O histórico fica guardado.`)) return;
    await fetch("/api/admin/office/agents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "dismiss", id: agent.id }) });
    router.refresh();
  }

  return <div className="space-y-5">
    <section className="grid gap-3 sm:grid-cols-3">
      {[["Agentes na equipe", staffed], ["Posições livres", Math.max(total - staffed, 0)], ["Formados para contratar", school.roles.filter(ready).length]].map(([label, value]) =>
        <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3"><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}
    </section>
    <p className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900"><Bot size={18} className="mt-0.5 shrink-0"/>
      O Max coordena a equipe e pode contratar por você. Só entram agentes formados pela Escola de Agentes para o ramo da ConnectyHub: forme a função na Escola e ela aparece aqui para contratar.</p>
    <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      {departments.map(d => {
        const Icon = icons[d.id] ?? Building2;
        const team = agents.filter(a => a.sector === d.id);
        const sectorSkills = skills.filter(s => s.sector === d.id);
        const used = occupied(d.id);
        return <section key={d.id} className="flex flex-col rounded-xl border border-slate-200 bg-white">
          <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <span className="rounded-lg bg-slate-100 p-2 text-slate-700"><Icon size={17}/></span>
            <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{d.name}</h3>
              <p className="text-xs text-slate-500">{d.floor}º andar · {used}/{d.capacity} posições</p></div>
            {d.id !== "management" && used < d.capacity && <button onClick={() => open(d.id)} aria-label={`Contratar em ${d.name}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium hover:bg-slate-50"><Plus size={14}/>Contratar</button>}
          </header>
          <ul className="space-y-2 px-4 py-3 text-sm">
            {d.id === "management" && <li><p className="font-medium">Max</p><p className="text-xs text-slate-500">CTO · coordena todos os setores</p></li>}
            {d.id === "support" && attendants?.map(a => <li key={a.id}><p className="font-medium">{a.name}</p><p className="text-xs text-slate-500">Atendente de WhatsApp · {a.paused ? "Pausado" : a.channel}</p></li>)}
            {team.map(a => <li key={a.id} className="group flex items-start gap-2">
              <div className="min-w-0 flex-1"><p className="font-medium">{a.name} <span className="text-xs font-normal text-slate-500">· {states[a.status] ?? a.status}</span></p>
                <p className="text-xs text-slate-500">{a.role} · {[...a.skills.map(s => skillTitle[s] ?? s), ...(a.newSkill ? ["Nova: " + a.newSkill] : [])].join(" · ")}</p></div>
              <button onClick={() => dismiss(a)} aria-label={`Desligar ${a.name}`} className="rounded p-1 text-slate-400 opacity-0 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"><UserMinus size={15}/></button></li>)}
            {used === 0 && <li className="text-xs text-slate-500">Nenhum agente. {d.positions.slice(0, 3).join(", ")}.</li>}
          </ul>
          {sectorSkills.length > 0 && <footer className="mt-auto flex flex-wrap gap-1.5 border-t border-slate-100 px-4 py-2.5">
            {sectorSkills.map(s => <span key={s.id} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{s.title}</span>)}</footer>}
        </section>;
      })}
    </div>
    <p className="text-sm text-slate-600">Para formar agentes, abra a <Link href="/admin/escola" className="font-medium text-blue-700">Escola de Agentes</Link>.</p>

    {department && <div role="dialog" aria-modal="true" aria-label={`Contratar agente em ${department.name}`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => !busy && setHiring(null)}>
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="font-semibold">Contratar agente · {department.name}</h2>
          <button onClick={() => setHiring(null)} aria-label="Fechar" className="rounded p-1 hover:bg-slate-100"><X size={18}/></button></div>
        <label className="block text-sm font-medium">Nome<input autoFocus value={form.name} maxLength={80} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Bia"
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"/></label>
        <fieldset><legend className="text-sm font-medium">Formação da Escola{school.activity ? ` · ${school.activity.label}` : ""}</legend>
          {!school.activity && <p className="mt-1 text-xs text-amber-700">Defina o ramo da ConnectyHub para contratar pela Escola.</p>}
          <div className="mt-1 space-y-1.5">{school.roles.filter(r => r.sector === department.id).map(r => {
            const ok = ready(r); const on = form.schoolRole === r.id;
            return <button type="button" key={r.id} disabled={!ok} onClick={() => setForm({ ...form, schoolRole: r.id })}
              className={"flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm " + (on ? "border-blue-600 bg-blue-50" : "border-slate-200") + (ok ? " hover:bg-slate-50" : " cursor-not-allowed opacity-60")}>
              <span><span className="font-medium">{r.name}</span><span className="block text-xs text-slate-500">{r.title}</span></span>
              <span className="shrink-0 text-xs text-slate-500">{!r.operational ? "Em preparação" : r.status === "trained" ? `Formado v${r.version}` : formationLabel[r.status]}</span></button>; })}
            {!school.roles.some(r => r.sector === department.id) && <p className="text-xs text-slate-500">A Escola ainda não forma funções para este setor.</p>}
          </div>
          {!school.roles.some(r => r.sector === department.id && ready(r)) && <p className="mt-2 text-xs text-slate-600">Nenhum agente pronto neste setor. <Link href="/admin/escola" className="font-medium text-blue-700">Formar na Escola de Agentes</Link></p>}
        </fieldset>
        {message && <p className="text-sm text-red-600">{message}</p>}
        <div className="flex justify-end gap-2"><button onClick={() => setHiring(null)} className="rounded-lg px-3 py-2 text-sm">Cancelar</button>
          <button onClick={hire} disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{busy ? "Contratando…" : "Contratar"}</button></div>
        <p className="text-xs text-slate-500">O agente chega com a formação da Escola e começa em configuração. Nada é publicado ou cobrado na contratação.</p>
      </div></div>}
  </div>;
}
