"use client";
import { useEffect, useState } from "react";
import { poolChoices, type PoolResource } from "@/lib/automations/agenda-pool";
import { useAgendaActivation } from "./use-agenda-activation";

export function AgendaResourceSelect({ companyId, value, onChange }: { companyId: string; value: string | null | undefined; onChange: (value: string) => void }) {
  const activation = useAgendaActivation(companyId);
  const [resources, setResources] = useState<PoolResource[]>([]);
  const [message, setMessage] = useState("Carregando agendas…");
  const [loadedCompanyId, setLoadedCompanyId] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dashboard/agenda?companyId=${encodeURIComponent(companyId)}`, { signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(data => {
        if (controller.signal.aborted) return;
        setLoadedCompanyId(companyId);
        setResources((data.resources ?? []).filter((resource: { enabled: boolean; kind: string }) => resource.enabled));
        setMessage(data.settings?.enabled ? "" : "Ative e configure os horários em Agenda para permitir reservas online.");
      }).catch(() => { if (!controller.signal.aborted) { setLoadedCompanyId(companyId); setResources([]); setMessage("Não foi possível carregar as agendas. Tente novamente."); } });
    return () => controller.abort();
  }, [companyId]);
  return <label className="mt-3 block text-sm">
    <span className="mb-2 block font-medium">Agenda deste item</span>
    <select disabled={!activation.enabled || loadedCompanyId !== companyId} value={value ?? ""} onChange={event => onChange(event.target.value)} className="h-11 w-full rounded-lg border bg-transparent px-3 disabled:opacity-50">
      <option value="">Usar calendário padrão ou único</option>
      {value && !resources.some(resource => resource.id === value) ? <option value={value}>Vínculo salvo · indisponível</option> : null}
      {poolChoices(loadedCompanyId === companyId ? resources : [], false, value).map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
    </select>
    <span className="mt-2 block text-xs opacity-75">{loadedCompanyId !== companyId ? "Carregando agendas…" : message || "Sem vínculo específico, vale o calendário padrão ou o único ativo com horários. Se houver vários e nenhum padrão, o cliente precisa solicitar atendimento."}</span>
  </label>;
}
