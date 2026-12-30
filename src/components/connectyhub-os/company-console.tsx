"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Compass, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import type { CompanyCard as CompanyFacts } from "@/lib/client-os/company-cards";
import { CompanyCard, type ClientAgent, type ClientCompany } from "./company-card";
import { PageHeader, Panel } from "./panel-primitives";
import { InfinityLoader } from "./infinity-loader";
import { cn } from "@/lib/utils";
import { ActivitySelect } from "./activity-select";
import { uiPrimaryButton, uiSecondaryButton } from "./ui-kit";
import type { AgentPromptTemplateId } from "@/lib/whatsapp/agent-prompt-templates";

type Notice = {
  tone: "success" | "warning" | "error";
  message: string;
};

const field = "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

export function CompanyConsole({initialOffice}: {initialOffice?: {companies: ClientCompany[]; agents: ClientAgent[]}}) {
  const [companies, setCompanies] = useState<ClientCompany[]>(initialOffice?.companies ?? []);
  const [agents, setAgents] = useState<ClientAgent[]>(initialOffice?.agents ?? []);
  const [loading, setLoading] = useState(!initialOffice);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  // "Nova empresa" no seletor do menu abre direto o formulário.
  useEffect(() => {
    if (initialOffice || new URLSearchParams(window.location.search).get("nova") !== "1") return;
    const timer = window.setTimeout(() => setShowForm(true), 0);
    return () => window.clearTimeout(timer);
  }, [initialOffice]);
  const [name, setName] = useState("");
  const [editCompanyId, setEditCompanyId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editActivity, setEditActivity] = useState<AgentPromptTemplateId | "">("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [sectorCompanyId, setSectorCompanyId] = useState<string | null>(null);
  const [sectorName, setSectorName] = useState("");
  const [sectorAgentName, setSectorAgentName] = useState("");
  const [sectorRoleTitle, setSectorRoleTitle] = useState("Agente de WhatsApp");
  const [creatingSector, setCreatingSector] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newActivity, setNewActivity] = useState<AgentPromptTemplateId | "">("");
  const [deleteTyped, setDeleteTyped] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [logoUploadingId, setLogoUploadingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [facts, setFacts] = useState<CompanyFacts[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ companyId: string; href: string } | null>(null);

  /** The panel works on one company at a time: choose this one first, then open the page. */
  async function openIn(companyId: string, href: string) {
    setOpening({ companyId, href }); setNotice(null);
    if (!initialOffice && companyId !== currentId) {
      const chosen = await fetch("/api/dashboard/company-selection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId }) }).catch(() => null);
      if (!chosen?.ok) { setOpening(null); setNotice({ tone: "error", message: "Não foi possível abrir essa empresa agora. Tente de novo." }); return; }
    }
    // Full reload so the whole panel follows the chosen company.
    window.location.assign(href);
  }

  useEffect(() => {
    if (initialOffice) return;
    let cancelled = false;

    async function loadWorkspace() {
      setLoading(true);

      try {
        const workspace = await fetchCompanyWorkspace();

        if (!cancelled) {
          setCompanies(workspace.companies);
          setAgents(workspace.agents);
        }
        // The short facts complete the cards; without them the page still works.
        void fetch("/api/dashboard/companies?cards=1", { cache: "no-store" }).then(response => response.ok ? response.json() : null)
          .then((extra: { cards?: CompanyFacts[]; currentId?: string | null } | null) => { if (!cancelled && extra) { setFacts(extra.cards ?? []); setCurrentId(extra.currentId ?? null); } }).catch(() => {});
        // The first company starts in the form itself; a company signup already told us its name.
        if (!workspace.companies.length) {
          const signup = await fetch("/api/account/completion", { cache: "no-store" }).then(response => response.json() as Promise<{ accountCompletion?: { companyName?: string | null } }>).catch(() => null);
          if (!cancelled) { setName(signup?.accountCompletion?.companyName ?? ""); setShowForm(true); }
        }
      } catch (error) {
        if (!cancelled) {
          setNotice({ tone: "error", message: error instanceof Error ? error.message : "Não foi possível carregar as empresas." });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [initialOffice]);

  const agentsByCompanyId = useMemo(() => {
    const groups = new Map<string, ClientAgent[]>();

    for (const agent of agents) {
      const group = groups.get(agent.companyId) ?? [];
      group.push(agent);
      groups.set(agent.companyId, group);
    }

    return groups;
  }, [agents]);

  async function createCompany() {
    if (!newActivity) {
      setNotice({ tone: "warning", message: "Escolha o ramo de atuação da empresa. A equipe de agentes é formada para ele." });
      return;
    }
    setCreating(true);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, businessActivity: newActivity }),
      });
      const data = (await response.json().catch(() => null)) as { company?: ClientCompany; error?: string } | null;

      if (!response.ok || !data?.company) {
        throw new Error(data?.error ?? "Não foi possível cadastrar a empresa.");
      }

      const company = data.company;

      setName("");
      setNewActivity("");
      setShowForm(false);
      setCompanies((current) => [company, ...current.filter((item) => item.id !== company.id)]);
      setNotice({ tone: "success", message: "Empresa cadastrada." });
      window.dispatchEvent(new Event("connectyhub:billing-refresh"));
      // Veio do "Novo agente": volta para continuar a criação do agente.
      if (new URLSearchParams(window.location.search).get("voltar") === "agentes") {
        // O painel inteiro segue a empresa escolhida no menu: passa a usar a empresa nova.
        await fetch("/api/dashboard/company-selection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: company.id }) }).catch(() => null);
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the company lists include the new company.
        window.location.href = `/dashboard/whatsapp?novo=1&empresa=${encodeURIComponent(company.id)}`;
      } else if (!initialOffice) {
        // A new company goes straight to the questions that prepare its agent and panel.
        const chosen = await fetch("/api/dashboard/company-selection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: company.id }) }).catch(() => null);
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the whole panel follows the new company.
        if (chosen?.ok) window.location.href = "/dashboard/comecar";
      }
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao cadastrar empresa." });
    } finally {
      setCreating(false);
    }
  }

  async function updateCompany(company: ClientCompany) {
    setUpdatingId(company.id);
    setNotice(null);

    try {
      // The name and the activity are two separate changes on the server; each goes only when it really changed.
      const changes = [editName.trim() !== company.name ? { name: editName } : null, editActivity && editActivity !== company.businessActivity ? { businessActivity: editActivity } : null];
      for (const change of changes) {
        if (!change) continue;
        const response = await fetch("/api/dashboard/companies", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: company.id, ...change }) });
        const data = (await response.json().catch(() => null)) as { company?: ClientCompany; error?: string } | null;
        if (!response.ok || !data?.company) throw new Error(data?.error ?? "Não foi possível editar a empresa.");
        const saved = data.company;
        setCompanies((current) => current.map((item) => (item.id === saved.id ? { ...item, name: saved.name, businessActivity: "businessActivity" in change ? change.businessActivity : item.businessActivity } : item)));
        setAgents((current) => current.map((agent) => (agent.companyId === saved.id ? { ...agent, companyName: saved.name } : agent)));
      }
      closeEditCompany();
      setNotice({ tone: "success", message: "Empresa atualizada." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao editar empresa." });
    } finally {
      setUpdatingId(null);
    }
  }

  async function createSector() {
    if (!sectorCompanyId) {
      setNotice({ tone: "warning", message: "Escolha uma empresa para criar o setor." });
      return;
    }

    setCreatingSector(true);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: sectorCompanyId,
          sectorName,
          name: sectorAgentName,
          roleTitle: sectorRoleTitle,
        }),
      });
      const data = (await response.json().catch(() => null)) as { agent?: ClientAgent; error?: string } | null;

      if (!response.ok || !data?.agent) {
        throw new Error(data?.error ?? "Não foi possível criar o setor.");
      }

      setAgents((current) => [data.agent!, ...current.filter((item) => item.id !== data.agent!.id)]);
      closeSectorForm();
      setNotice({ tone: "success", message: `Setor ${data.agent.sectorName} criado com o atendente ${data.agent.name}.` });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao criar setor." });
    } finally {
      setCreatingSector(false);
    }
  }

  async function deleteCompany(company: ClientCompany) {
    // First click opens the warning; the modal confirms with the company name.
    if (confirmDeleteId !== company.id) {
      setConfirmDeleteId(company.id);
      setDeleteTyped("");
      return;
    }

    setDeletingId(company.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/companies", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: company.id }),
      });
      const data = (await response.json().catch(() => null)) as { deletedCompanyId?: string; error?: string } | null;

      if (!response.ok || data?.deletedCompanyId !== company.id) {
        throw new Error(data?.error ?? "Não foi possível excluir a empresa.");
      }

      setCompanies((current) => current.filter((item) => item.id !== company.id));
      setAgents((current) => current.filter((agent) => agent.companyId !== company.id));
      setConfirmDeleteId(null);
      closeEditCompany();
      setNotice({ tone: "success", message: "Empresa excluída. A vaga do plano foi liberada." });
      window.dispatchEvent(new Event("connectyhub:billing-refresh"));
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao excluir empresa." });
    } finally {
      setDeletingId(null);
    }
  }

  async function uploadCompanyLogo(company: ClientCompany, file: File) {
    setLogoUploadingId(company.id);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.set("companyId", company.id);
      formData.set("logo", file);

      const response = await fetch("/api/dashboard/companies/logo", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => null)) as { company?: ClientCompany; error?: string } | null;

      if (!response.ok || !data?.company) {
        throw new Error(data?.error ?? "Não foi possível salvar o logotipo.");
      }

      setCompanies((current) => current.map((item) => (item.id === data.company!.id ? data.company! : item)));
      setNotice({ tone: "success", message: "Logotipo atualizado." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao atualizar logotipo." });
    } finally {
      setLogoUploadingId(null);
    }
  }

  function openEditCompany(company: ClientCompany) {
    setEditCompanyId(company.id);
    setEditName(company.name);
    setEditActivity((company.businessActivity ?? "") as AgentPromptTemplateId | "");
    setConfirmDeleteId(null);
    setNotice(null);
  }

  function closeEditCompany() {
    setEditCompanyId(null);
    setEditName("");
  }

  function openSectorForm(company: ClientCompany) {
    setSectorCompanyId(company.id);
    setSectorName("");
    setSectorAgentName("");
    setSectorRoleTitle("Agente de WhatsApp");
    setConfirmDeleteId(null);
    setNotice(null);
  }

  function closeSectorForm() {
    setSectorCompanyId(null);
    setSectorName("");
    setSectorAgentName("");
    setSectorRoleTitle("Agente de WhatsApp");
  }

  return (
    <>
      <div className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-4 sm:p-6">
      <PageHeader
        eyebrow="Conta"
        title={companies.length > 1 ? "Suas empresas" : "Empresa"}
        description={initialOffice ? "Dados da ConnectyHub e atendentes da nossa operação." : "Quem é cada empresa, como ela atende e quem responde por ela."}
      />
      {companies.length > 0 && !showForm ? <div className="flex flex-wrap gap-2">
        {initialOffice ? <Link className={uiSecondaryButton} href="/admin/whatsapp/agentes">Gerenciar agentes</Link> : <>
          <button type="button" className={uiPrimaryButton} onClick={() => setShowForm(true)}><Plus className="size-4" />Nova empresa</button>
          <Link href="/dashboard?orientacao=1" className={uiSecondaryButton}><Compass className="size-4" />Visita guiada</Link></>}
      </div> : null}

      {notice && <NoticeBar notice={notice} />}

      {loading ? (
        <Panel title="Empresas">
          <div className="grid min-h-[260px] place-items-center px-4 py-8">
            <InfinityLoader
              label="Carregando empresas..."
              description="Preparando workspace, setores e agentes vinculados."
              size="md"
            />
          </div>
        </Panel>
      ) : null}

      {!loading && !showForm && companies.length === 0 ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="grid size-14 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Building2 className="size-7" /></span>
          <p className="max-w-md text-center text-[15px] leading-7 text-slate-600">Sua conta já está criada. Escolha o nome da sua primeira empresa para organizar sua operação.</p>
          <button
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition hover:bg-blue-600"
            type="button"
            onClick={() => setShowForm(true)}
          >
            <Plus className="h-4 w-4" />
            Criar minha empresa
          </button>
        </div>
      ) : null}

      {!loading && !showForm && companies.length > 0 ? (
        <div className={cn("grid gap-4", companies.length > 1 ? "@3xl:grid-cols-2" : "max-w-2xl")}>
          {companies.map((company) => (
            <CompanyCard
              key={company.id}
              company={company}
              agents={agentsByCompanyId.get(company.id) ?? []}
              facts={facts.find((item) => item.companyId === company.id) ?? null}
              current={companies.length > 1 && currentId === company.id}
              opening={opening?.companyId === company.id ? opening.href : null}
              logoUploading={logoUploadingId === company.id}
              onLogo={(file) => void uploadCompanyLogo(company, file)}
              onEdit={() => openEditCompany(company)}
              onSector={() => openSectorForm(company)}
              onOpen={(href) => void openIn(company.id, href)}
            />
          ))}
        </div>
      ) : null}

      {showForm ? (
        <Panel
          title={companies.length ? "Nova empresa" : "Qual é a sua empresa?"}
          action={creating ? <Loader2 className="h-4 w-4 animate-spin text-blue-700" /> : null}
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Ramo de atuação</span>
              <ActivitySelect value={newActivity} onChange={setNewActivity} placeholder="Escolha o ramo da empresa" label="Ramo de atuação" />
            </div>
            <label className="block lg:order-first">
              <span className="mb-1.5 block text-sm text-slate-500">Nome da empresa</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex: ConnectyHub Comercial"
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <div className="flex flex-col gap-2 sm:flex-row lg:items-end">
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700"
                type="button"
                onClick={() => setShowForm(false)}
              >
                Cancelar
              </button>
              <button
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={creating}
                type="button"
                onClick={createCompany}
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Salvar empresa
              </button>
            </div>
          </div>
        </Panel>
      ) : null}
      </div>
      {(() => {
        const target = companies.find((item) => item.id === editCompanyId);
        if (!target || confirmDeleteId) return null;
        return <DialogFrame onClose={closeEditCompany} aria-labelledby="edit-company-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
          <form className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 text-slate-900 shadow-xl sm:p-6" onSubmit={(event) => { event.preventDefault(); void updateCompany(target); }}>
            <h2 id="edit-company-title" className="text-lg font-semibold">Editar empresa</h2>
            <label className="block text-sm font-medium">Nome da empresa<input value={editName} onChange={(event) => setEditName(event.target.value)} className={field} /></label>
            {target.role === "owner" || target.role === "admin" ? <div className="text-sm font-medium"><span className="mb-1.5 block">Ramo de atuação</span>
              <ActivitySelect value={editActivity} onChange={setEditActivity} placeholder="Escolha o ramo da empresa" label="Ramo de atuação" /></div> : null}
            {notice?.tone === "error" ? <p role="alert" className="text-sm text-red-700">{notice.message}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" disabled={updatingId === target.id || !editName.trim()} className={uiPrimaryButton}>{updatingId === target.id ? <Loader2 className="size-4 animate-spin" /> : null}Salvar</button>
              <button type="button" onClick={closeEditCompany} className={uiSecondaryButton}>Cancelar</button>
              {target.role === "owner" || target.role === "admin" ? <button type="button" onClick={() => void deleteCompany(target)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-[13px] font-semibold text-red-700 hover:bg-red-50"><Trash2 className="size-3.5" />Excluir empresa</button> : null}
            </div>
          </form>
        </DialogFrame>;
      })()}
      {(() => {
        const target = companies.find((item) => item.id === sectorCompanyId);
        if (!target) return null;
        return <DialogFrame onClose={closeSectorForm} aria-labelledby="sector-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4">
          <form className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 text-slate-900 shadow-xl sm:p-6" onSubmit={(event) => { event.preventDefault(); void createSector(); }}>
            <div><h2 id="sector-title" className="text-lg font-semibold">Novo setor</h2><p className="mt-0.5 text-sm text-slate-600">Outro atendente para {target.name}, com assunto próprio.</p></div>
            <label className="block text-sm font-medium">Nome do setor<input value={sectorName} onChange={(event) => setSectorName(event.target.value)} placeholder="Ex.: Vendas" className={field} /></label>
            <label className="block text-sm font-medium">Nome do atendente<input value={sectorAgentName} onChange={(event) => setSectorAgentName(event.target.value)} placeholder="Ex.: Ana" className={field} /></label>
            <label className="block text-sm font-medium">Função<input value={sectorRoleTitle} onChange={(event) => setSectorRoleTitle(event.target.value)} className={field} /></label>
            {notice?.tone === "error" ? <p role="alert" className="text-sm text-red-700">{notice.message}</p> : null}
            <div className="flex gap-2"><button type="submit" disabled={creatingSector} className={uiPrimaryButton}>{creatingSector ? <Loader2 className="size-4 animate-spin" /> : null}Criar setor</button>
              <button type="button" onClick={closeSectorForm} className={uiSecondaryButton}>Cancelar</button></div>
          </form>
        </DialogFrame>;
      })()}
      {(() => {
        const target = companies.find((item) => item.id === confirmDeleteId);
        if (!target) return null;
        const linked = agentsByCompanyId.get(target.id)?.length ?? 0;
        const matches = deleteTyped.trim().toLowerCase() === target.name.trim().toLowerCase();
        return (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => deletingId ? null : setConfirmDeleteId(null)}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="delete-company-title" className="w-full max-w-lg rounded-2xl bg-white p-6 text-slate-900 shadow-xl" onClick={(event) => event.stopPropagation()}>
              <h2 id="delete-company-title" className="text-lg font-semibold">Excluir {target.name}?</h2>
              <p className="mt-2 text-sm text-slate-600">A empresa e tudo o que pertence a ela saem do seu painel. Isso não pode ser desfeito por você:</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
                <li>{linked ? `${linked} ${linked === 1 ? "agente para" : "agentes param"} de atender e ${linked === 1 ? "é excluído" : "são excluídos"}`: "Os agentes da empresa"}</li>
                <li>Contas conectadas (WhatsApp, Instagram, Facebook, Google e pagamentos)</li>
                <li>Leads, conversas, atendimentos e agenda</li>
                <li>Loja, catálogo, pedidos, ofertas e publicações</li>
              </ul>
              <p className="mt-3 text-sm text-slate-600">A vaga da empresa no seu plano fica livre para você criar outra. Os créditos continuam na conta.</p>
              <label className="mt-4 block text-sm font-medium">Para confirmar, digite <b>{target.name}</b>
                <input autoFocus value={deleteTyped} onChange={(event) => setDeleteTyped(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20" />
              </label>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setConfirmDeleteId(null)} disabled={Boolean(deletingId)} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancelar</button>
                <button type="button" disabled={!matches || Boolean(deletingId)} onClick={() => void deleteCompany(target)}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{deletingId ? "Excluindo…" : "Excluir empresa"}</button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}

async function fetchCompanyWorkspace() {
  const response = await fetch("/api/dashboard/agents", { cache: "no-store" });
  const data = (await response.json().catch(() => null)) as {
    companies?: ClientCompany[];
    agents?: ClientAgent[];
    error?: string;
  } | null;

  if (!response.ok || !data) {
    throw new Error(data?.error ?? "Não foi possível carregar as empresas.");
  }

  return {
    companies: data.companies ?? [],
    agents: data.agents ?? [],
  };
}

function NoticeBar({ notice }: { notice: Notice }) {
  const colors = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    error: "border-red-200 bg-red-50 text-red-700",
  } satisfies Record<Notice["tone"], string>;

  return (
    <div className={cn("mb-5 rounded-xl border px-4 py-3 text-sm leading-5", colors[notice.tone])}>
      {notice.message}
    </div>
  );
}
