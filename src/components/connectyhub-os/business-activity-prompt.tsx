"use client";

import { useEffect, useState } from "react";
import { Briefcase, Loader2 } from "lucide-react";
import { ActivitySelect } from "./activity-select";
import type { AgentPromptTemplateId } from "@/lib/whatsapp/agent-prompt-templates";

type State = { companyId: string | null; companyName?: string; activity: string | null; canEdit: boolean };

/** Asks once for the business activity of a company that has none: its agents are trained for it. */
export function BusinessActivityPrompt() {
  const [state, setState] = useState<State | null>(null);
  const [choice, setChoice] = useState<AgentPromptTemplateId | "">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/dashboard/business-activity", { cache: "no-store" }).then((r) => r.ok ? r.json() : null)
      .then((data: State | null) => { if (alive) setState(data); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!state?.companyId || state.activity || !state.canEdit) return null;
  async function save() {
    if (!choice) return;
    setSaving(true); setError(null);
    const response = await fetch("/api/dashboard/business-activity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activity: choice }) }).catch(() => null);
    const data = (await response?.json().catch(() => null)) as { error?: string } | null;
    setSaving(false);
    if (!response?.ok) { setError(data?.error ?? "Não foi possível salvar agora."); return; }
    window.location.reload();
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="activity-title" className="w-full max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
        <span className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Briefcase className="size-5" aria-hidden="true" /></span>
        <h2 id="activity-title" className="text-lg font-semibold">Qual é o ramo de atuação de {state.companyName ?? "sua empresa"}?</h2>
        <p className="mt-1.5 text-sm text-slate-600">Os agentes de atendimento, tráfego, conteúdo, SEO e resultados trabalham formados para o ramo da empresa. Cada empresa da conta tem o seu.</p>
        <div className="mt-4"><ActivitySelect value={choice} onChange={setChoice} placeholder="Escolha o ramo da empresa" label="Ramo de atuação" /></div>
        {error ? <p role="alert" className="mt-2 text-xs text-red-600">{error}</p> : null}
        <button type="button" disabled={!choice || saving} onClick={() => void save()}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50">
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}Salvar ramo de atuação
        </button>
      </div>
    </div>
  );
}
