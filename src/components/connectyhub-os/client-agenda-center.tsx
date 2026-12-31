"use client";

import { usePathname } from "next/navigation";
import { Bot, CalendarDays, ChevronRight } from "lucide-react";
import { GoogleCalendarIcon, GoogleMeetIcon } from "@/components/brand/google-workspace";
import { googleHubPath, googlePath } from "@/lib/voice-pilot/locations";
import { useState } from "react";
import type { ClientCompany } from "@/lib/client-os/companies";
import type { ClientSalesCatalogSettings, ClientSalesCatalogWhatsappInstance } from "@/lib/sales-catalog/shared";
import type { ClientAutomationAgent } from "./client-whatsapp-automation-studio";
import { CustomerAgendaPanel } from "./customer-agenda-panel";
import { MaxAgendaPanel } from "./max-agenda-panel";
import { PageHeader } from "./panel-primitives";
import { PanelTabs } from "./panel-tabs";

export function ClientAgendaCenter({ companies, agents, initialSettings, whatsappInstances, initialCompanyId }: {
  companies: ClientCompany[];
  agents: ClientAutomationAgent[];
  initialSettings: ClientSalesCatalogSettings[];
  whatsappInstances: ClientSalesCatalogWhatsappInstance[];
  initialCompanyId: string | null;
}) {
  const admin = usePathname()?.startsWith("/admin/") ?? false;
  const [companyId, setCompanyId] = useState(initialCompanyId ?? companies[0]?.id ?? "");
  const [view, setView] = useState<"agenda" | "max">("agenda");
  const company = companies.find((item) => item.id === companyId);
  const settings = initialSettings.find((item) => item.companyId === companyId);
  const instance = whatsappInstances.find((item) => item.companyId === companyId && item.id === settings?.automationSettings.defaultWhatsappInstanceId);
  const agent = agents.find((item) => item.id === instance?.agentId);

  return <div className="space-y-4 p-4 sm:p-6">
    <PageHeader eyebrow="Atendimento" title="Agenda"
      titleAction={admin && company && <>
        <a href={googlePath("meet", admin)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 text-sm font-semibold text-blue-800 shadow-sm hover:bg-blue-100">
          <GoogleMeetIcon size={21}/>Reuniões realizadas<ChevronRight size={16} aria-hidden="true"/>
        </a>
        <a href={googleHubPath("calendar", admin)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50">
          <GoogleCalendarIcon size={20}/>Conectar ou gerenciar Google Agenda
        </a>
      </>}
      description={companies.length ? !admin ? "Horários, reservas e avisos. O agente marca, remarca e confirma pela conversa." : "Em Reuniões realizadas, confira quem participou pelo Google Meet e registre o resumo e o próximo passo no CRM." : "Cadastre sua empresa antes de configurar a agenda."}
      actions={company ? companies.length > 1 ? <select aria-label="Empresa da agenda" value={companyId} onChange={(event) => setCompanyId(event.target.value)} className="h-10 max-w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
        {companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select> : <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">{company.name}</span> : undefined}
    />
    {admin && <PanelTabs label="Agenda" value={view} onChange={setView} items={[{ id: "agenda", label: "Agenda", icon: CalendarDays }, { id: "max", label: "Compromissos do Max", shortLabel: "Max", icon: Bot }]} />}
    {admin && view === "max" ? <MaxAgendaPanel /> : company && <CustomerAgendaPanel key={companyId} companyId={companyId} agentId={agent?.id} />}
  </div>;
}
