"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Building2, Camera, GitBranch, Loader2, Pencil, Plus, Save, Trash2, UserPlus, X } from "lucide-react";
import { PageHeader, Panel } from "./panel-primitives";
import { InfinityLoader } from "./infinity-loader";
import { cn } from "@/lib/utils";
import { ActivitySelect } from "./activity-select";
import { uiPrimaryButton, uiSecondaryButton } from "./ui-kit";
import { agentPromptTemplates, type AgentPromptTemplateId } from "@/lib/whatsapp/agent-prompt-templates";

type ClientCompany = {
  id: string;
  name: string;
  slug: string | null;
  brandLogoUrl: string | null;
  brandLogoAlt: string | null;
  planCode: string;
  status: string;
  role: string;
  createdAt: string | null;
  businessActivity?: string | null;
};

type ClientAgent = {
  id: string;
  companyId: string;
  companyName: string;
  sectorCode: string;
  sectorName: string;
  agentCode: string;
  name: string;
  personaName: string;
  roleTitle: string;
  description: string | null;
  prompt: string;
  status: string;
  autonomyLevel: number;
  updatedAt: string | null;
  createdAt: string | null;
};

type Notice = {
  tone: "success" | "warning" | "error";
  message: string;
};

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
      const response = await fetch("/api/dashboard/companies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: company.id, name: editName }),
      });
      const data = (await response.json().catch(() => null)) as { company?: ClientCompany; error?: string } | null;

      if (!response.ok || !data?.company) {
        throw new Error(data?.error ?? "Não foi possível editar a empresa.");
      }

      setCompanies((current) => current.map((item) => (item.id === data.company!.id ? data.company! : item)));
      setAgents((current) => current.map((agent) => (agent.companyId === data.company!.id ? { ...agent, companyName: data.company!.name } : agent)));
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
      setNotice({ tone: "success", message: "Logotipo publico da loja atualizado." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao atualizar logotipo." });
    } finally {
      setLogoUploadingId(null);
    }
  }

  function openEditCompany(company: ClientCompany) {
    setEditCompanyId(company.id);
    setEditName(company.name);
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
        title="Empresa"
        description={initialOffice ? "Dados da ConnectyHub e atendentes da nossa operação." : "Suas empresas, logotipos e os setores com atendentes diferentes dentro de cada uma."}
      />
      {!initialOffice && companies.length > 0 ? <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/comecar?revisar=1" className={uiPrimaryButton}>Como atendo</Link>
        <Link href="/dashboard?orientacao=1" className={uiSecondaryButton}>Rever a orientação do painel</Link>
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
        <Panel
          title={companies.length === 1 ? "Sua empresa" : "Suas empresas"}
          action={initialOffice ? <Link className="ch-btn ch-btn-secondary" href="/admin/whatsapp/agentes">Gerenciar agentes</Link> :
            <button
              className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 text-sm font-semibold text-white transition hover:bg-blue-600 sm:w-auto"
              type="button"
              onClick={() => setShowForm(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Nova empresa
            </button>
          }
        >
          <div className="grid gap-3">
            {companies.map((company) => (
              <CompanyBlock
                key={company.id}
                company={company}
                agents={agentsByCompanyId.get(company.id) ?? []}
                confirmDelete={false}
                deleting={deletingId === company.id}
                editing={editCompanyId === company.id}
                editName={editName}
                updating={updatingId === company.id}
                sectorOpen={sectorCompanyId === company.id}
                sectorName={sectorName}
                sectorAgentName={sectorAgentName}
                sectorRoleTitle={sectorRoleTitle}
                creatingSector={creatingSector}
                onEditNameChange={setEditName}
                onSectorNameChange={setSectorName}
                onSectorAgentNameChange={setSectorAgentName}
                onSectorRoleTitleChange={setSectorRoleTitle}
                onOpenEdit={() => openEditCompany(company)}
                onCloseEdit={closeEditCompany}
                onSaveEdit={() => updateCompany(company)}
                onOpenSector={() => openSectorForm(company)}
                onCloseSector={closeSectorForm}
                onSaveSector={createSector}
                onDelete={() => deleteCompany(company)}
                logoUploading={logoUploadingId === company.id}
                onLogoUpload={(file) => uploadCompanyLogo(company, file)}
              />
            ))}
          </div>
        </Panel>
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

function CompanyBlock({
  company,
  agents,
  confirmDelete,
  deleting,
  editing,
  editName,
  updating,
  sectorOpen,
  sectorName,
  sectorAgentName,
  sectorRoleTitle,
  creatingSector,
  onEditNameChange,
  onSectorNameChange,
  onSectorAgentNameChange,
  onSectorRoleTitleChange,
  onOpenEdit,
  onCloseEdit,
  onSaveEdit,
  onOpenSector,
  onCloseSector,
  onSaveSector,
  onDelete,
  logoUploading,
  onLogoUpload,
}: {
  company: ClientCompany;
  agents: ClientAgent[];
  confirmDelete: boolean;
  deleting: boolean;
  editing: boolean;
  editName: string;
  updating: boolean;
  sectorOpen: boolean;
  sectorName: string;
  sectorAgentName: string;
  sectorRoleTitle: string;
  creatingSector: boolean;
  onEditNameChange: (value: string) => void;
  onSectorNameChange: (value: string) => void;
  onSectorAgentNameChange: (value: string) => void;
  onSectorRoleTitleChange: (value: string) => void;
  onOpenEdit: () => void;
  onCloseEdit: () => void;
  onSaveEdit: () => void;
  onOpenSector: () => void;
  onCloseSector: () => void;
  onSaveSector: () => void;
  onDelete: () => void;
  logoUploading: boolean;
  onLogoUpload: (file: File) => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white text-blue-700">
          {company.brandLogoUrl ? (
            <Image
              alt={company.brandLogoAlt ?? company.name}
              src={company.brandLogoUrl}
              fill
              unoptimized
              sizes="48px"
              className="object-contain p-1"
            />
          ) : (
            <Building2 className="h-6 w-6" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="block">
                <span className="mb-1.5 block text-sm text-slate-500">Nome da empresa</span>
                <input
                  value={editName}
                  onChange={(event) => onEditNameChange(event.target.value)}
                  className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </label>
              <div className="flex gap-2 sm:items-end">
                <button
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 sm:flex-none"
                  type="button"
                  onClick={onCloseEdit}
                >
                  <X className="h-3.5 w-3.5" />
                  Cancelar
                </button>
                <button
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                  disabled={updating}
                  type="button"
                  onClick={onSaveEdit}
                >
                  {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Salvar
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="truncate text-base font-semibold" style={{ color: "var(--ch-text)" }}>
                {company.name}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {agents.length === 1 ? "1 setor cadastrado" : `${agents.length} setores cadastrados`}
              </p>
              {company.planCode !== "internal" ? <CompanyActivity company={company} /> : null}
            </>
          )}
        </div>

        {!editing ? (
          <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
            {company.planCode !== "internal" && <>
            <button
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              type="button"
              onClick={onOpenEdit}
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </button>
            <button
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-100"
              type="button"
              onClick={onOpenSector}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Novo setor
            </button>
            <button
              className={cn(
                "inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
                confirmDelete
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-red-200 bg-red-50 text-red-700 hover:bg-red-50",
              )}
              disabled={deleting}
              type="button"
              onClick={onDelete}
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              {confirmDelete ? "Confirmar" : "Excluir"}
            </button></>}
            <label
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50",
                logoUploading && "pointer-events-none opacity-60",
              )}
            >
              {logoUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              Logotipo
              <input
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={logoUploading}
                type="file"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0] ?? null;
                  event.currentTarget.value = "";
                  if (file) onLogoUpload(file);
                }}
              />
            </label>
          </div>
        ) : null}
      </div>

      <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--ch-border)" }}>
        <div className="mb-3 flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-blue-600" />
          <p className="text-sm text-slate-500">Setores e atendentes</p>
        </div>

        {agents.length > 0 ? (
          <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {agents.map((agent) => (
              <div
                key={agent.id}
                className="min-w-0 rounded-xl border px-3 py-3"
                style={{ background: "var(--ch-surface)", borderColor: "var(--ch-border)" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>
                      {agent.sectorName}
                    </p>
                    <p className="mt-1 truncate text-sm text-slate-500">
                      {agent.name} · {agent.roleTitle}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className={agent.status === "active" ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700" : "rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700"}>{agentStatusLabel(agent.status)}</span>
                    <Link
                      className="rounded-xl border border-slate-200 bg-white px-2 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      href={company.planCode === "internal" ? "/admin/whatsapp/agentes" : "/dashboard/whatsapp"}
                    >
                      Abrir agente
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed px-3 py-4 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
            {company.planCode === "internal" ? "Cadastre um atendente em Agentes." : "Nenhum setor criado ainda. Use Novo setor para cadastrar outro atendente dentro desta empresa."}
          </div>
        )}
      </div>

      {sectorOpen ? (
        <div className="mt-4 rounded-xl border p-4" style={{ background: "rgba(var(--ch-accent-rgb),0.06)", borderColor: "rgba(var(--ch-accent-rgb),0.24)" }}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-blue-700">Novo setor</p>
              <p className="text-sm font-semibold" style={{ color: "var(--ch-text)" }}>
                {company.name}
              </p>
            </div>
            <button
              aria-label="Fechar cadastro de setor"
              className="grid h-8 w-8 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700"
              type="button"
              onClick={onCloseSector}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome do setor</span>
              <input
                value={sectorName}
                onChange={(event) => onSectorNameChange(event.target.value)}
                placeholder="Ex: Vendas"
                className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome do atendente</span>
              <input
                value={sectorAgentName}
                onChange={(event) => onSectorAgentNameChange(event.target.value)}
                placeholder="Ex: Gustavo"
                className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Função</span>
              <input
                value={sectorRoleTitle}
                onChange={(event) => onSectorRoleTitleChange(event.target.value)}
                placeholder="Agente de WhatsApp"
                className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700"
              type="button"
              onClick={onCloseSector}
            >
              Cancelar
            </button>
            <button
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={creatingSector}
              type="button"
              onClick={onSaveSector}
            >
              {creatingSector ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar setor
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function agentStatusLabel(status: string) {
  return ({ active: "Ativo", paused: "Pausado", draft: "Rascunho", needs_review: "Em revisão", inactive: "Inativo" } as Record<string, string>)[status] ?? "Em configuração";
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

/** The company's business activity: the team of agents is trained for it. Owners and admins change it here. */
function CompanyActivity({ company }: { company: ClientCompany }) {
  const [activity, setActivity] = useState(company.businessActivity ?? "");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = company.role === "owner" || company.role === "admin";
  const label = agentPromptTemplates.find((item) => item.id === activity)?.label;
  async function choose(next: AgentPromptTemplateId) {
    setSaving(true); setError(null);
    const response = await fetch("/api/dashboard/companies", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: company.id, businessActivity: next }) }).catch(() => null);
    const data = (await response?.json().catch(() => null)) as { error?: string } | null;
    setSaving(false);
    if (!response?.ok) { setError(data?.error ?? "Não foi possível mudar o ramo agora."); return; }
    setActivity(next); setOpen(false);
  }
  return (
    <div className="mt-2 text-sm">
      {open ? (
        <div className="max-w-sm space-y-1">
          <ActivitySelect value={(activity || "") as AgentPromptTemplateId | ""} onChange={(next) => void choose(next)} placeholder="Escolha o ramo da empresa" label="Ramo de atuação" />
          <div className="flex items-center gap-2 text-xs">
            {saving ? <span className="inline-flex items-center gap-1 text-slate-500"><Loader2 className="h-3 w-3 animate-spin" />Salvando…</span> : null}
            <button type="button" onClick={() => setOpen(false)} className="text-slate-500 hover:underline">Cancelar</button>
          </div>
        </div>
      ) : (
        <p className="flex flex-wrap items-center gap-2">
          <span className={label ? "rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800" : "rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800"}>
            {label ? `Ramo: ${label}` : "Ramo de atuação não definido"}
          </span>
          {canEdit ? <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-blue-700 hover:underline">{label ? "Alterar ramo" : "Definir ramo"}</button> : null}
        </p>
      )}
      {error ? <p role="alert" className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
