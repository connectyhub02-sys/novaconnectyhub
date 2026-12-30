"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, Building2, Camera, Clock, ClipboardList, Globe, Loader2, MapPin, MessageCircle, Pencil, UserPlus, type LucideIcon } from "lucide-react";
import { agentSituationLabels, type AgentSituation } from "@/lib/client-os/agent-situation";
import type { CompanyCard as CompanyFacts } from "@/lib/client-os/company-cards";
import { formatBrazilPhoneInput } from "@/lib/account/input-format";
import { iconTones, type IconTone } from "@/lib/ui/icon-tones";
import { agentPromptTemplates } from "@/lib/whatsapp/agent-prompt-templates";
import { AgentPhoto } from "./agent-photo";
import { activityIcons } from "./company-setup-icons";
import { uiCard, uiPrimaryButton, uiSecondaryButton } from "./ui-kit";

export type ClientCompany = {
  id: string; name: string; slug: string | null; brandLogoUrl: string | null; brandLogoAlt: string | null;
  planCode: string; status: string; role: string; createdAt: string | null; businessActivity?: string | null;
};
export type ClientAgent = {
  id: string; companyId: string; companyName: string; sectorName: string; name: string; roleTitle: string; status: string;
  avatarUrl?: string | null; situation?: AgentSituation | null;
};

const situationStyle: Record<AgentSituation, string> = { attending: "bg-emerald-50 text-emerald-700", off: "bg-slate-100 text-slate-600", disconnected: "bg-amber-50 text-amber-800" };

function Fact({ icon: Icon, tone, label, value }: { icon: LucideIcon; tone: IconTone; label: string; value: string | null }) {
  return <div className="flex min-w-0 items-center gap-2.5">
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}><Icon className="size-4" /></span>
    <div className="min-w-0"><p className="text-xs text-slate-500">{label}</p><p className={`truncate text-[13px] font-medium ${value ? "text-slate-900" : "text-slate-500"}`} title={value ?? undefined}>{value ?? "Não informado"}</p></div>
  </div>;
}

/** One company: who it is, how it works and who attends, with every action already pointed at this company. */
export function CompanyCard({ company, agents, facts, current, opening, logoUploading, onLogo, onEdit, onSector, onOpen }: {
  company: ClientCompany; agents: ClientAgent[]; facts: CompanyFacts | null; current: boolean; opening: string | null; logoUploading: boolean;
  onLogo: (file: File) => void; onEdit: () => void; onSector: () => void; onOpen: (href: string) => void;
}) {
  const internal = company.planCode === "internal", activity = agentPromptTemplates.find(item => item.id === company.businessActivity);
  const ActivityIcon = activity ? activityIcons[activity.id] : Building2;
  const [failed, setFailed] = useState<string | null>(null);
  const picture = [company.brandLogoUrl, facts?.photoUrl].find(url => url && url !== failed) ?? null, logo = picture && picture === company.brandLogoUrl;
  const phone = facts?.phone?.replace(/\D/g, "");
  return <article aria-label={company.name} className={`${uiCard} flex min-w-0 flex-col p-4 sm:p-5 ${current ? "ring-2 ring-blue-600/30" : ""}`}>
    <div className="flex items-start gap-3.5">
      <label className="group relative block size-16 shrink-0 cursor-pointer focus-within:rounded-2xl focus-within:ring-2 focus-within:ring-blue-500">
        <span className="relative grid size-full place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-blue-700">
          {picture ? <Image alt={logo ? company.brandLogoAlt ?? company.name : `Foto do WhatsApp de ${company.name}`} src={picture} fill unoptimized sizes="64px" referrerPolicy="no-referrer" className={logo ? "object-contain p-1" : "object-cover"} onError={() => setFailed(picture)} /> : <ActivityIcon className="size-7" aria-hidden="true" />}
        </span>
        <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full border-2 border-white bg-blue-700 text-white">{logoUploading ? <Loader2 className="size-3 animate-spin" /> : <Camera className="size-3" aria-hidden="true" />}</span>
        <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" aria-label={`${logo ? "Trocar" : "Enviar"} logotipo de ${company.name}`} disabled={logoUploading}
          onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) onLogo(file); }} />
      </label>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold leading-snug text-slate-900 [overflow-wrap:anywhere]">{company.name}</h2>
        {internal ? null : <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate-600"><ActivityIcon className="size-3.5 shrink-0 text-blue-600" aria-hidden="true" /><span className="min-w-0">{activity?.label ?? "Ramo não definido"}</span></p>}
        {current ? <span className="mt-1.5 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">Aberta no painel</span> : null}
      </div>
      {internal ? null : <button type="button" onClick={onEdit} aria-label={`Editar ${company.name}`} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold text-blue-700 hover:bg-blue-50"><Pencil className="size-3.5" />Editar</button>}
    </div>

    {internal || !facts ? null : <div className="mt-4 grid gap-x-3 gap-y-3 border-t border-slate-100 pt-4 min-[430px]:grid-cols-2">
      <Fact icon={MapPin} tone="logistica" label="Local" value={facts.place} />
      <Fact icon={Clock} tone="tempo" label="Horário" value={facts.hours} />
      <Fact icon={Globe} tone="vendas" label="Vendas e entrega" value={facts.sells} />
      <Fact icon={MessageCircle} tone="atendimento" label="WhatsApp" value={phone ? formatBrazilPhoneInput(phone) : "Não conectado"} />
    </div>}

    <div className="mt-4 border-t border-slate-100 pt-3">
      <div className="flex items-center justify-between gap-3"><h3 className="text-[13px] font-semibold text-slate-700">Quem atende</h3>
        {internal ? null : <button type="button" onClick={onSector} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-blue-700 hover:bg-blue-50"><UserPlus className="size-3.5" />Novo setor</button>}</div>
      {agents.length ? <ul className="mt-1.5 divide-y divide-slate-100">{agents.map(agent => { const href = internal ? "/admin/whatsapp/agentes" : `/dashboard/whatsapp?agente=${encodeURIComponent(agent.id)}`; return <li key={agent.id} className="flex items-center gap-3 py-2">
        <AgentPhoto src={agent.avatarUrl} name={agent.name} size="md" />
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{agent.name}</p><p className="truncate text-xs text-slate-500">{agent.sectorName}</p>
          {agent.situation && !(internal && agent.situation === "disconnected") ? <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${situationStyle[agent.situation]}`}>{agentSituationLabels[agent.situation]}</span> : null}</div>
        <button type="button" disabled={Boolean(opening)} onClick={() => onOpen(href)} aria-label={`Abrir agente ${agent.name}`} className={uiSecondaryButton}>{opening === href ? <Loader2 className="size-4 animate-spin" /> : null}Abrir</button>
      </li>; })}</ul> : <p className="mt-2 rounded-xl bg-slate-50 px-3 py-3 text-[13px] text-slate-600">Nenhum atendente ainda.</p>}
    </div>

    {internal ? null : <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-100 pt-4">{(() => {
      const href = `/dashboard/comecar${facts?.setup === "done" ? "?revisar=1" : ""}`;
      return <button type="button" disabled={Boolean(opening)} onClick={() => onOpen(href)} className={facts && facts.setup !== "done" ? uiPrimaryButton : uiSecondaryButton}>{opening === href ? <Loader2 className="size-4 animate-spin" /> : <ClipboardList className="size-4" />}{facts?.setup === "none" ? "Contar como atendo" : facts?.setup === "started" ? "Continuar configuração" : "Como atendo"}</button>;
    })()}{current ? null : <button type="button" disabled={Boolean(opening)} onClick={() => onOpen("/dashboard")} className={uiSecondaryButton}>{opening === "/dashboard" ? <Loader2 className="size-4 animate-spin" /> : null}Abrir empresa<ArrowRight className="size-4" /></button>}</div>}
  </article>;
}
