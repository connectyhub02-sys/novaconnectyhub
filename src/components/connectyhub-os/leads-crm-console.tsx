"use client";
import {googlePath} from "@/lib/voice-pilot/locations";
import {GoogleDriveIcon} from "@/components/brand/google-pilot";
import { InboxChannelMark } from "./attendance-channel-icon";
import { attendanceChannels, attendanceLabel, isSocialChat } from "@/lib/client-os/attendance-channels";
import { PanelTabs } from "./panel-tabs";
import { WhatsAppFormatted } from "./meta-whatsapp-message";
import { attendanceDraftKey, acknowledgeAttendanceDraft } from "@/lib/client-os/attendance-drafts";
import { readHumanMessageText } from '@/lib/whatsapp/message-text';
import { whatsappConversationBackgroundUrl } from "@/lib/whatsapp/chat-appearance";
import { LeadFinancialArchive } from "./lead-financial-archive";
import { LeadReturnsPanel } from "./lead-returns-panel";
import { ResetLeadDialog } from "./reset-lead-dialog";
import { BlockLeadDialog } from "./block-lead-dialog";
import { useAssistedLeadReset } from "@/hooks/use-assisted-lead-reset";

import { useAvailablePaneHeight } from "@/hooks/use-available-pane-height";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Archive,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Bot,
  Copy,
  CreditCard,
  CornerUpLeft,
  ExternalLink,
  Filter,
  FileText,
  Globe2,
  Laptop,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Package,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Target,
  Trash2,
  X,
  XCircle,
  Ban,
} from "lucide-react";
import { KpiStat, NeonBadge, PageHeader, Panel, ProgressBar } from "@/components/connectyhub-os/panel-primitives";
import { cn } from "@/lib/utils";
import { useAttendanceHistory } from "./use-attendance-history";
import { mergeConversationMessages, mergeLeadActivities, mergeLiveLeadWorkspace } from "@/lib/client-os/lead-crm-merge";
import { mergeLeadTechnicalTracking } from "@/lib/client-os/lead-technical-profile";
import { getTrackingSnapshot } from "@/lib/tracking/client";
import type {
  ClientSocialApproval,
  ClientSocialDispatch,
  ClientSocialDispatchMonitor,
  ClientSocialDispatchStatus,
} from "@/lib/client-os/social-approvals";
import type {
  ClientLeadAttendanceQueue,
  ClientLeadActivity,
  ClientLeadConversationFile,
  ClientLeadCrmWorkspace,
  ClientLeadHumanIntervention,
  ClientLeadMessage,
  ClientLeadRecord,
  ClientLeadStatus,
} from "@/lib/client-os/leads-crm";
import {
  defaultSalesCatalogAbandonedCheckoutMinutes,
  formatSalesCatalogPaymentSessionStatus,
  formatSalesCatalogPaymentStatus,
  resolveSalesCatalogCheckoutStatus,
  type ClientSalesCatalogItem,
  type ClientSalesCatalogOrder,
  type ClientSalesCatalogPaymentSession,
  type SalesCatalogCheckoutStage,
} from "@/lib/sales-catalog/shared";

type ConsoleMode = "leads" | "crm" | "conversas" | "atendimento";
type ConversationPanelScope = "platform_internal";

type AttendanceInboxTab = "all" | "unread" | "active" | "paused" | "qualified" | "won" | "archived";

type AttendanceThread = {
  key: string;
  lead: ClientLeadRecord;
  conversation: ClientLeadConversationFile | null;
  conversationId: string | null;
  queueKey: string;
  latestMessage: ClientLeadMessage | null;
  lastMessageAt: string | null;
};

type AttendanceQueueFilter = {
  key: string;
  label: string;
  detail: string | null;
  count: number;
  status: string | null;
  phone: string | null;
  avatarUrl: string | null;
};

type AttendanceAgentIdentity = {
  avatarUrl: string | null;
  detail: string | null;
  name: string;
};

type LeadCrmConsoleProps = {
  attendanceNotificationHref?: string;
  commerceEnabled?: boolean;
  conversationPanelScope?: ConversationPanelScope;
  liveEndpoint?: string | null;
  mode: ConsoleMode;
  salesCatalogItems?: ClientSalesCatalogItem[];
  salesCatalogOrders?: ClientSalesCatalogOrder[];
  salesCatalogPaymentSessions?: ClientSalesCatalogPaymentSession[];
  socialApprovals?: ClientSocialApproval[];
  socialDispatchMonitor?: ClientSocialDispatchMonitor;
  workspace: ClientLeadCrmWorkspace;
};

type BrowserPushPermissionState = NotificationPermission | "unsupported" | "unknown";

type AttendancePushSubscriptionContext = {
  conversationId: string | null;
  leadId: string | null;
  leadPhone: string | null;
  organizationId: string | null;
};

type AttendancePushSubscriptionResult = "granted" | "denied" | "dismissed" | "unsupported" | "failed";
type AttendanceSoundPermissionState = "ready" | "blocked" | "unsupported" | "unknown";

type AttendancePushPromptState = {
  busy: boolean;
  dismissed: boolean;
  message: string | null;
  permission: BrowserPushPermissionState;
  visible: boolean;
};

type AttendanceCartItem = {
  id: string;
  name: string;
  note?: string;
  quantity: number;
  source: "catalog" | "manual";
  unitPriceCents: number;
};

type AttendanceQuickProduct = {
  category: string;
  companyId: string;
  description: string;
  id: string;
  name: string;
  priceCents: number;
};

type LeadCheckoutRecord = {
  checkoutUrl: string | null;
  id: string;
  itemSummary: string;
  latestAt: string | null;
  order: ClientSalesCatalogOrder;
  paymentSession: ClientSalesCatalogPaymentSession | null;
  status: ReturnType<typeof resolveSalesCatalogCheckoutStatus>;
  totalCents: number;
};

type AttendanceLiveSnapshotResponse = {
  ok?: boolean;
  workspace?: ClientLeadCrmWorkspace;
  salesCatalogOrders?: ClientSalesCatalogOrder[];
  salesCatalogPaymentSessions?: ClientSalesCatalogPaymentSession[];
  error?: string;
};

const salesCatalogBrowserEventsChannel = "connectyhub:sales-catalog-events";

type SalesCatalogBrowserEvent = {
  companyId?: unknown;
  itemId?: unknown;
  itemIds?: unknown;
  type?: unknown;
};

let attendanceAudioContext: AudioContext | null = null;
let attendanceSoundPrimed = false;

function removeUnavailableCatalogCartItems(
  carts: Record<string, AttendanceCartItem[]>,
  availableCatalogItemIds: Set<string>,
) {
  let changed = false;
  const next: Record<string, AttendanceCartItem[]> = {};

  for (const [key, items] of Object.entries(carts)) {
    const filteredItems = items.filter((item) => item.source !== "catalog" || availableCatalogItemIds.has(item.id));
    if (filteredItems.length !== items.length) {
      changed = true;
    }
    next[key] = filteredItems;
  }

  return changed ? next : carts;
}

const statusOptions: Array<{ value: "all" | ClientLeadStatus; label: string }> = [
  { value: "all", label: "Todos os status" },
  { value: "new", label: "Novos" },
  { value: "active", label: "Em atendimento" },
  { value: "qualified", label: "Qualificados" },
  { value: "won", label: "Convertidos" },
  { value: "lost", label: "Perdidos" },
  { value: "archived", label: "Arquivados" },
];

type LeadTone = "cyan" | "green" | "amber" | "rose" | "violet" | "zinc";

const lightToneClassName: Record<LeadTone, string> = {
  amber: "border-amber-500/30 bg-amber-50 text-amber-800",
  cyan: "border-blue-500/25 bg-blue-50 text-blue-700",
  green: "border-emerald-500/25 bg-emerald-50 text-emerald-700",
  rose: "border-rose-500/25 bg-rose-50 text-rose-700",
  violet: "border-indigo-500/25 bg-indigo-50 text-indigo-700",
  zinc: "border-slate-300 bg-slate-100 text-slate-600",
};

const statusMeta: Record<ClientLeadStatus, { label: string; tone: LeadTone; dot: string }> = {
  new: { label: "Novo", tone: "violet", dot: "bg-indigo-500" },
  active: { label: "Em atendimento", tone: "cyan", dot: "bg-blue-500" },
  qualified: { label: "Qualificado", tone: "green", dot: "bg-emerald-500" },
  won: { label: "Convertido", tone: "green", dot: "bg-emerald-500" },
  lost: { label: "Perdido", tone: "rose", dot: "bg-rose-500" },
  archived: { label: "Arquivado", tone: "zinc", dot: "bg-slate-400" },
};

const emptySocialDispatchMonitor: ClientSocialDispatchMonitor = {
  items: [],
  summary: {
    blocked: 0,
    failed: 0,
    pending: 0,
    rejected: 0,
    retryable: 0,
    sending: 0,
    sent: 0,
    total: 0,
  },
};


let attendanceVapidPublicKey: string | null = null;
let attendanceVapidPublicKeyPromise: Promise<string> | null = null;

export function LeadCrmConsole({
  attendanceNotificationHref = "/dashboard/atendimento",
  commerceEnabled = true,
  conversationPanelScope,
  liveEndpoint,
  mode,
  salesCatalogItems = [],
  salesCatalogOrders: initialSalesCatalogOrders = [],
  salesCatalogPaymentSessions: initialSalesCatalogPaymentSessions = [],
  socialApprovals: initialSocialApprovals = [],
  socialDispatchMonitor: initialSocialDispatchMonitor = emptySocialDispatchMonitor,
  workspace: initialWorkspace,
}: LeadCrmConsoleProps) {
  const [workspace, setWorkspace] = useState<ClientLeadCrmWorkspace>(initialWorkspace);
  const [salesCatalogOrders, setSalesCatalogOrders] = useState<ClientSalesCatalogOrder[]>(initialSalesCatalogOrders);
  const [salesCatalogPaymentSessions, setSalesCatalogPaymentSessions] = useState<ClientSalesCatalogPaymentSession[]>(initialSalesCatalogPaymentSessions);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | ClientLeadStatus>("all");
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(workspace.leads[0]?.id ?? null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(workspace.leads[0]?.id ?? null);
  const [conversationPane, setConversationPane] = useState<"inbox" | "chat">("inbox");
  const [detailsLeadId, setDetailsLeadId] = useState<string | null>(null);
  const [socialApprovals, setSocialApprovals] = useState<ClientSocialApproval[]>(initialSocialApprovals);
  const [socialDispatchMonitor, setSocialDispatchMonitor] = useState<ClientSocialDispatchMonitor>(initialSocialDispatchMonitor);
  const resolvedLiveEndpoint = liveEndpoint !== undefined
    ? liveEndpoint
    : (mode === "atendimento" || mode === "conversas") && !conversationPanelScope
      ? "/api/dashboard/attendance/live"
      : null;

  useEffect(() => {
    if (!resolvedLiveEndpoint || (mode !== "atendimento" && mode !== "conversas")) {
      return;
    }

    const endpoint = resolvedLiveEndpoint;
    let cancelled = false;
    let inFlight = false;
    let timeoutId: number | null = null;
    let failedAttempts = 0;
    let refreshCount = 0;

    const schedule = (delayMs: number) => {
      if (cancelled) {
        return;
      }

      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }

      timeoutId = window.setTimeout(refreshLiveSnapshot, delayMs);
    };

    const getNextDelay = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return 30_000;
      }

      return failedAttempts > 0 ? Math.min(15_000, 4_000 + failedAttempts * 2_000) : 2_000;
    };

    const refreshNow = () => {
      if (!inFlight) {
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
          timeoutId = null;
        }

        void refreshLiveSnapshot();
      }
    };

    async function refreshLiveSnapshot() {
      if (cancelled || inFlight) {
        return;
      }

      inFlight = true;

      try {
        const url = new URL(endpoint, window.location.origin);
        const includeCommerceSnapshot = commerceEnabled && refreshCount % 5 === 0;
        refreshCount += 1;
        url.searchParams.set("commerce", includeCommerceSnapshot ? "1" : "0");

        const response = await fetch(url.toString(), {
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        });
        const payload = await response.json().catch(() => ({})) as AttendanceLiveSnapshotResponse;

        if (!response.ok || !payload.workspace) {
          throw new Error(payload.error ?? "Não foi possível atualizar o atendimento ao vivo.");
        }

        if (cancelled) {
          return;
        }

        failedAttempts = 0;
        setWorkspace((current) => mergeLiveLeadWorkspace(current, payload.workspace!));

        if (payload.salesCatalogOrders) {
          setSalesCatalogOrders(payload.salesCatalogOrders);
        }

        if (payload.salesCatalogPaymentSessions) {
          setSalesCatalogPaymentSessions(payload.salesCatalogPaymentSessions);
        }
      } catch {
        failedAttempts += 1;
      } finally {
        inFlight = false;

        if (!cancelled) {
          schedule(getNextDelay());
        }
      }
    }

    schedule(350);
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", refreshNow);

    return () => {
      cancelled = true;

      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }

      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", refreshNow);
    };
  }, [commerceEnabled, mode, resolvedLiveEndpoint]);

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();

    return workspace.leads.filter((lead) => {
      const matchesStatus = status === "all" || lead.status === status;
      const haystack = [
        lead.name,
        lead.phone,
        lead.email,
        lead.companyName,
        lead.agentName,
        lead.source,
        ...lead.leadFile.conversations.flatMap(conversation=>[attendanceLabel(conversation.channel),conversation.preview]),
        lead.technical.location,
        lead.qualification.mainPain,
        lead.qualification.nextBestAction,
        lead.qualification.fields.map((field) => field.value).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!query || haystack.includes(query));
    });
  }, [search, status, workspace.leads]);

  const selectedLead = workspace.leads.find((lead) => lead.id === selectedLeadId) ?? filteredLeads[0] ?? workspace.leads[0] ?? null;
  const detailsLead = workspace.leads.find((lead) => lead.id === detailsLeadId) ?? null;
  const checkoutRecordsByLead = useMemo(
    () => buildLeadCheckoutRecordMap(workspace.leads, salesCatalogOrders, salesCatalogPaymentSessions),
    [salesCatalogOrders, salesCatalogPaymentSessions, workspace.leads],
  );
  const header = getHeaderCopy(mode);
  const warnings = workspace.warnings ?? [];

  if (!workspace.companies.length) {
    const hasLoadWarning = warnings.length > 0;

    return (
      <section>
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={hasLoadWarning ? "Não conseguimos carregar os dados do CRM agora." : "Cadastre uma empresa para liberar leads, conversas e CRM."}
        />
        {hasLoadWarning ? (
          <LeadWorkspaceWarning warnings={warnings} />
        ) : (
          <Panel eyebrow="Workspace" title="Nenhuma empresa cadastrada">
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[15px] font-semibold text-slate-950">Crie sua primeira empresa</p>
                <p className="mt-1 max-w-[440px] text-[12px] leading-5 text-slate-400">
                  Depois disso, o WhatsApp, os agentes e os leads ficam vinculados a empresa correta.
                </p>
              </div>
              <Link
                className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-white transition hover:bg-blue-700"
                href="/dashboard/empresa"
              >
                Nova empresa
              </Link>
            </div>
          </Panel>
        )}
      </section>
    );
  }

  return (
    <section>
      {mode !== "atendimento" ? <PageHeader eyebrow={header.eyebrow} title={header.title} description={header.description} /> : null}
      {warnings.length ? <LeadWorkspaceWarning warnings={warnings} /> : null}

      {mode !== "conversas" && mode !== "atendimento" ? <LeadStats workspace={workspace} /> : null}

      {mode === "leads" ? (
        <LeadsView
          filteredLeads={filteredLeads}
          search={search}
          setDetailsLeadId={setDetailsLeadId}
          setSearch={setSearch}
          setStatus={setStatus}
          status={status}
        />
      ) : null}

      {mode === "crm" ? (
        <CrmView
          expandedLeadId={expandedLeadId}
          filteredLeads={filteredLeads}
          search={search}
          setDetailsLeadId={setDetailsLeadId}
          setExpandedLeadId={setExpandedLeadId}
          setSearch={setSearch}
          setStatus={setStatus}
          status={status}
        />
      ) : null}

      {mode === "conversas" ? (
        <ConversationsView
          checkoutRecordsByLead={checkoutRecordsByLead}
          conversationPane={conversationPane}
          filteredLeads={filteredLeads}
          search={search}
          selectedLead={selectedLead}
          selectedLeadId={selectedLead?.id ?? null}
          setConversationPane={setConversationPane}
          setDetailsLeadId={setDetailsLeadId}
          setSearch={setSearch}
          setSocialApprovals={setSocialApprovals}
          setSocialDispatchMonitor={setSocialDispatchMonitor}
          setSelectedLeadId={setSelectedLeadId}
          setStatus={setStatus}
          socialApprovals={socialApprovals}
          socialDispatchMonitor={socialDispatchMonitor}
          status={status}
          totalLeads={workspace.leads.length}
        />
      ) : null}

      {mode === "atendimento" ? (
        <AttendanceCenterView
          checkoutRecordsByLead={checkoutRecordsByLead}
          commerceEnabled={commerceEnabled}
          conversationPanelScope={conversationPanelScope}
          conversationPane={conversationPane}
          filteredLeads={filteredLeads}
          notificationHref={attendanceNotificationHref}
          salesCatalogItems={salesCatalogItems}
          search={search}
          selectedLeadId={selectedLead?.id ?? null}
          liveUpdatesEnabled={Boolean(resolvedLiveEndpoint)}
          setConversationPane={setConversationPane}
          setDetailsLeadId={setDetailsLeadId}
          setSearch={setSearch}
          setSelectedLeadId={setSelectedLeadId}
          workspace={workspace}
        />
      ) : null}

      {detailsLead ? (
        <LeadDetailsModal
          key={detailsLead.id}
          checkoutRecords={checkoutRecordsByLead.get(detailsLead.id) ?? []}
          contacts={workspace.leads}
          lead={detailsLead}
          onClose={() => setDetailsLeadId(null)}
        />
      ) : null}
    </section>
  );
}

function LeadWorkspaceWarning({ warnings }: { warnings: string[] }) {
  const visibleWarnings = Array.from(new Set(warnings)).slice(0, 3);

  return (
    <div className="mb-5">
      <Panel
        compact
        eyebrow="Sincronizacao"
        title="Dados temporariamente indisponiveis"
        tone="amber"
      >
        <div className="space-y-2 text-[12px] leading-5 text-amber-900">
          <p className="font-medium">O CRM continua acessivel, mas uma parte dos dados não atualizou nesta tentativa.</p>
          <ul className="space-y-1">
            {visibleWarnings.map((warning) => (
              <li className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-amber-800" key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      </Panel>
    </div>
  );
}

function LeadStats({ workspace }: { workspace: ClientLeadCrmWorkspace }) {
  return (
    <div className="mb-5 grid grid-cols-3 gap-1.5 sm:gap-2 xl:grid-cols-6">
      <KpiStat label="Total" value={String(workspace.stats.total)} tone="cyan" />
      <KpiStat label="Novos" value={String(workspace.stats.new)} tone="violet" />
      <KpiStat label="Ativos" value={String(workspace.stats.active)} tone="cyan" />
      <KpiStat label="Qualificados" value={String(workspace.stats.qualified)} tone="green" />
      <KpiStat label="Convertidos" value={String(workspace.stats.converted)} tone="green" />
      <KpiStat label="Arquivados" value={String(workspace.stats.archived)} tone="zinc" />
    </div>
  );
}

function LeadsView({
  filteredLeads,
  search,
  setDetailsLeadId,
  setSearch,
  setStatus,
  status,
}: {
  filteredLeads: ClientLeadRecord[];
  search: string;
  setDetailsLeadId: (id: string) => void;
  setSearch: (value: string) => void;
  setStatus: (value: "all" | ClientLeadStatus) => void;
  status: "all" | ClientLeadStatus;
}) {
  return (
    <Panel
      eyebrow="Comercial / Leads"
      title="Todos os leads"
      action={<NeonBadge tone="cyan">{filteredLeads.length} registros</NeonBadge>}
    >
      <LeadFilters search={search} setSearch={setSearch} setStatus={setStatus} status={status} />
      <div className="mt-4 grid gap-2 md:hidden">
        {filteredLeads.map((lead) => {
          const temperature = getTemperatureMeta(lead.qualification.temperature);

          return (
            <button
              key={lead.id}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/70"
              onClick={() => setDetailsLeadId(lead.id)}
              type="button"
            >
              <div className="flex items-start gap-3">
                <LeadAvatar lead={lead} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-950">{lead.name}</p>
                      <p className="mt-1 truncate text-[12px] text-slate-400">{lead.phone ?? lead.email ?? "Sem contato"}</p>
                    </div>
                    <StatusPill status={lead.status} />
                  </div>
                  <p className="mt-2 line-clamp-2 text-[12px] leading-5 text-slate-400">{lead.summary}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <InfoMini label="Score" value={`${lead.score}/100`} />
                <InfoMini label="Perfil" value={temperature.label} />
                <InfoMini label="Origem" value={formatPublicSource(lead.source)} />
                <InfoMini label="Último sinal" value={formatTime(lead.lastMessageAt ?? lead.updatedAt)} />
              </div>

              <span className={cn("inline-flex w-full items-center justify-center rounded-xl border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wide", temperature.className)}>
                Ver arquivo do lead
              </span>
            </button>
          );
        })}
        {!filteredLeads.length ? <EmptyState title="Nenhum lead encontrado" detail="Quando o WhatsApp receber mensagens, os leads aparecem aqui." /> : null}
      </div>

      <div className="mt-4 hidden overflow-x-auto md:block">
        <div className="min-w-[1320px]">
          <div className="grid grid-cols-[1.2fr_150px_170px_150px_130px_170px_140px_130px_110px] gap-3 border-b border-slate-200 px-3 pb-3 font-mono text-[11px] uppercase tracking-widest text-slate-500">
            <span>Nome</span>
            <span>Contato</span>
            <span>Perfil / persona</span>
            <span>Atendimento</span>
            <span>Estagio</span>
            <span>Origem / local</span>
            <span>Dispositivo</span>
            <span>IP / data</span>
            <span className="text-right">Ações</span>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredLeads.map((lead) => {
              const temperature = getTemperatureMeta(lead.qualification.temperature);

              return (
                <button
                  key={lead.id}
                  className="grid w-full grid-cols-[1.2fr_150px_170px_150px_130px_170px_140px_130px_110px] items-center gap-3 px-3 py-4 text-left transition hover:bg-blue-50/70"
                  onClick={() => setDetailsLeadId(lead.id)}
                  type="button"
                >
                  <LeadIdentity lead={lead} />
                  <div className="min-w-0 text-[12px] text-slate-600">
                    <p className="truncate">{lead.phone ?? "Sem telefone"}</p>
                    {lead.email ? <p className="mt-1 truncate text-slate-500">{lead.email}</p> : null}
                  </div>
                  <div className="min-w-0">
                    <span className={cn("inline-flex rounded-lg border px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-wide", temperature.className)}>
                      {temperature.label}
                    </span>
                    <p className="mt-1 truncate text-[11px] text-slate-400">Score {lead.score}/100</p>
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-[12px] font-semibold text-slate-950">{lead.agentName ? <AgentAvatar avatarUrl={lead.agentAvatarUrl} name={lead.agentName} size="xs" /> : null}{lead.agentName ?? "Sem agente"}</p>
                    <p className="mt-1 truncate font-mono text-[11px] uppercase tracking-wide text-slate-500">{lead.companyName}</p>
                  </div>
                  <StatusPill status={lead.status} />
                  <div className="min-w-0 text-[12px] text-slate-600">
                    <p className="truncate">{formatPublicSource(lead.source)}</p>
                    <p className="mt-1 truncate text-slate-500">{lead.technical.location ?? "Local desconhecido"}</p>
                  </div>
                  <div className="min-w-0 text-[12px] text-slate-600">
                    <p className="truncate">{lead.technical.device ?? "Não identificado"}</p>
                    <p className="mt-1 truncate text-slate-500">{[lead.technical.os, lead.technical.browser].filter(Boolean).join(" / ") || "-"}</p>
                  </div>
                  <div className="min-w-0 text-[12px] text-slate-600">
                    <p className="truncate font-mono text-[11px] text-slate-400">{lead.technical.ipAddress ?? "-"}</p>
                    <p className="mt-1 text-slate-500">{formatDate(lead.lastMessageAt ?? lead.updatedAt)}</p>
                  </div>
                  <span className="justify-self-end rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wide text-blue-700">
                    Ver arquivo
                  </span>
                </button>
              );
            })}
          </div>
          {!filteredLeads.length ? <EmptyState title="Nenhum lead encontrado" detail="Quando o WhatsApp receber mensagens, os leads aparecem aqui." /> : null}
        </div>
      </div>
    </Panel>
  );
}

function CrmView({
  expandedLeadId,
  filteredLeads,
  search,
  setDetailsLeadId,
  setExpandedLeadId,
  setSearch,
  setStatus,
  status,
}: {
  expandedLeadId: string | null;
  filteredLeads: ClientLeadRecord[];
  search: string;
  setDetailsLeadId: (id: string) => void;
  setExpandedLeadId: (id: string | null) => void;
  setSearch: (value: string) => void;
  setStatus: (value: "all" | ClientLeadStatus) => void;
  status: "all" | ClientLeadStatus;
}) {
  return (
    <Panel eyebrow="CRM / Funil" title="CRM de leads">
      <LeadFilters search={search} setSearch={setSearch} setStatus={setStatus} status={status} />
      <div className="mt-4 space-y-3">
        {filteredLeads.map((lead) => {
          const expanded = expandedLeadId === lead.id;

          return (
            <div key={lead.id} className="rounded-2xl border border-slate-200 bg-white">
              <button
                className="grid w-full gap-3 p-4 text-left md:grid-cols-[minmax(0,1.4fr)_130px_130px_130px_34px]"
                onClick={() => setExpandedLeadId(expanded ? null : lead.id)}
                type="button"
              >
                <LeadIdentity lead={lead} />
                <ScoreRing score={lead.score} />
                <StatusPill status={lead.status} />
                <span className="self-center text-[12px] text-slate-400">{formatDateTime(lead.lastMessageAt ?? lead.updatedAt)}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500">
                  {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </button>
              {expanded ? (
                <div className="grid gap-4 border-t border-slate-200 p-4 lg:grid-cols-[1fr_1.1fr]">
                  <div className="space-y-3">
                    <InfoPanel title="Resumo inteligente" text={lead.summary} />
                    <QualificationGrid lead={lead} />
                    <button
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-blue-700 transition hover:bg-blue-100"
                      onClick={() => setDetailsLeadId(lead.id)}
                      type="button"
                    >
                      Ver arquivo completo
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3">
                    <MiniChat lead={lead} messages={lead.conversation.messages.slice(-4)} />
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
        {!filteredLeads.length ? <EmptyState title="CRM sem leads" detail="Os leads entram no funil quando chegam pelo WhatsApp ou pelos links rastreados." /> : null}
      </div>
    </Panel>
  );
}

function ConversationsView({
  checkoutRecordsByLead,
  conversationPane,
  filteredLeads,
  search,
  selectedLead,
  selectedLeadId,
  setConversationPane,
  setDetailsLeadId,
  setSearch,
  setSocialApprovals,
  setSocialDispatchMonitor,
  setSelectedLeadId,
  setStatus,
  socialApprovals,
  socialDispatchMonitor,
  status,
  totalLeads,
}: {
  checkoutRecordsByLead: Map<string, LeadCheckoutRecord[]>;
  conversationPane: "inbox" | "chat";
  filteredLeads: ClientLeadRecord[];
  search: string;
  selectedLead: ClientLeadRecord | null;
  selectedLeadId: string | null;
  setConversationPane: (pane: "inbox" | "chat") => void;
  setDetailsLeadId: (id: string) => void;
  setSearch: (value: string) => void;
  setSocialApprovals: (value: ClientSocialApproval[] | ((items: ClientSocialApproval[]) => ClientSocialApproval[])) => void;
  setSocialDispatchMonitor: (value: ClientSocialDispatchMonitor) => void;
  setSelectedLeadId: (id: string) => void;
  setStatus: (value: "all" | ClientLeadStatus) => void;
  socialApprovals: ClientSocialApproval[];
  socialDispatchMonitor: ClientSocialDispatchMonitor;
  status: "all" | ClientLeadStatus;
  totalLeads: number;
}) {
  const [refreshingSocialOps, setRefreshingSocialOps] = useState(false);

  async function refreshSocialOperations() {
    setRefreshingSocialOps(true);

    try {
      const response = await fetch("/api/dashboard/social-approvals", { cache: "no-store" });
      const payload = await response.json().catch(() => ({})) as {
        approvals?: ClientSocialApproval[];
        dispatchMonitor?: ClientSocialDispatchMonitor;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(typeof payload.error === "string" ? payload.error : "Não foi possível atualizar operacao Meta.");
      }

      if (Array.isArray(payload.approvals)) {
        setSocialApprovals(payload.approvals);
      }

      if (payload.dispatchMonitor?.summary && Array.isArray(payload.dispatchMonitor.items)) {
        setSocialDispatchMonitor(payload.dispatchMonitor);
      }
    } finally {
      setRefreshingSocialOps(false);
    }
  }

  return (
    <div className="space-y-5">
      <SocialApprovalQueue
        approvals={socialApprovals}
        onReviewed={(runId, action) => {
          setSocialApprovals((items) => items.filter((item) => item.id !== runId));

          if (action === "approve") {
            void refreshSocialOperations().catch(() => undefined);
          }
        }}
        onSelectLead={(leadId) => {
          setSelectedLeadId(leadId);
          setConversationPane("chat");
        }}
      />

      <SocialDispatchMonitorPanel
        monitor={socialDispatchMonitor}
        onRefresh={refreshSocialOperations}
        onSelectLead={(leadId) => {
          setSelectedLeadId(leadId);
          setConversationPane("chat");
        }}
        refreshing={refreshingSocialOps}
      />

      <div className="grid gap-5 xl:grid-cols-[390px_minmax(0,1fr)]">
        <Panel
          className={cn(conversationPane === "chat" && "hidden xl:block")}
          eyebrow="Inbox"
          title="Conversas"
          action={<NeonBadge tone="cyan">{totalLeads} leads</NeonBadge>}
        >
          <LeadFilters compact search={search} setSearch={setSearch} setStatus={setStatus} status={status} />
          <div className="mt-4 max-h-[720px] space-y-2 overflow-y-auto pr-1">
            {filteredLeads.map((lead) => (
              <button
                key={lead.id}
                className={cn(
                  "w-full rounded-2xl border p-3 text-left transition",
                  selectedLeadId === lead.id
                    ? "border-emerald-400/45 bg-emerald-50"
                    : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/60",
                )}
                onClick={() => {
                  setSelectedLeadId(lead.id);
                  setConversationPane("chat");
                }}
                type="button"
              >
                <div className="flex items-start gap-3">
                  <LeadAvatar lead={lead} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[13px] font-semibold text-slate-950">{lead.name}</p>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500">{formatTime(lead.lastMessageAt ?? lead.updatedAt)}</span>
                    </div>
                    <p className="mt-1 truncate text-[12px] text-slate-400">{lead.conversation.preview ?? lead.summary}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusPill status={lead.status} />
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        {lead.companyName}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
            {!filteredLeads.length ? <EmptyState title="Nenhuma conversa" detail="As conversas aparecem quando o webhook receber mensagens." /> : null}
          </div>
        </Panel>

        <Panel
          className={cn(conversationPane === "inbox" && "hidden xl:block")}
          eyebrow="Atendimento / Conversa"
          title={selectedLead ? selectedLead.name : "Selecione uma conversa"}
          action={
            selectedLead ? (
              <div className="flex items-center gap-2">
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-slate-700 transition hover:bg-slate-50 xl:hidden"
                  aria-label="Voltar às conversas"
                      onClick={() => setConversationPane("inbox")}
                  type="button"
                >
                  <ChevronDown className="h-3.5 w-3.5 rotate-90" />
                  Voltar
                </button>
                <StatusPill status={selectedLead.status} />
              </div>
            ) : null
          }
        >
          {selectedLead ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-h-[calc(100svh-280px)] rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 sm:p-4 lg:min-h-[620px]">
                <ConversationHeader lead={selectedLead} />
                <div className="mt-3 h-[min(520px,calc(100svh-390px))] min-h-[340px] overflow-y-auto rounded-2xl border border-emerald-200 bg-[#efeae2] p-3 sm:mt-4 sm:p-4">
                  <ChatMessages key={selectedLead.conversation.id} leadId={selectedLead.id} conversationId={selectedLead.conversation.id} leadName={selectedLead.name} agentName={selectedLead.conversation.agentName} messages={selectedLead.conversation.messages} />
                </div>
                <div className="mt-3 grid gap-2 sm:hidden">
                  <button
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-600 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-white transition hover:bg-emerald-700"
                    onClick={() => setDetailsLeadId(selectedLead.id)}
                    type="button"
                  >
                    Abrir arquivo do lead
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <LeadSideFile
                checkoutRecords={checkoutRecordsByLead.get(selectedLead.id) ?? []}
                className="hidden lg:block"
                lead={selectedLead}
                onDetails={() => setDetailsLeadId(selectedLead.id)}
              />
            </div>
          ) : (
            <EmptyState title="Sem conversa selecionada" detail="Escolha um lead para ver o histórico completo." />
          )}
        </Panel>
      </div>
    </div>
  );
}

function AttendanceCenterView({
  checkoutRecordsByLead,
  commerceEnabled,
  conversationPanelScope,
  conversationPane,
  filteredLeads,
  notificationHref,
  salesCatalogItems,
  search,
  selectedLeadId,
  liveUpdatesEnabled,
  setConversationPane,
  setDetailsLeadId,
  setSearch,
  setSelectedLeadId,
  workspace,
}: {
  checkoutRecordsByLead: Map<string, LeadCheckoutRecord[]>;
  commerceEnabled: boolean;
  conversationPanelScope?: ConversationPanelScope;
  conversationPane: "inbox" | "chat";
  filteredLeads: ClientLeadRecord[];
  notificationHref: string;
  salesCatalogItems: ClientSalesCatalogItem[];
  search: string;
  selectedLeadId: string | null;
  liveUpdatesEnabled: boolean;
  setConversationPane: (pane: "inbox" | "chat") => void;
  setDetailsLeadId: (id: string) => void;
  setSearch: (value: string) => void;
  setSelectedLeadId: (id: string) => void;
  workspace: ClientLeadCrmWorkspace;
}) {
  const router = useRouter();
  const paneRef = useAvailablePaneHeight(conversationPane);
  const [mobileBagOpen, setMobileBagOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);
  const [blockTarget, setBlockTarget] = useState<{ id: string; name: string } | null>(null);
  const [blockChanges, setBlockChanges] = useState<Record<string, boolean>>({});
  const canResetLead = useAssistedLeadReset(!conversationPanelScope);
  const [resetLeadIds, setResetLeadIds] = useState<Set<string>>(() => new Set());
  const [inboxTab, setInboxTab] = useState<AttendanceInboxTab>("all");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [channelFilter, setChannelFilter] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [leadCarts, setLeadCarts] = useState<Record<string, AttendanceCartItem[]>>({});
  const [deletedCatalogItemIds, setDeletedCatalogItemIds] = useState<Set<string>>(() => new Set());
  const [cartCheckoutBusy, setCartCheckoutBusy] = useState(false);
  const [catalogDeleteBusyId, setCatalogDeleteBusyId] = useState<string | null>(null);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [replyBusy, setReplyBusy] = useState(false);
  const pendingReply = useRef(new Map<string,{text:string;requestId:string}>());
  const [handoffNotices, setHandoffNotices] = useState<Record<string, { tone: "success" | "error"; message: string } | null>>({});
  const [handoffOverrides, setHandoffOverrides] = useState<Record<string, ClientLeadHumanIntervention>>({});
  const [manualMessages, setManualMessages] = useState<Record<string, ClientLeadMessage[]>>({});
  const [handoffTick, setHandoffTick] = useState(() => Date.now());
  const [selectedQueueKey, setSelectedQueueKey] = useState("all");
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [pushPrompt, setPushPrompt] = useState<AttendancePushPromptState>(() => ({
    busy: false,
    dismissed: false,
    message: null,
    permission: "unsupported",
    visible: false,
  }));
  const [soundPermission, setSoundPermission] = useState<AttendanceSoundPermissionState>("unknown");
  const manualReplyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const notifiedLeadMessages = useRef(new Set<string>());
  const notificationSeeded = useRef(false);
  const syncedPushContextKeys = useRef(new Set<string>());

  const allThreads = useMemo(() => buildAttendanceThreads(workspace.leads.filter(lead => !resetLeadIds.has(lead.id))), [workspace.leads, resetLeadIds]);
  const attendanceThreads = useMemo(() => buildAttendanceThreads(filteredLeads.filter((lead) => !resetLeadIds.has(lead.id))), [filteredLeads, resetLeadIds]);
  const queueFilters = useMemo(
    () => buildAttendanceQueueFilters(workspace.attendanceQueues, attendanceThreads.filter((thread) => channelFilter === "all" || (thread.conversation?.channel ?? thread.lead.channel) === channelFilter)),
    [attendanceThreads, channelFilter, workspace.attendanceQueues],
  );
  const agentFilters = queueFilters.filter((queue) => queue.key !== "all" && queue.key !== "unassigned" && (queue.count > 0 || queue.status === "connected" || queue.key === selectedQueueKey));
  const severalAgents = agentFilters.length > 1;
  const selectedQueueExists = queueFilters.some((queue) => queue.key === selectedQueueKey);
  const effectiveQueueKey = selectedQueueExists ? selectedQueueKey : "all";
  const activeQueueFilter = queueFilters.find((queue) => queue.key === effectiveQueueKey) ?? null;
  const queueThreads = useMemo(
    () => attendanceThreads.filter((thread) => matchesAttendanceQueue(thread, effectiveQueueKey)
      && (channelFilter === "all" || (thread.conversation?.channel ?? thread.lead.channel) === channelFilter)),
    [attendanceThreads, effectiveQueueKey, channelFilter],
  );
  const tabItems = useMemo(() => buildAttendanceThreadTabs(queueThreads, handoffOverrides), [queueThreads, handoffOverrides]);
  const visibleThreads = useMemo(
    () => queueThreads.filter((thread) => matchesAttendanceThreadTab(thread, inboxTab, handoffOverrides)),
    [handoffOverrides, inboxTab, queueThreads],
  );
  const activeThread = selectedThreadKey
    ? allThreads.find(thread => thread.key === selectedThreadKey) ?? null
    : visibleThreads.find(thread => thread.lead.id === selectedLeadId) ?? visibleThreads[0] ?? null;
  const activeLead = activeThread?.lead ?? null;
  const activeConversation = activeThread?.conversation ?? null;
  const social = isSocialChat(activeConversation?.channel);
  const activeHumanIntervention = activeThread ? getThreadHumanIntervention(activeThread, handoffOverrides) : emptyClientHumanIntervention();
  const whatsappBlocked = activeLead ? blockChanges[activeLead.id] ?? activeLead.whatsappBlocked === true : false;
  const socialBlocked = social && activeHumanIntervention.reason === "social_blocked";
  const [pendingSocial, setPendingSocial] = useState<ClientSocialApproval[]>([]);
  const [approvalRevision, setApprovalRevision] = useState(0);
  const activeConversationId = activeThread?.conversationId ?? null;
  useEffect(() => {
    if (!social || !activeConversationId || socialBlocked) return;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/dashboard/social-approvals", {cache:"no-store",signal:controller.signal});
        if(!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted) setPendingSocial((data.approvals ?? []).filter((a:ClientSocialApproval) => a.conversationId === activeConversationId));
      } catch { /* Keep the last confirmed queue until the next refresh. */ }
    };
    void refresh();
    const timer = setInterval(refresh, 20000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [activeConversationId, approvalRevision, social, socialBlocked]);
  const draftKey = attendanceDraftKey(conversationPanelScope, activeLead?.companyId, activeConversation?.channel ?? activeLead?.channel, activeConversationId, activeLead?.id);
  const noticeKey = draftKey ?? "none";
  const handoffNotice = handoffNotices[noticeKey] ?? null;
  function setHandoffNotice(value: { tone: "success" | "error"; message: string } | null) {
    setHandoffNotices(current => ({ ...current, [noticeKey]: value }));
  }
  const manualReply = draftKey ? drafts[draftKey] ?? "" : "";
  function setManualReply(value: string) {
    if (draftKey) setDrafts(current => ({ ...current, [draftKey]: value }));
  }
  const threadSnapshot = useRef(allThreads);
  useEffect(() => { threadSnapshot.current = allThreads; }, [allThreads]);
  useEffect(() => {
    function restoreConversation() {
      const params = new URLSearchParams(window.location.search);
      const conversation = params.get("conversation");
      const lead = params.get("lead");
      if (!conversation && !lead) { setConversationPane("inbox"); setMobileBagOpen(false); return; }
      const thread = threadSnapshot.current.find(item => conversation ? item.conversationId === conversation : item.lead.id === lead);
      setSelectedThreadKey(thread?.key ?? "unavailable");
      if (thread) setSelectedLeadId(thread.lead.id);
      setConversationPane("chat");
      setMobileBagOpen(false);
    }
    restoreConversation();
    window.addEventListener("popstate", restoreConversation);
    return () => window.removeEventListener("popstate", restoreConversation);
  }, [setConversationPane, setSelectedLeadId]);

  function openThread(thread: AttendanceThread) {
    const url = new URL(window.location.href);
    const hadConversation = url.searchParams.has("conversation") || url.searchParams.has("lead");
    url.searchParams.delete("conversation"); url.searchParams.delete("lead");
    url.searchParams.set(thread.conversationId ? "conversation" : "lead", thread.conversationId ?? thread.lead.id);
    if (hadConversation) window.history.replaceState(window.history.state, "", url);
    else window.history.pushState({ ...window.history.state, attendanceFromInbox: true }, "", url);
    setSelectedThreadKey(thread.key); setSelectedLeadId(thread.lead.id); setConversationPane("chat");
    setHandoffNotice(null);
  }
  function returnToInbox() {
    if (window.history.state?.attendanceFromInbox) window.history.back();
    else {
      const url = new URL(window.location.href);
      url.searchParams.delete("conversation"); url.searchParams.delete("lead");
      window.history.replaceState(window.history.state, "", url);
      setConversationPane("inbox"); setMobileBagOpen(false);
    }
  }

  function pickAgent(key: string) {
    setSelectedQueueKey(key);
    setSelectedThreadKey(null);
    setConversationPane("inbox");
  }
  const activeAgentIdentity = activeThread ? getThreadAgentIdentity(activeThread) : getAttendanceAgentIdentity(null, activeQueueFilter, effectiveQueueKey);
  const activeLinePhone = activeConversation?.whatsappInstancePhone ?? null;
  const activePushContext = useMemo(
    () => buildAttendancePushContext(activeLead, activeConversation),
    [activeConversation, activeLead],
  );
  const chatLockedByPush = Boolean(activeThread && shouldRequireAttendancePush(pushPrompt.permission)) || socialBlocked;
  const activeMessages = activeThread
    ? mergeConversationMessages(
        activeConversation?.messages ?? activeThread.lead.conversation.messages,
        activeConversationId ? manualMessages[activeConversationId] ?? [] : [],
      )
    : [];
  const handoffCountdown = formatHumanInterventionCountdown(activeHumanIntervention, handoffTick);
  const activeCartKey = activeConversationId ?? activeThread?.key ?? activeLead?.id ?? null;
  const activeCartItems = activeCartKey ? leadCarts[activeCartKey] ?? [] : [];
  const activeCartTotalCents = activeCartItems.reduce((total, item) => total + (item.unitPriceCents * item.quantity), 0);
  const activeCheckoutRecords = activeLead ? checkoutRecordsByLead.get(activeLead.id) ?? [] : [];
  const visibleCatalogItems = useMemo(
    () => (commerceEnabled ? salesCatalogItems.filter((item) => !deletedCatalogItemIds.has(item.id)) : []),
    [commerceEnabled, deletedCatalogItemIds, salesCatalogItems],
  );

  useEffect(() => {
    const textarea = manualReplyTextareaRef.current;

    if (!textarea) {
      return;
    }

    const maxHeight = 120;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [manualReply]);
  const availableCatalogItemIds = useMemo(
    () => new Set(visibleCatalogItems.filter((item) => item.status === "active").map((item) => item.id)),
    [visibleCatalogItems],
  );
  const activeCatalogProducts = useMemo(
    () => buildAttendanceCatalogProducts(visibleCatalogItems, activeLead?.companyId ?? null),
    [activeLead?.companyId, visibleCatalogItems],
  );

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        setLeadCarts((current) => removeUnavailableCatalogCartItems(current, availableCatalogItemIds));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [availableCatalogItemIds]);

  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
      return;
    }

    const channel = new BroadcastChannel(salesCatalogBrowserEventsChannel);

    channel.onmessage = (event: MessageEvent<SalesCatalogBrowserEvent>) => {
      if (event.data?.type === "sales-catalog-updated") {
        router.refresh();
        return;
      }

      if (event.data?.type === "sales-catalog-item-deleted" && typeof event.data.itemId === "string") {
        setDeletedCatalogItemIds((current) => {
          const next = new Set(current);
          next.add(event.data.itemId as string);
          return next;
        });
        router.refresh();
      }
    };

    return () => channel.close();
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    if (liveUpdatesEnabled) {
      return;
    }

    let lastRefreshAt = 0;
    const refreshCatalogSnapshot = () => {
      const now = Date.now();
      if (now - lastRefreshAt < 1500) {
        return;
      }

      lastRefreshAt = now;
      router.refresh();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshCatalogSnapshot();
      }
    };

    window.addEventListener("focus", refreshCatalogSnapshot);
    window.addEventListener("pageshow", refreshCatalogSnapshot);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", refreshCatalogSnapshot);
      window.removeEventListener("pageshow", refreshCatalogSnapshot);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [liveUpdatesEnabled, router]);

  function updateActiveCart(updater: (items: AttendanceCartItem[]) => AttendanceCartItem[]) {
    if (!activeCartKey) {
      return;
    }

    setLeadCarts((current) => ({
      ...current,
      [activeCartKey]: updater(current[activeCartKey] ?? []),
    }));
  }

  function addQuickCartItem(product: AttendanceQuickProduct) {
    updateActiveCart((items) => {
      const existing = items.find((item) => item.id === product.id);

      if (existing) {
        return items.map((item) => (
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        ));
      }

      return [
        ...items,
        {
          id: product.id,
          name: product.name,
          note: product.category,
          quantity: 1,
          source: "catalog",
          unitPriceCents: product.priceCents,
        },
      ];
    });
  }

  function addManualCartItem(input: { name: string; priceCents: number; quantity: number }) {
    updateActiveCart((items) => [
      ...items,
      {
        id: `manual-${Date.now()}-${items.length}`,
        name: input.name,
        quantity: input.quantity,
        source: "manual",
        unitPriceCents: input.priceCents,
      },
    ]);
  }

  function updateCartItemQuantity(itemId: string, quantity: number) {
    updateActiveCart((items) => {
      if (quantity <= 0) {
        return items.filter((item) => item.id !== itemId);
      }

      return items.map((item) => (
        item.id === itemId ? { ...item, quantity } : item
      ));
    });
  }

  function removeCartItem(itemId: string) {
    updateActiveCart((items) => items.filter((item) => item.id !== itemId));
  }

  function clearActiveCart() {
    updateActiveCart(() => []);
  }

  async function deleteQuickCatalogProduct(product: AttendanceQuickProduct) {
    if (catalogDeleteBusyId) {
      return;
    }

    setCatalogDeleteBusyId(product.id);
    setHandoffNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: product.companyId,
          itemId: product.id,
        }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível excluir o produto.");
      }

      setDeletedCatalogItemIds((current) => {
        const next = new Set(current);
        next.add(product.id);
        return next;
      });
      setLeadCarts((current) => {
        let changed = false;
        const next: Record<string, AttendanceCartItem[]> = {};

        for (const [key, items] of Object.entries(current)) {
          const filteredItems = items.filter((item) => !(item.source === "catalog" && item.id === product.id));
          if (filteredItems.length !== items.length) {
            changed = true;
          }
          next[key] = filteredItems;
        }

        return changed ? next : current;
      });
      setHandoffNotice({
        tone: "success",
        message: "Produto removido do catálogo e das sacolas abertas.",
      });
      router.refresh();
    } catch (error) {
      setHandoffNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado ao excluir produto.",
      });
    } finally {
      setCatalogDeleteBusyId(null);
    }
  }

  function useCartSummaryInReply() {
    if (!activeLead || !activeCartItems.length) {
      return;
    }

    setManualReply(buildLeadCartSummary(activeLead, activeCartItems));
    setHandoffNotice({
      tone: "success",
      message: "Resumo da sacola pronto no campo de resposta.",
    });
  }

  async function createCartCheckoutAndSend() {
    if (!activeLead || !activeConversationId || !activeCartItems.length) {
      setHandoffNotice({
        tone: "error",
        message: "Escolha uma conversa e adicione itens na sacola antes de gerar checkout.",
      });
      return;
    }

    setCartCheckoutBusy(true);
    setHandoffNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_cart_checkout",
          companyId: activeLead.companyId,
          conversationId: activeConversationId,
          customerEmail: activeLead.email,
          customerName: activeLead.name,
          customerPhone: activeLead.phone,
          leadId: activeLead.id,
          totalCents: activeCartTotalCents,
          items: activeCartItems.map((item) => ({
            catalogItemId: item.source === "catalog" ? item.id : null,
            name: item.name,
            note: item.note,
            quantity: item.quantity,
            source: item.source,
            totalCents: item.unitPriceCents * item.quantity,
            unitPriceCents: item.unitPriceCents,
          })),
        }),
      });
      const payload = await response.json().catch(() => ({})) as {
        checkoutUrl?: string;
        trackingUrl?: string;
        error?: string;
      };

      if (!response.ok || !payload.checkoutUrl) {
        throw new Error(payload.error ?? "Não foi possível gerar o checkout da sacola.");
      }

      const checkoutUrl = payload.trackingUrl ?? payload.checkoutUrl;
      const message = buildLeadCheckoutMessage(activeLead, activeCartItems, checkoutUrl);
      const sent = await sendManualReply(message, "Checkout enviado pelo painel. IA pausada nesta conversa.");

      if (sent) {
        clearActiveCart();
      }
    } catch (error) {
      setHandoffNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado ao gerar checkout.",
      });
    } finally {
      setCartCheckoutBusy(false);
    }
  }

  function promptAttendancePushPermission() {
    const permission = readAttendancePushPermissionState();

    if (permission === "granted") {
      setPushPrompt((current) => ({
        ...current,
        busy: false,
        message: null,
        permission,
        visible: false,
      }));
      return;
    }

    if (permission === "unsupported") {
      setPushPrompt((current) => ({
        ...current,
        permission,
        visible: false,
      }));
      return;
    }

    setPushPrompt((current) => ({
      ...current,
      message: permission === "denied"
        ? "As notificações estão bloqueadas no navegador. Libere pelo cadeado ao lado do endereço."
        : current.message,
      permission,
      visible: true,
    }));
  }

  async function enableAttendancePushNotifications(context = activePushContext) {
    const soundPrimePromise = primeAttendanceNotificationSound();

    setPushPrompt((current) => ({
      ...current,
      busy: true,
      message: "Quando o navegador perguntar, clique em Permitir. O painel também vai ativar o aviso sonoro.",
      visible: true,
    }));

    const result = await requestAttendancePushSubscription(context);
    const audioPermission = await soundPrimePromise;
    const permission = readAttendancePushPermissionState();
    setSoundPermission(audioPermission);

    if (result === "granted") {
      syncedPushContextKeys.current.add(formatAttendancePushContextKey(context));
    }

    setPushPrompt((current) => ({
      ...current,
      busy: false,
      dismissed: result === "granted" ? false : current.dismissed,
      message: getAttendancePushPromptMessage(result),
      permission,
      visible: result !== "granted",
    }));
  }

  function dismissAttendancePushPrompt() {
    setPushPrompt((current) => ({
      ...current,
      dismissed: true,
      visible: false,
    }));
  }

  function primeAttendanceSoundFromUserGesture() {
    if (soundPermission === "ready" || soundPermission === "unsupported") {
      return;
    }

    void primeAttendanceNotificationSound().then((permission) => {
      setSoundPermission(permission);
    });
  }

  useEffect(() => {
    const interval = window.setInterval(() => setHandoffTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const refreshPermission = () => {
      const permission = readAttendancePushPermissionState();
      setSoundPermission(readAttendanceSoundPermissionState());

      setPushPrompt((current) => current.permission === permission
        ? current
        : {
            ...current,
            message: permission === "granted" ? null : current.message,
            permission,
            visible: permission === "granted" ? false : current.visible,
          });
    };

    refreshPermission();
    window.addEventListener("focus", refreshPermission);
    document.addEventListener("visibilitychange", refreshPermission);

    return () => {
      window.removeEventListener("focus", refreshPermission);
      document.removeEventListener("visibilitychange", refreshPermission);
    };
  }, []);

  useEffect(() => {
    if (pushPrompt.permission !== "granted" || !activePushContext.organizationId) {
      return;
    }

    const contextKey = formatAttendancePushContextKey(activePushContext);

    if (syncedPushContextKeys.current.has(contextKey)) {
      return;
    }

    syncedPushContextKeys.current.add(contextKey);

    void requestAttendancePushSubscription(activePushContext, { requestPermission: false }).then((result) => {
      const permission = readAttendancePushPermissionState();

      if (result !== "granted") {
        syncedPushContextKeys.current.delete(contextKey);
      }

      setPushPrompt((current) => ({
        ...current,
        message: result === "granted" ? null : current.message,
        permission,
        visible: result === "granted" ? false : current.visible,
      }));
    });
  }, [activePushContext, pushPrompt.permission]);

  useEffect(() => {
    const inboundMessages = attendanceThreads.flatMap((thread) =>
      (thread.conversation?.messages ?? thread.lead.conversation.messages)
        .filter((message) => message.author === "lead" || message.direction === "inbound")
        .map((message) => ({ lead: thread.lead, message })),
    );

    if (!notificationSeeded.current) {
      for (const item of inboundMessages) {
        notifiedLeadMessages.current.add(item.message.id);
      }

      notificationSeeded.current = true;
      return;
    }

    for (const item of inboundMessages) {
      if (notifiedLeadMessages.current.has(item.message.id)) {
        continue;
      }

      notifiedLeadMessages.current.add(item.message.id);
      promptAttendancePushPermission();
      void playAttendanceLeadNotificationSound().then((permission) => {
        setSoundPermission(permission);
      });
      showLeadBrowserNotification(item.lead, item.message, notificationHref);
    }
  }, [attendanceThreads, notificationHref]);

  async function updateHumanHandoff(action: "pause" | "resume" | "block") {
    if (!activeConversationId) {
      setHandoffNotice({ tone: "error", message: "Esta conversa ainda não tem ID vinculado para pausar a IA." });
      return;
    }

    setHandoffBusy(true);
    setHandoffNotice(null);

    try {
      const response = await fetch("/api/dashboard/conversations/handoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          conversationId: activeConversationId,
          minutes: 60,
          panelScope: conversationPanelScope,
        }),
      });
      const payload = await response.json().catch(() => ({})) as {
        error?: string;
        humanIntervention?: ClientLeadHumanIntervention;
      };

      if (!response.ok || !payload.humanIntervention) {
        throw new Error(payload.error ?? "Não foi possível atualizar a intervencao humana.");
      }

      setHandoffOverrides((current) => ({
        ...current,
        [activeConversationId]: payload.humanIntervention!,
      }));
      setHandoffNotice({
        tone: "success",
        message: action === "block" ? "Atendimento bloqueado nesta conversa." : action === "pause" ? "IA pausada para atendimento humano." : "IA retomada para esta conversa.",
      });
      router.refresh();
      return true;
    } catch (error) {
      setHandoffNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado ao atualizar atendimento.",
      });
    } finally {
      setHandoffBusy(false);
    }
  }

  async function sendManualReply(textOverride?: string, successMessage = "Resposta enviada pelo painel. IA pausada nesta conversa.") {
    if (replyBusy) {
      return false;
    }

    const text = (textOverride ?? manualReply).trim();

    if (!activeConversationId) {
      setHandoffNotice({ tone: "error", message: "Escolha uma conversa válida antes de responder." });
      return false;
    }

    if (!text) {
      setHandoffNotice({ tone: "error", message: "Digite uma mensagem para enviar." });
      return false;
    }

    setReplyBusy(true);
    setHandoffNotice(null);

    try {
      if (social) {
        if (socialBlocked || (!activeHumanIntervention.active && !await updateHumanHandoff("pause"))) return false;
        const prior = pendingReply.current.get(activeConversationId);
        const requestId = prior?.text === text ? prior.requestId : crypto.randomUUID();
        pendingReply.current.set(activeConversationId,{text,requestId});
        const response = await fetch("/api/dashboard/meta-social/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId: activeConversationId, requestId, text }),
        });
        const payload = await response.json().catch(() => ({}));
        if (payload.status === "sent" || payload.status === "failed") pendingReply.current.delete(activeConversationId);
        if (!response.ok || payload.status !== "sent") {
          throw new Error(payload.error || (payload.status === "failed" ? "A Meta recusou o envio." : "Envio sem confirmação. Confira o canal antes de tentar novamente."));
        }
        setDrafts(current => acknowledgeAttendanceDraft(current, draftKey, manualReply));
        setHandoffNotice({tone:"success", message:`Resposta enviada via ${attendanceLabel(activeConversation?.channel)}.`});
        router.refresh();
        return true;
      }
      const response = await fetch("/api/dashboard/conversations/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConversationId,
          panelScope: conversationPanelScope,
          text,
        }),
      });
      const payload = await response.json().catch(() => ({})) as {
        error?: string;
        humanIntervention?: ClientLeadHumanIntervention;
        message?: ClientLeadMessage;
      };

      if (!response.ok || !payload.message) {
        throw new Error(payload.error ?? "Não foi possível enviar a resposta pelo painel.");
      }

      setManualMessages((current) => ({
        ...current,
        [activeConversationId]: [
          ...(current[activeConversationId] ?? []),
          payload.message!,
        ],
      }));

      if (payload.humanIntervention) {
        setHandoffOverrides((current) => ({
          ...current,
          [activeConversationId]: payload.humanIntervention!,
        }));
      }

      if (textOverride === undefined) setDrafts(current => acknowledgeAttendanceDraft(current, draftKey, manualReply));
      setHandoffNotice({ tone: "success", message: successMessage });
      router.refresh();
      return true;
    } catch (error) {
      setHandoffNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado ao responder pelo painel.",
      });
      return false;
    } finally {
      setReplyBusy(false);
    }
  }

  function handleManualReplySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendManualReply();
  }

  function handleManualReplyKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendManualReply();
    }
  }

  return (
    <div className="ch-attendance space-y-3" data-pane={conversationPane} onPointerDown={primeAttendanceSoundFromUserGesture}>
      {blockTarget && <BlockLeadDialog leadId={blockTarget.id} name={blockTarget.name} onClose={() => setBlockTarget(null)} onChanged={blocked => setBlockChanges(now => ({ ...now, [blockTarget.id]: blocked }))} />}
      {canResetLead && resetTarget && <ResetLeadDialog leadId={resetTarget.id} name={resetTarget.name} panelScope={conversationPanelScope}
        onClose={() => setResetTarget(null)} onDeleted={(leadIds) => {
          setResetLeadIds((current) => new Set([...current, ...leadIds]));
          setSelectedThreadKey(null); setSelectedLeadId(""); setConversationPane("inbox");
          const removedKeys = new Set(leadIds);
          for (const thread of attendanceThreads) {
            if (!removedKeys.has(thread.lead.id)) continue;
            removedKeys.add(thread.key);
            if (thread.conversationId) removedKeys.add(thread.conversationId);
          }
          setManualReply("");
          setLeadCarts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !removedKeys.has(key))));
          setManualMessages((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !removedKeys.has(key))));
          setHandoffOverrides((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !removedKeys.has(key))));
          setHandoffNotice(null); router.refresh();
        }} />}
      <div
        className="ch-attendance-frame overflow-hidden rounded-xl border"
        style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface)" }}
      >
        <div ref={paneRef} className="ch-attendance-grid grid" data-bag-open={mobileBagOpen}>
          <aside
            className={cn(
              "flex h-full min-h-0 min-w-0 flex-col border-b bg-white xl:border-b-0 xl:border-r",
              (conversationPane === "chat" || mobileBagOpen) && "hidden xl:flex",
            )}
            style={{ borderColor: "var(--ch-border)" }}
          >
            <div className="ch-inbox-toolbar">
              <div className="ch-inbox-title"><div><h1>Atendimento</h1><span>{queueThreads.length} conversas{conversationPanelScope ? " · interno" : ""}</span></div>
                <button type="button" aria-label="Filtros de atendimento" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}><Filter size={18}/></button>
                <Link aria-label="Configurar agentes" href={conversationPanelScope ? "/admin/whatsapp/agentes" : "/dashboard/whatsapp"}><Bot size={19}/></Link>
              </div>
              <label className="ch-inbox-search"><Search size={17}/><input aria-label="Buscar conversas" type="search" placeholder="Buscar conversa…" value={search} onChange={event => setSearch(event.target.value)}/></label>
              {severalAgents && <div className="ch-inbox-agents" role="group" aria-label="Conversas de qual agente">
                <p><span>{effectiveQueueKey === "all" ? "Conversas de todos os agentes" : "Só as conversas de um agente"}</span>
                  {effectiveQueueKey !== "all" && <button type="button" onClick={() => pickAgent("all")}>Ver todos</button>}</p>
                <div>{agentFilters.map(queue => <button key={queue.key} type="button" aria-pressed={effectiveQueueKey === queue.key} title={[queue.label, queue.phone, `${queue.count} ${queue.count === 1 ? "conversa" : "conversas"}`].filter(Boolean).join(" · ")} onClick={() => pickAgent(effectiveQueueKey === queue.key ? "all" : queue.key)}>
                  <AgentAvatar avatarUrl={queue.avatarUrl} name={queue.label} size="sm" />
                  <span><strong>{queue.label}</strong><small>{[queue.phone ? `final ${queue.phone.slice(-4)}` : null, queue.count].filter(value => value !== null).join(" · ")}</small></span>
                </button>)}</div>
              </div>}
              <select className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700" aria-label="Canal de atendimento" value={channelFilter} onChange={event => {
                setChannelFilter(event.target.value);
                setSelectedThreadKey(null);
                setSelectedQueueKey("all");
                setConversationPane("inbox");
              }}>
                <option value="all">Todos os canais</option>
                {Object.entries(attendanceChannels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <div className="ch-inbox-tabs">{tabItems.filter(item => item.value === "all" || item.value === "unread").map(item => <button key={item.value} type="button" aria-pressed={inboxTab === item.value} onClick={() => setInboxTab(item.value)}>{item.value === "all" ? "Todas" : "Não lidas"}<span>{item.count}</span></button>)}
              <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>{inboxTab !== "all" && inboxTab !== "unread" ? tabItems.find(item => item.value === inboxTab)?.label : effectiveQueueKey !== "all" ? "Filtrado" : "Mais"}<ChevronDown size={14}/></button></div>
              {filtersOpen && <div className="ch-inbox-filters"><label>Agente<select value={effectiveQueueKey} onChange={event => setSelectedQueueKey(event.target.value)}>{queueFilters.map(queue => <option key={queue.key} value={queue.key}>{queue.label} ({queue.count})</option>)}</select></label><label>Status<select value={inboxTab} onChange={event => setInboxTab(event.target.value as AttendanceInboxTab)}>{tabItems.map(item => <option key={item.value} value={item.value}>{item.label} ({item.count})</option>)}</select></label></div>}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {visibleThreads.map((thread) => {
                const lead = thread.lead;
                const latestMessage = thread.latestMessage;
                const humanIntervention = getThreadHumanIntervention(thread, handoffOverrides);
                const queueLabel = formatThreadQueueLabel(thread);
                const selected = activeThread?.key === thread.key;

                return (
                  <button
                    key={thread.key}
                    aria-current={selected ? "true" : undefined}
                    className={cn(
                      "ch-thread-row grid w-full grid-cols-[40px_minmax(0,1fr)] gap-3 border-b px-4 py-3 text-left transition",
                      selected ? "bg-blue-50" : "bg-white hover:bg-slate-50",
                    )}
                    onClick={() => {
                      openThread(thread);
                    }}
                    style={{ borderColor: "var(--ch-border)" }}
                    type="button"
                  >
                    <LeadAvatar lead={lead} />
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[14px] font-semibold text-slate-950">{lead.name}</p>
                        <span className="ch-meta shrink-0 tabular-nums">{formatTime(thread.lastMessageAt ?? lead.updatedAt)}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[13.5px] text-slate-600">
                        {latestMessage ? formatThreadMessagePreview(latestMessage) : thread.conversation?.preview ?? lead.conversation.preview ?? lead.summary}
                      </p>
                      <div className="ch-thread-meta"><span className="ch-thread-agent"><span title={attendanceLabel(thread.conversation?.channel ?? lead.channel)}><InboxChannelMark channel={thread.conversation?.channel ?? lead.channel} /><span className="sr-only">{attendanceLabel(thread.conversation?.channel ?? lead.channel)}, </span></span>
                        {queueLabel === "Sem agente" ? <em>{attendanceLabel(thread.conversation?.channel ?? lead.channel)}</em> : <><AgentAvatar avatarUrl={getThreadAgentIdentity(thread).avatarUrl} name={queueLabel} size="xs" /><em>{queueLabel}</em></>}</span><span>{humanIntervention.active ? "IA pausada" : statusOptions.find(item => item.value === lead.status)?.label}</span>{hasUnreadThreadSignal(thread) && <b aria-label="Não lida">●</b>}</div>
                    </div>
                  </button>
                );
              })}
              {!visibleThreads.length ? (
                <div className="p-4">
                  <EmptyState title={search ? "Nenhuma conversa encontrada" : "Nada neste filtro"} detail={search ? "Tente outro nome ou limpe a busca." : "Troque o filtro para ver outras conversas."} />
                  {search && <button type="button" className="mt-3 text-sm font-semibold text-blue-700" onClick={() => setSearch("")}>Limpar busca</button>}
                </div>
              ) : null}
            </div>
          </aside>

          <main className={cn("ch-chat-main min-h-0 min-w-0", (conversationPane === "inbox" || mobileBagOpen) && "hidden xl:block")}>
            {activeLead ? (
              <div className="flex h-full min-h-0 flex-col">
                <div className="ch-chat-header flex flex-col border-b" style={{ borderColor: "var(--ch-border)" }}>
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      className="ch-icon-button -ml-2 shrink-0 xl:hidden"
                      onClick={returnToInbox}
                      aria-label="Voltar às conversas"
                      type="button"
                    >
                      <ChevronDown className="h-5 w-5 rotate-90" />
                    </button>
                    <LeadAvatar lead={activeLead} />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-slate-950">{activeLead.name}</p>
                      <p className="ch-meta truncate">
                        <InboxChannelMark channel={activeConversation?.channel ?? activeLead.channel} />
                        {[attendanceLabel(activeConversation?.channel ?? activeLead.channel), social ? null : activeLead.phone].filter(Boolean).join(" · ") || activeLead.companyName}
                      </p>
                      {(social ? activeConversation?.agentName : activeAgentIdentity.name) && <p className="ch-served-by">
                        <AgentAvatar avatarUrl={activeAgentIdentity.avatarUrl} name={activeAgentIdentity.name} size="xs" />
                        <span>Agente <strong>{activeAgentIdentity.name}</strong>{activeLinePhone ? ` · final ${activeLinePhone.slice(-4)}` : ""}</span>
                      </p>}
                    </div>
                  </div>
                  <div className="ch-chat-actions flex min-w-0 items-center gap-2 lg:justify-end">

                    <button
                      className={cn(
                        "ch-btn !min-h-9 !px-3 !text-[13px] disabled:cursor-not-allowed disabled:opacity-70",
                        activeHumanIntervention.active ? "ch-btn-secondary" : "ch-btn-primary",
                      )}
                      disabled={handoffBusy || replyBusy || chatLockedByPush}
                      onClick={() => void updateHumanHandoff(activeHumanIntervention.active ? "resume" : "pause")}
                      type="button"
                    >
                      {handoffBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : activeHumanIntervention.active ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
                      {activeHumanIntervention.active ? "Retomar IA" : "Assumir"}
                    </button>
                    <button
                      className="ch-btn ch-btn-secondary !min-h-9 !px-3 !text-[13px]"
                      onClick={() => setDetailsLeadId(activeLead.id)}
                      type="button"
                    >
                      <FileText className="h-4 w-4" />
                      Ficha do lead
                    </button>
                    {activeConversation?.channel === "whatsapp" && activeConversation.whatsappInstanceId && <button type="button" onClick={() => setBlockTarget({ id: activeLead.id, name: activeLead.name })}
                      className="ch-btn ch-btn-secondary !min-h-9 !px-3 !text-[13px] !text-red-700" title={whatsappBlocked ? "Voltar a receber mensagens deste contato" : "Bloquear golpe, spam ou abuso"}>
                      <Ban className="h-4 w-4" /> {whatsappBlocked ? "Desbloquear" : "Bloquear"}
                    </button>}
                    {social && <button type="button" className="ch-btn ch-btn-secondary !min-h-9 !px-3 !text-[13px] !text-red-700" disabled={handoffBusy || replyBusy}
                      title="Bloqueia o atendimento nesta conversa na ConnectyHub"
                      onClick={() => void updateHumanHandoff(socialBlocked ? "resume" : "block")}>
                      <Ban className="h-4 w-4"/>{socialBlocked ? "Desbloquear" : "Bloquear"}
                    </button>}
                    {!social && canResetLead && <button type="button" onClick={() => setResetTarget({ id: activeLead.id, name: activeLead.name })}
                      className="ch-btn ch-btn-secondary !min-h-9 !px-3 !text-[13px] !text-red-700">
                      <RotateCcw className="h-4 w-4" /> Resetar lead
                    </button>}
                    {!social && <button type="button" className="ch-btn ch-btn-secondary !min-h-9 !px-3 !text-[13px]" onClick={() => setMobileBagOpen(true)}>
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      {commerceEnabled ? "Pedido" : "Conta"}
                    </button>}
                  </div>
                </div>

                {(handoffNotice || activeHumanIntervention.active) && <div className="ch-chat-feedback" role="status"><AttendanceHeaderNotices countdown={handoffCountdown} handoffNotice={handoffNotice} humanIntervention={activeHumanIntervention}/></div>}
                <div
                  className="ch-chat-history relative min-h-0 flex-1 overflow-hidden"
                  data-wallpaper={whatsappConversationBackgroundUrl ? "neutral" : undefined}
                >
                  <div className={cn("h-full overflow-y-auto px-3 py-4 sm:px-6", chatLockedByPush && "pt-24")}>
                    <ChatMessages key={`${activeConversationId}:${conversationPane}`} leadId={activeLead?.id} conversationId={activeConversationId} leadName={activeLead?.name} agentName={activeConversation?.agentName ?? null} messages={activeMessages} />
                  </div>
                  {socialBlocked ? <p role="status" className="bg-red-50 p-2 text-center text-sm text-red-800">Atendimento bloqueado nesta conversa.</p> : chatLockedByPush ? (
                    <AttendancePushRequiredOverlay
                      busy={pushPrompt.busy}
                      onEnable={() => void enableAttendancePushNotifications(activePushContext)}
                      permission={pushPrompt.permission}
                    />
                  ) : null}
                </div>

                <div className="ch-composer border-t px-3 py-2.5" style={{ borderColor: "var(--ch-border)" }}>
                  {pushPrompt.visible && !chatLockedByPush ? (
                    <AttendancePushPermissionPrompt
                      busy={pushPrompt.busy}
                      message={pushPrompt.message}
                      onDismiss={dismissAttendancePushPrompt}
                      onEnable={() => void enableAttendancePushNotifications(activePushContext)}
                      permission={pushPrompt.permission}
                    />
                  ) : null}
                  {social && !socialBlocked && pendingSocial.some(item => item.conversationId === activeConversationId) &&
                    <div className="max-h-[35dvh] overflow-auto">
                      <SocialApprovalQueue key={activeConversationId} approvals={pendingSocial.filter(item=>item.conversationId===activeConversationId)}
                        onReviewed={id=>{setPendingSocial(items=>items.filter(item=>item.id!==id));setApprovalRevision(value=>value+1);}}
                        onSelectLead={setDetailsLeadId}/>
                    </div>}
                  <p className="ch-reply-recipient sr-only">Responder para <strong>{activeLead.name}</strong></p>
                  <form className="ch-reply-form flex items-end gap-2" onSubmit={handleManualReplySubmit}>
                    <label className="relative block min-w-0 flex-1">
                      <textarea
                        ref={manualReplyTextareaRef}
                        rows={1}
                        aria-label={`Resposta para ${activeLead.name}`}
                        className="max-h-[220px] min-h-11 w-full resize-none overflow-hidden rounded-[22px] border border-[var(--ch-border-strong)] bg-white px-4 py-2.5 text-[14px] leading-6 text-slate-950 outline-none transition placeholder:text-slate-500 focus:border-[var(--ch-accent)]"
                        disabled={replyBusy || chatLockedByPush}
                        onKeyDown={handleManualReplyKeyDown}
                        onChange={(event) => setManualReply(event.target.value)}
                        placeholder={`Mensagem para ${activeLead.name.split(" ")[0]}`}
                        value={manualReply}
                      />
                    </label>
                    <div className="flex lg:w-auto lg:shrink-0">
                      <button
                        className={cn(
                          "inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-[11px] font-bold transition lg:w-[122px]",
                          activeConversationId && manualReply.trim() && !replyBusy && !chatLockedByPush
                            ? "border border-[#25D366] bg-[#25D366] text-white shadow-[0_10px_20px_rgba(37,211,102,0.16)] hover:bg-[#25D366] hover:opacity-90"
                            : "bg-slate-200 text-slate-500",
                        )}
                        disabled={!activeConversationId || !manualReply.trim() || replyBusy || chatLockedByPush}
                        type="submit"
                      >
                        {replyBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span className="sr-only sm:not-sr-only">{replyBusy ? "Enviando" : "Responder"}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            ) : (
              <div className="grid h-full min-h-0 place-items-center p-6">
                <div><EmptyState title="Conversa indisponível nesta lista" detail="Volte à lista e selecione uma conversa disponível para sua conta." /><button type="button" className="mt-4 min-h-11 text-blue-700" onClick={returnToInbox}>Voltar às conversas</button></div>
              </div>
            )}
          </main>

          <aside className={cn("min-h-0 min-w-0 flex-col border-l bg-white", mobileBagOpen ? "flex" : "hidden")} style={{ borderColor: "var(--ch-border)" }}>
            <button type="button" onClick={() => setMobileBagOpen(false)} className="min-h-11 shrink-0 border-b border-slate-200 px-4 text-left font-semibold text-blue-700">← Voltar à conversa</button>
            <div className="min-h-0 flex-1 overflow-y-auto">
            {activeLead ? (
              commerceEnabled ? (
                <AttendanceSalesBagPanel
                  cartItems={activeCartItems}
                  checkoutBusy={cartCheckoutBusy}
                  checkoutRecords={activeCheckoutRecords}
                  lead={activeLead}
                  onAddManualItem={addManualCartItem}
                  onAddQuickItem={addQuickCartItem}
                  onClearCart={clearActiveCart}
                  onCreateCheckout={() => void createCartCheckoutAndSend()}
                  onDeleteQuickItem={(product) => void deleteQuickCatalogProduct(product)}
                  onRemoveItem={removeCartItem}
                  onUpdateQuantity={updateCartItemQuantity}
                  onUseSummary={useCartSummaryInReply}
                  productDeleteBusyId={catalogDeleteBusyId}
                  quickProducts={activeCatalogProducts}
                  totalCents={activeCartTotalCents}
                />
              ) : (
                <AttendanceAdminContextPanel
                  conversation={activeConversation}
                  humanIntervention={activeHumanIntervention}
                  lead={activeLead}
                />
              )
            ) : (
              <div className="grid h-full min-h-0 place-items-center p-4">
                <EmptyState title="Sem lead" detail="Selecione uma conversa para ver detalhes." />
              </div>
            )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function AttendanceHeaderNotices({
  countdown,
  handoffNotice,
  humanIntervention,
}: {
  countdown: string | null;
  handoffNotice: { tone: "success" | "error"; message: string } | null;
  humanIntervention: ClientLeadHumanIntervention;
}) {
  if (!handoffNotice && !humanIntervention.active) {
    return null;
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {handoffNotice ? (
        <span
          className={cn(
            "inline-flex max-w-[260px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold",
            handoffNotice.tone === "success"
              ? "border-emerald-500/25 bg-emerald-50 text-emerald-700"
              : "border-red-500/25 bg-red-50 text-red-700",
          )}
          title={handoffNotice.message}
        >
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", handoffNotice.tone === "success" ? "bg-emerald-500" : "bg-red-500")} />
          <span className="truncate">{handoffNotice.message}</span>
        </span>
      ) : null}
      {humanIntervention.active ? (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800"
          title="IA pausada por atendimento humano. A IA pode assumir antes se o lead ficar sem resposta."
        >
          <PauseCircle className="h-3.5 w-3.5" />
          IA pausada
          <span className="font-mono text-[11px] text-emerald-700">
            {countdown ?? "sem prazo"}
          </span>
        </span>
      ) : null}
    </div>
  );
}

function AttendancePushPermissionPrompt({
  busy,
  message,
  onDismiss,
  onEnable,
  permission,
}: {
  busy: boolean;
  message: string | null;
  onDismiss: () => void;
  onEnable: () => void;
  permission: BrowserPushPermissionState;
}) {
  const blocked = permission === "denied";

  return (
    <div className="mb-2 rounded-2xl border border-blue-200 bg-blue-50/80 px-3 py-3 text-[12px] text-slate-800 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-600 text-white">
            <Bell className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-slate-950">
              {blocked ? "Notificações bloqueadas neste navegador" : "Ative som e push para respostas dos leads"}
            </p>
            <p className="mt-1 leading-5 text-slate-600">
              {blocked
                ? "Para receber avisos, clique no cadeado ao lado do endereço do site e libere Notificações."
                : "Quando um lead responder, o ConnectyHub toca um aviso curto e mostra a notificação do navegador mesmo com o painel aberto ou em outra aba."}
            </p>
            {message ? (
              <p className="mt-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-[11px] leading-4 text-red-700">
                {message}
              </p>
            ) : null}
          </div>
        </div>
        <button
          aria-label="Fechar aviso de notificações"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-blue-100 bg-white text-slate-500 transition hover:border-blue-200 hover:text-blue-600"
          onClick={onDismiss}
          type="button"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          className={cn(
            "inline-flex h-9 items-center justify-center gap-2 rounded-xl px-3 text-[12px] font-bold transition",
            blocked
              ? "border border-red-200 bg-white text-red-700 hover:bg-red-50"
              : "bg-blue-600 text-white hover:bg-blue-700",
          )}
          disabled={busy}
          onClick={onEnable}
          type="button"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />}
          {busy ? "Aguardando" : blocked ? "Tentar liberar" : "Ativar notificações"}
        </button>
        <span className="text-[11px] text-slate-500">
          O navegador sempre vai pedir uma confirmação sua antes de ativar.
        </span>
      </div>
    </div>
  );
}

function AttendancePushRequiredOverlay({
  busy,
  onEnable,
  permission,
}: {
  busy: boolean;
  onEnable: () => void;
  permission: BrowserPushPermissionState;
}) {
  const blocked = permission === "denied";
  const unknown = permission === "unknown";

  return (
    // Faixa no topo da conversa: dá para ler tudo; responder continua pedindo os alertas ligados.
    <div className="absolute inset-x-3 top-3 z-10 sm:inset-x-6" role="status">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left shadow-sm">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
          <Bell className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-slate-900">
            {blocked ? "Notificações bloqueadas neste navegador" : "Ative os alertas para responder"}
          </span>
          <span className="mt-0.5 block text-[13px] leading-5 text-slate-600">
            {blocked
              ? "Você pode ler a conversa. Para responder, libere Notificações no cadeado ao lado do endereço do site."
              : unknown
                ? "Verificando se este navegador permite alertas. Você já pode ler a conversa."
                : "Você pode ler a conversa. Para responder, ative som e notificação e não perca nenhuma mensagem."}
          </span>
        </span>
        <button
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-[13px] font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-70"
          disabled={busy}
          onClick={onEnable}
          type="button"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
          {busy ? "Aguardando" : blocked ? "Verificar novamente" : "Ativar alertas"}
        </button>
      </div>
    </div>
  );
}

function AttendanceAdminContextPanel({
  conversation,
  humanIntervention,
  lead,
}: {
  conversation: ClientLeadConversationFile | null;
  humanIntervention: ClientLeadHumanIntervention;
  lead: ClientLeadRecord;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="border-b px-4 py-4" style={{ borderColor: "var(--ch-border)" }}>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Atendimento admin</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[18px] font-bold text-slate-950">Contexto da conversa</h3>
            <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-slate-500">
              Empresa, agente e status operacional da conversa selecionada.
            </p>
          </div>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-[0_14px_30px_rgba(24,119,242,0.18)]">
            <ShieldCheck className="h-4 w-4" />
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Lead</p>
          <h4 className="mt-2 truncate text-[15px] font-bold text-slate-950">{lead.name}</h4>
          <div className="mt-3 space-y-2">
            <AdminContextLine icon={Building2} label="Empresa" value={lead.companyName} />
            <AdminContextLine icon={Phone} label="Telefone" value={lead.phone ?? "-"} />
            <AdminContextLine icon={Bot} label="Agente" value={conversation?.agentName ?? lead.agentName ?? "Sem agente vinculado"} />
            <AdminContextLine icon={MessageCircle} label="Canal" value={conversation?.whatsappInstanceName ?? conversation?.whatsappInstancePhone ?? lead.channel} />
          </div>
        </section>

        <section className="rounded-2xl border border-blue-100 bg-blue-50 p-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-blue-500">Intervencao humana</p>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-bold text-slate-950">
                {humanIntervention.active ? "IA pausada" : "IA ativa"}
              </p>
              <p className="mt-1 text-[11px] leading-5 text-slate-600">
                {humanIntervention.active
                  ? "Atendimento manual em andamento."
                  : "Atendimento automático em andamento."}
              </p>
            </div>
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full",
                humanIntervention.active ? "bg-blue-600" : "bg-emerald-500",
              )}
            />
          </div>
          <div className="mt-3 space-y-2">
            <AdminContextLine icon={Clock} label="Pausada ate" value={formatDateTime(humanIntervention.pausedUntil)} />
            <AdminContextLine icon={Clock} label="Atualizacao" value={formatDateTime(humanIntervention.updatedAt)} />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Histórico</p>
          <div className="mt-3 space-y-2">
            <AdminContextLine icon={MessageCircle} label="Mensagens" value={String(conversation?.messageCount ?? lead.conversation.messageCount ?? 0)} />
            <AdminContextLine icon={Clock} label="Última mensagem" value={formatDateTime(conversation?.lastMessageAt ?? lead.lastMessageAt)} />
            <AdminContextLine icon={Archive} label="Status" value={conversation?.status ?? lead.status} />
          </div>
        </section>
      </div>
    </div>
  );
}

function AdminContextLine({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
      <Icon className="h-3.5 w-3.5 shrink-0 text-blue-600" />
      <span className="min-w-0">
        <span className="block font-mono text-[11px] uppercase tracking-wide text-slate-400">{label}</span>
        <span className="block truncate text-[12px] font-semibold text-slate-950">{value}</span>
      </span>
    </div>
  );
}

function AttendanceSalesBagPanel({
  cartItems,
  checkoutBusy,
  checkoutRecords,
  lead,
  onAddManualItem,
  onAddQuickItem,
  onClearCart,
  onCreateCheckout,
  onDeleteQuickItem,
  onRemoveItem,
  onUpdateQuantity,
  onUseSummary,
  productDeleteBusyId,
  quickProducts,
  totalCents,
}: {
  cartItems: AttendanceCartItem[];
  checkoutBusy: boolean;
  checkoutRecords: LeadCheckoutRecord[];
  lead: Pick<ClientLeadRecord, "name">;
  onAddManualItem: (input: { name: string; priceCents: number; quantity: number }) => void;
  onAddQuickItem: (product: AttendanceQuickProduct) => void;
  onClearCart: () => void;
  onCreateCheckout: () => void;
  /** Without it, products cannot be removed from the catalog here. */
  onDeleteQuickItem?: (product: AttendanceQuickProduct) => void | Promise<void>;
  onRemoveItem: (itemId: string) => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onUseSummary: () => void;
  productDeleteBusyId: string | null;
  quickProducts: AttendanceQuickProduct[];
  totalCents: number;
}) {
  const [manualName, setManualName] = useState("");
  const [manualPrice, setManualPrice] = useState("");
  const [manualQuantity, setManualQuantity] = useState("1");
  const [productSearch, setProductSearch] = useState("");
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const manualPriceCents = parseCurrencyInputToCents(manualPrice);
  const manualQuantityNumber = Math.max(1, Math.min(99, Number.parseInt(manualQuantity, 10) || 1));
  const canAddManualItem = Boolean(manualName.trim()) && manualPriceCents > 0;
  const normalizedProductSearch = productSearch.trim().toLowerCase();
  const visibleQuickProducts = useMemo(() => {
    if (!normalizedProductSearch) {
      return quickProducts;
    }

    return quickProducts.filter((product) => (
      product.name.toLowerCase().includes(normalizedProductSearch)
      || product.description.toLowerCase().includes(normalizedProductSearch)
      || product.category.toLowerCase().includes(normalizedProductSearch)
    ));
  }, [normalizedProductSearch, quickProducts]);

  function handleAddManualItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canAddManualItem) {
      return;
    }

    onAddManualItem({
      name: manualName.trim(),
      priceCents: manualPriceCents,
      quantity: manualQuantityNumber,
    });
    setManualName("");
    setManualPrice("");
    setManualQuantity("1");
  }

  function handleDeleteQuickProduct(product: AttendanceQuickProduct) {
    if (productDeleteBusyId) {
      return;
    }

    if (confirmDeleteProductId !== product.id) {
      setConfirmDeleteProductId(product.id);
      return;
    }

    setConfirmDeleteProductId(null);
    void onDeleteQuickItem?.(product);
  }

  function toggleProductDescription(productId: string) {
    setExpandedProductId((currentProductId) => (currentProductId === productId ? null : productId));
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="border-b px-4 py-3" style={{ borderColor: "var(--ch-border)" }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Venda manual</p>
            <h3 className="mt-1 truncate text-[18px] font-bold text-slate-950">Sacola do lead</h3>
          </div>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-[0_14px_30px_rgba(24,119,242,0.18)]">
            <ShoppingBag className="h-4 w-4" />
          </span>
        </div>

        <p className="mt-1 line-clamp-1 text-[12px] leading-5 text-slate-500">
          Monte o pedido de {lead.name} sem gastar credito de IA.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="font-mono text-[11px] uppercase tracking-wide text-slate-500">Total</span>
            <span className="truncate text-[12px] font-black text-slate-950">{formatCurrencyCents(totalCents)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="font-mono text-[11px] uppercase tracking-wide text-slate-500">Itens</span>
            <span className="text-[12px] font-black text-slate-950">{cartItems.reduce((total, item) => total + item.quantity, 0)}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1">
            <span className="font-mono text-[11px] uppercase tracking-wide text-blue-500">Fechamento</span>
            <span className="truncate text-[12px] font-black text-slate-950">{formatCurrencyCents(totalCents)}</span>
          </span>
        </div>

        {checkoutRecords.length ? (
          <LeadCheckoutMiniList records={checkoutRecords} />
        ) : null}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <section>
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[14px] font-bold text-slate-950">Produtos cadastrados</h4>
            <Link
              aria-label="Abrir catálogo de vendas"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
              href="/dashboard/links"
              title="Catálogo de vendas"
            >
              <Package className="h-3.5 w-3.5" />
            </Link>
          </div>

          <label className="relative mt-2 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-blue-600" />
            <input
              aria-label="Pesquisar produto na sacola"
              className="h-11 w-full rounded-2xl border border-blue-200 bg-blue-50/50 pl-9 pr-3 text-[12px] font-semibold text-slate-950 outline-none transition placeholder:font-medium placeholder:text-slate-500 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
              onChange={(event) => setProductSearch(event.target.value)}
              placeholder="Buscar produto..."
              type="search"
              value={productSearch}
            />
          </label>

          <div className="mt-2 space-y-1.5">
            {quickProducts.length && visibleQuickProducts.length ? visibleQuickProducts.map((product) => {
              const hasPrice = product.priceCents > 0;
              const confirmingDelete = confirmDeleteProductId === product.id;
              const deletingProduct = productDeleteBusyId === product.id;
              const productDescription = product.description.trim();
              const productExpanded = expandedProductId === product.id;

              return (
                <div
                  key={product.id}
                  className={cn(
                    "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 rounded-2xl border p-2.5 text-left transition",
                    hasPrice
                      ? "border-slate-200 bg-white hover:border-blue-200 hover:bg-blue-50"
                      : "border-amber-200 bg-amber-50/60 opacity-80",
                  )}
                >
                  <div className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-slate-950">{product.name}</span>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        {product.category}
                      </span>
                      {productDescription ? (
                        <button
                          aria-expanded={productExpanded}
                          aria-label={`${productExpanded ? "Ocultar" : "Ver"} detalhes de ${product.name}`}
                          className="inline-flex h-6 items-center gap-1 rounded-full border border-slate-200 bg-white px-2 text-[11px] font-bold text-blue-600 transition hover:border-blue-200 hover:bg-blue-50"
                          onClick={() => toggleProductDescription(product.id)}
                          type="button"
                        >
                          {productExpanded ? "Ver menos" : "Ver mais"}
                          {productExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center justify-end gap-1.5">
                    <span className={cn("max-w-[76px] truncate font-mono text-[12px] font-bold", hasPrice ? "text-blue-600" : "text-amber-700")}>
                      {hasPrice ? formatCurrencyCents(product.priceCents) : "Sem valor"}
                    </span>
                    <button
                      aria-label={`Adicionar ${product.name} a sacola`}
                      className={cn(
                        "inline-grid h-8 w-8 place-items-center rounded-xl text-white transition",
                        hasPrice ? "bg-blue-600 hover:bg-blue-700" : "cursor-not-allowed bg-amber-400",
                      )}
                      disabled={!hasPrice}
                      onClick={() => onAddQuickItem(product)}
                      type="button"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    {onDeleteQuickItem ? <button
                      aria-label={confirmingDelete ? `Confirmar exclusao de ${product.name}` : `Excluir ${product.name}`}
                      className={cn(
                        "inline-grid h-8 w-8 place-items-center rounded-xl border text-slate-500 transition",
                        confirmingDelete
                          ? "border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                          : "border-slate-200 bg-white hover:border-red-200 hover:bg-red-50 hover:text-red-600",
                      )}
                      disabled={deletingProduct}
                      onClick={() => handleDeleteQuickProduct(product)}
                      title={confirmingDelete ? "Clique novamente para excluir" : "Excluir produto"}
                      type="button"
                    >
                      {deletingProduct ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button> : null}
                  </div>
                  {productExpanded && productDescription ? (
                    <p className="col-span-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] leading-4 text-slate-600">
                      {productDescription}
                    </p>
                  ) : null}
                  {confirmingDelete ? (
                    <p className="col-span-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-600">
                      Clique na lixeira novamente para excluir este produto do catálogo.
                    </p>
                  ) : null}
                  {!hasPrice ? (
                    <p className="col-span-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-4 text-amber-700">
                      Produto sem preço cadastrado. Edite no Catálogo de Vendas para liberar a adicao na sacola do lead.
                    </p>
                  ) : null}
                </div>
              );
            }) : quickProducts.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                <Search className="mx-auto h-5 w-5 text-slate-400" />
                <p className="mt-2 text-[13px] font-bold text-slate-950">Nenhum produto encontrado</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  Tente buscar pelo nome, categoria ou descrição do produto cadastrado.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                <Package className="mx-auto h-5 w-5 text-slate-400" />
                <p className="mt-2 text-[13px] font-bold text-slate-950">Nenhum produto cadastrado</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  Cadastre produtos no Catálogo de Vendas para eles aparecerem aqui automaticamente.
                </p>
                <Link
                  className="mt-3 inline-flex h-9 items-center justify-center rounded-xl bg-blue-600 px-3 text-[11px] font-bold text-white transition hover:bg-blue-700"
                  href="/dashboard/links"
                >
                  Cadastrar produtos
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Item personalizado</p>
          <form className="mt-3 space-y-2" onSubmit={handleAddManualItem}>
            <input
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12px] text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-400"
              onChange={(event) => setManualName(event.target.value)}
              placeholder="Ex: meia calabresa + meia catupiry"
              value={manualName}
            />
            <div className="grid grid-cols-[minmax(0,1fr)_72px] gap-2">
              <input
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12px] text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-400"
                inputMode="decimal"
                onChange={(event) => setManualPrice(event.target.value)}
                placeholder="Valor"
                value={manualPrice}
              />
              <input
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-center text-[12px] text-slate-950 outline-none transition focus:border-blue-400"
                inputMode="numeric"
                min={1}
                onChange={(event) => setManualQuantity(event.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="Qtd"
                type="text"
                value={manualQuantity}
              />
            </div>
            <button
              className={cn(
                "inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl text-[12px] font-bold transition",
                canAddManualItem ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-slate-200 text-slate-500",
              )}
              disabled={!canAddManualItem}
              type="submit"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar a sacola
            </button>
          </form>
        </section>

        <section>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">Pedido atual</p>
              <h4 className="mt-1 text-[14px] font-bold text-slate-950">Carrinho manual</h4>
            </div>
            {cartItems.length ? (
              <button
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-[11px] font-semibold text-slate-500 transition hover:border-red-200 hover:text-red-600"
                onClick={onClearCart}
                type="button"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar
              </button>
            ) : null}
          </div>

          <div className="mt-3 space-y-2">
            {cartItems.length ? cartItems.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-slate-950">{item.name}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{item.note ?? (item.source === "manual" ? "Item manual" : "Catalogo")}</p>
                  </div>
                  <button
                    aria-label={`Remover ${item.name}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    onClick={() => onRemoveItem(item.id)}
                    type="button"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                    <button
                      aria-label={`Diminuir quantidade de ${item.name}`}
                      className="grid h-8 w-8 place-items-center text-slate-600 transition hover:text-blue-600"
                      onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                      type="button"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center font-mono text-[12px] font-bold text-slate-950">{item.quantity}</span>
                    <button
                      aria-label={`Aumentar quantidade de ${item.name}`}
                      className="grid h-8 w-8 place-items-center text-slate-600 transition hover:text-blue-600"
                      onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                      type="button"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[11px] text-slate-500">{formatCurrencyCents(item.unitPriceCents)} un.</p>
                    <p className="font-mono text-[13px] font-black text-slate-950">{formatCurrencyCents(item.unitPriceCents * item.quantity)}</p>
                  </div>
                </div>
              </div>
            )) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                <ShoppingBag className="mx-auto h-5 w-5 text-slate-400" />
                <p className="mt-2 text-[13px] font-bold text-slate-950">Sacola vazia</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  Adicione produtos para montar uma proposta e enviar pelo chat.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="border-t bg-white p-3" style={{ borderColor: "var(--ch-border)" }}>
        <div className="grid grid-cols-2 gap-2">
          <button
            className={cn(
              "inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-2xl px-2 text-[11px] font-bold transition",
              cartItems.length && !checkoutBusy ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-slate-200 text-slate-500",
            )}
            disabled={!cartItems.length || checkoutBusy}
            onClick={onCreateCheckout}
            type="button"
          >
            {checkoutBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />}
            <span className="truncate">{checkoutBusy ? "Gerando" : "Enviar checkout"}</span>
          </button>

          <button
            className={cn(
              "inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-2xl border px-2 text-[11px] font-bold transition",
              cartItems.length && !checkoutBusy
                ? "border-slate-200 bg-white text-slate-800 hover:bg-slate-100"
                : "border-slate-200 bg-slate-100 text-slate-400",
            )}
            disabled={!cartItems.length || checkoutBusy}
            onClick={onUseSummary}
            type="button"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="truncate">Usar resumo</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The same "Sacola do lead" for someone who wrote in a group. Everything goes to the person's private
 * conversation with the same number; the group never sees the order or the payment link.
 */
export function ParticipantBag({ companyId, orders, paymentSessions, person, products }: {
  companyId: string; orders: ClientSalesCatalogOrder[]; paymentSessions: ClientSalesCatalogPaymentSession[]; products: ClientSalesCatalogItem[];
  person: { leadId: string; name: string; phone: string; conversationId: string };
}) {
  const [cart, setCart] = useState<AttendanceCartItem[]>([]), [draft, setDraft] = useState(""), [busy, setBusy] = useState<"checkout" | "reply" | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const quickProducts = useMemo(() => buildAttendanceCatalogProducts(products, companyId), [products, companyId]);
  const records = useMemo(() => buildLeadCheckoutRecordMap([{ id: person.leadId, phone: person.phone, leadFile: { conversations: [{ id: person.conversationId }] } }], orders, paymentSessions).get(person.leadId) ?? [], [orders, paymentSessions, person]);
  const total = cart.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

  async function post<T>(url: string, body: Record<string, unknown>) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({})) as T & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Não foi possível concluir.");
    return data;
  }
  async function run(kind: "checkout" | "reply", work: () => Promise<string>) {
    setBusy(kind); setNotice(null);
    try { setNotice({ tone: "success", message: await work() }); }
    catch (error) { setNotice({ tone: "error", message: error instanceof Error ? error.message : "Não foi possível concluir." }); }
    finally { setBusy(null); }
  }
  const reply = (text: string) => post("/api/dashboard/conversations/reply", { conversationId: person.conversationId, text });
  return (
    <div className="flex h-full min-h-0 flex-col">
      {notice ? <p role={notice.tone === "error" ? "alert" : "status"} className={cn("shrink-0 px-4 py-2 text-xs", notice.tone === "error" ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900")}>{notice.message}</p> : null}
      <div className="min-h-0 flex-1">
        <AttendanceSalesBagPanel
          cartItems={cart}
          checkoutBusy={busy === "checkout"}
          checkoutRecords={records}
          lead={person}
          onAddManualItem={(input) => setCart((items) => [...items, { id: `manual-${Date.now()}-${items.length}`, name: input.name, quantity: input.quantity, source: "manual", unitPriceCents: input.priceCents }])}
          onAddQuickItem={(product) => setCart((items) => items.some((item) => item.id === product.id)
            ? items.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
            : [...items, { id: product.id, name: product.name, note: product.category, quantity: 1, source: "catalog", unitPriceCents: product.priceCents }])}
          onClearCart={() => setCart([])}
          onCreateCheckout={() => void run("checkout", async () => {
            const made = await post<{ checkoutUrl?: string; trackingUrl?: string }>("/api/dashboard/sales-catalog", {
              action: "create_cart_checkout", companyId, conversationId: person.conversationId, customerName: person.name, customerPhone: person.phone, leadId: person.leadId, totalCents: total,
              items: cart.map((item) => ({ catalogItemId: item.source === "catalog" ? item.id : null, name: item.name, note: item.note, quantity: item.quantity, source: item.source, totalCents: item.unitPriceCents * item.quantity, unitPriceCents: item.unitPriceCents })),
            });
            const url = made.trackingUrl ?? made.checkoutUrl;
            if (!url) throw new Error("Não foi possível gerar o pagamento deste pedido.");
            await reply(buildLeadCheckoutMessage(person, cart, url));
            setCart([]);
            return `Pagamento enviado no privado de ${person.name}.`;
          })}
          onRemoveItem={(id) => setCart((items) => items.filter((item) => item.id !== id))}
          onUpdateQuantity={(id, quantity) => setCart((items) => quantity <= 0 ? items.filter((item) => item.id !== id) : items.map((item) => item.id === id ? { ...item, quantity } : item))}
          onUseSummary={() => setDraft(buildLeadCartSummary(person, cart))}
          productDeleteBusyId={null}
          quickProducts={quickProducts}
          totalCents={total}
        />
      </div>
      {draft ? <div className="shrink-0 border-t border-slate-200 p-3">
        <label className="text-xs font-medium text-slate-600">Mensagem no privado de {person.name}
          <textarea className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900" rows={5} maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} />
        </label>
        <div className="mt-2 flex justify-end gap-2"><button type="button" className="ch-mini" onClick={() => setDraft("")}>Cancelar</button><button type="button" className="ch-mini ch-mini-primary" disabled={!draft.trim() || Boolean(busy)} onClick={() => void run("reply", async () => { await reply(draft); setDraft(""); return `Mensagem enviada no privado de ${person.name}.`; })}>{busy === "reply" ? "Enviando…" : "Enviar no privado"}</button></div>
      </div> : null}
    </div>
  );
}

function buildAttendanceThreads(leads: ClientLeadRecord[]): AttendanceThread[] {
  const threads: AttendanceThread[] = [];

  for (const lead of leads) {
    if (!lead.leadFile.conversations.length) {
      const latestMessage = lead.conversation.messages.at(-1) ?? null;
      const fallbackConversationId = lead.conversation.id;

      threads.push({
        key: fallbackConversationId ? `conversation:${fallbackConversationId}` : `lead:${lead.id}`,
        lead,
        conversation: null,
        conversationId: fallbackConversationId,
        queueKey: queueKeyForConversation(lead.conversation),
        latestMessage,
        lastMessageAt: latestMessage?.occurredAt ?? lead.lastMessageAt ?? lead.updatedAt,
      });
      continue;
    }

    for (const conversation of lead.leadFile.conversations) {
      const latestMessage = conversation.messages.at(-1) ?? null;

      threads.push({
        key: `conversation:${conversation.id}`,
        lead,
        conversation,
        conversationId: conversation.id,
        queueKey: queueKeyForConversation(conversation),
        latestMessage,
        lastMessageAt: latestMessage?.occurredAt ?? conversation.lastMessageAt ?? conversation.updatedAt ?? lead.lastMessageAt ?? lead.updatedAt,
      });
    }
  }

  return threads.sort((a, b) => toTimestamp(b.lastMessageAt) - toTimestamp(a.lastMessageAt));
}

function buildAttendanceQueueFilters(
  queues: ClientLeadAttendanceQueue[],
  threads: AttendanceThread[],
): AttendanceQueueFilter[] {
  const filters = new Map<string, AttendanceQueueFilter>();

  filters.set("all", {
    key: "all",
    label: "Todos",
    detail: "Todas as filas de atendimento",
    count: threads.length,
    status: null,
    phone: null,
    avatarUrl: null,
  });

  // One entry per agent, even when the agent has more than one number: the connected one wins.
  for (const queue of [...queues].sort((a, b) => Number(a.status === "connected") - Number(b.status === "connected"))) {
    const key = normalizeAttendanceQueueKey(queue);

    filters.set(key, {
      key,
      label: queue.label,
      detail: queue.detail,
      count: threads.filter((thread) => matchesAttendanceQueue(thread, key)).length,
      status: queue.status,
      phone: queue.phone,
      avatarUrl: queue.avatarUrl,
    });
  }

  for (const thread of threads) {
    if (filters.has(thread.queueKey)) {
      continue;
    }

    filters.set(thread.queueKey, {
      key: thread.queueKey,
      label: formatThreadQueueLabel(thread),
      detail: thread.conversation?.whatsappInstancePhone ?? thread.lead.companyName,
      count: threads.filter((candidate) => matchesAttendanceQueue(candidate, thread.queueKey)).length,
      status: thread.conversation?.whatsappInstanceStatus ?? thread.lead.conversation.whatsappInstanceStatus,
      phone: thread.conversation?.whatsappInstancePhone ?? null,
      avatarUrl: thread.conversation?.agentAvatarUrl ?? thread.lead.conversation.agentAvatarUrl,
    });
  }

  const [, ...specificFilters] = Array.from(filters.values());

  return [
    filters.get("all")!,
    ...specificFilters.sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
  ];
}

function normalizeAttendanceQueueKey(queue: ClientLeadAttendanceQueue) {
  if (queue.agentId) return `agent:${queue.agentId}`;
  if (queue.whatsappInstanceId) return `instance:${queue.whatsappInstanceId}`;
  return queue.key;
}

function matchesAttendanceQueue(thread: AttendanceThread, key: string) {
  if (key === "all") return true;
  return thread.queueKey === key;
}

function getAttendanceAgentIdentity(
  thread: AttendanceThread | null,
  queue: AttendanceQueueFilter | null,
  queueKey: string,
): AttendanceAgentIdentity {
  const threadIdentity = thread ? getThreadAgentIdentity(thread) : null;

  if (queueKey !== "all" && queue) {
    return {
      avatarUrl: queue.avatarUrl ?? threadIdentity?.avatarUrl ?? null,
      detail: queue.detail ?? threadIdentity?.detail ?? null,
      name: queue.label || threadIdentity?.name || "Agente WhatsApp",
    };
  }

  return threadIdentity ?? {
    avatarUrl: null,
    detail: "Configure seus agentes",
    name: "Agente WhatsApp",
  };
}

function getThreadAgentIdentity(thread: AttendanceThread): AttendanceAgentIdentity {
  const conversation = thread.conversation;
  const lead = thread.lead;

  return {
    avatarUrl: conversation?.agentAvatarUrl ?? lead.conversation.agentAvatarUrl ?? lead.agentAvatarUrl ?? null,
    detail: conversation?.whatsappInstancePhone ?? lead.conversation.whatsappInstancePhone ?? lead.phone ?? lead.companyName,
    name: conversation?.agentName ?? lead.conversation.agentName ?? lead.agentName ?? formatThreadQueueLabel(thread) ?? "Agente WhatsApp",
  };
}

function buildAttendanceThreadTabs(
  threads: AttendanceThread[],
  overrides: Record<string, ClientLeadHumanIntervention>,
): Array<{ value: AttendanceInboxTab; label: string; count: number }> {
  return [
    { value: "all", label: "Tudo", count: threads.length },
    { value: "unread", label: "Não lidas", count: threads.filter(hasUnreadThreadSignal).length },
    { value: "active", label: "Em atendimento", count: threads.filter((thread) => thread.lead.status === "active").length },
    { value: "paused", label: "IA pausada", count: threads.filter((thread) => getThreadHumanIntervention(thread, overrides).active).length },
    { value: "qualified", label: "Qualificados", count: threads.filter((thread) => thread.lead.status === "qualified" || thread.lead.score >= 70).length },
    { value: "won", label: "Ganhos", count: threads.filter((thread) => thread.lead.status === "won").length },
    { value: "archived", label: "Arquivados", count: threads.filter((thread) => thread.lead.status === "archived").length },
  ];
}

function matchesAttendanceThreadTab(
  thread: AttendanceThread,
  tab: AttendanceInboxTab,
  overrides: Record<string, ClientLeadHumanIntervention>,
) {
  if (tab === "all") return true;
  if (tab === "unread") return hasUnreadThreadSignal(thread);
  if (tab === "active") return thread.lead.status === "active";
  if (tab === "paused") return getThreadHumanIntervention(thread, overrides).active;
  if (tab === "qualified") return thread.lead.status === "qualified" || thread.lead.score >= 70;
  if (tab === "won") return thread.lead.status === "won";
  if (tab === "archived") return thread.lead.status === "archived";
  return true;
}

function queueKeyForConversation(conversation: {
  agentId: string | null;
  whatsappInstanceId: string | null;
}) {
  if (conversation.agentId) return `agent:${conversation.agentId}`;
  if (conversation.whatsappInstanceId) return `instance:${conversation.whatsappInstanceId}`;
  return "unassigned";
}

function formatThreadQueueLabel(thread: AttendanceThread) {
  return thread.conversation?.agentName
    ?? thread.conversation?.whatsappInstanceName
    ?? thread.conversation?.whatsappInstancePhone
    ?? thread.lead.conversation.agentName
    ?? thread.lead.conversation.whatsappInstanceName
    ?? thread.lead.conversation.whatsappInstancePhone
    ?? "Sem agente";
}

function hasUnreadThreadSignal(thread: AttendanceThread) {
  const latest = thread.latestMessage;
  return latest?.author === "lead" || latest?.direction === "inbound";
}

function getThreadHumanIntervention(
  thread: AttendanceThread,
  overrides: Record<string, ClientLeadHumanIntervention>,
) {
  const serverHumanIntervention = thread.conversation?.humanIntervention ?? thread.lead.conversation.humanIntervention;
  const override = thread.conversationId ? overrides[thread.conversationId] : null;

  if (!override) {
    return serverHumanIntervention;
  }

  const serverUpdatedAt = toTimestamp(serverHumanIntervention.updatedAt);
  const overrideUpdatedAt = toTimestamp(override.updatedAt);

  return serverUpdatedAt > overrideUpdatedAt ? serverHumanIntervention : override;
}

function emptyClientHumanIntervention(): ClientLeadHumanIntervention {
  return {
    active: false,
    pausedUntil: null,
    reason: null,
    source: null,
    updatedAt: null,
  };
}

function formatMessageAuthorShort(message: ClientLeadMessage) {
  if (message.author === "lead") return "Lead";
  if (message.author === "ai") return "IA";
  if (message.author === "human") return "Você";
  return "Sistema";
}

function formatThreadMessagePreview(message: ClientLeadMessage) {
  const author = formatMessageAuthorShort(message);

  if (message.mediaKind === "audio") {
    const text = isGenericMediaPlaceholder(message.text) ? "" : `: ${message.text}`;
    return `${author}: Áudio${text}`;
  }

  return `${author}: ${describeMessageContent(message)}`;
}

/** Short line for lists and notifications: a photo reads "📷 Foto", never an internal note. */
function describeMessageContent(message: ClientLeadMessage) {
  if (message.deleted) return "Mensagem apagada";
  if (message.reaction) return message.reaction.emoji ? `Reagiu com ${message.reaction.emoji}` : "Removeu a reação";
  if (message.contact) return `👤 ${message.contact.name}`;
  if (message.location) return "📍 Localização";
  const label = message.mediaKind === "image" ? "📷 Foto"
    : message.mediaKind === "video" ? "🎥 Vídeo"
      : message.mediaKind === "sticker" ? "Figurinha"
        : message.mediaKind === "document" ? `📄 ${message.mediaFileName ?? "Documento"}`
          : null;
  if (!label) return message.text;
  return message.text ? `${label}: ${message.text}` : label;
}

function formatHumanInterventionCountdown(humanIntervention: ClientLeadHumanIntervention, nowMs: number) {
  if (!humanIntervention.active || !humanIntervention.pausedUntil) {
    return null;
  }

  const pausedUntilMs = toTimestamp(humanIntervention.pausedUntil);
  const remainingMs = pausedUntilMs - nowMs;

  if (remainingMs <= 0) {
    return "0s";
  }

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  }

  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function toTimestamp(value: string | null | undefined) {
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function readAttendancePushPermissionState(): BrowserPushPermissionState {
  if (
    typeof window === "undefined"
    || typeof Notification === "undefined"
    || !("serviceWorker" in navigator)
    || !("PushManager" in window)
  ) {
    return "unsupported";
  }

  return Notification.permission;
}

function shouldRequireAttendancePush(permission: BrowserPushPermissionState) {
  return permission !== "granted" && permission !== "unsupported";
}

function readAttendanceSoundPermissionState(): AttendanceSoundPermissionState {
  if (!canUseAttendanceAudioContext()) {
    return "unsupported";
  }

  return attendanceSoundPrimed ? "ready" : "unknown";
}

function buildAttendancePushContext(
  lead: ClientLeadRecord | null,
  conversation: ClientLeadConversationFile | null,
): AttendancePushSubscriptionContext {
  return {
    conversationId: conversation?.id ?? lead?.conversation.id ?? null,
    leadId: lead?.id ?? null,
    leadPhone: lead?.phone ?? null,
    organizationId: lead?.companyId ?? null,
  };
}

function formatAttendancePushContextKey(context: AttendancePushSubscriptionContext) {
  return [
    context.organizationId ?? "no-org",
    context.leadId ?? "no-lead",
    context.conversationId ?? "no-conversation",
    context.leadPhone ?? "no-phone",
  ].join(":");
}

async function requestAttendancePushSubscription(
  context: AttendancePushSubscriptionContext,
  options: { requestPermission?: boolean } = {},
): Promise<AttendancePushSubscriptionResult> {
  if (
    typeof window === "undefined"
    || typeof Notification === "undefined"
    || !("serviceWorker" in navigator)
    || !("PushManager" in window)
  ) {
    return "unsupported";
  }

  const vapidPublicKey = await resolveAttendanceVapidPublicKey();

  if (!vapidPublicKey) {
    return "unsupported";
  }

  try {
    const permission = options.requestPermission === false
      ? Notification.permission
      : await Notification.requestPermission();

    if (permission !== "granted") {
      return permission === "denied" ? "denied" : "dismissed";
    }

    const registration = await navigator.serviceWorker.register("/connecty-push-sw.js", { scope: "/" });
    await registration.update().catch(() => undefined);
    const readyRegistration = await navigator.serviceWorker.ready;
    const existingSubscription = await readyRegistration.pushManager.getSubscription();
    const subscription = existingSubscription ?? await readyRegistration.pushManager.subscribe({
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
      userVisibleOnly: true,
    });
    const snapshot = getTrackingSnapshot();
    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organization_id: context.organizationId,
        visitor_cookie_id: snapshot.visitorId,
        session_cookie_id: snapshot.sessionId,
        permission,
        subscription: subscription.toJSON(),
        metadata: {
          page_path: window.location.pathname,
          page_url: window.location.href,
          page_title: document.title,
          source: "attendance_center_prompt",
          attendance_push_context: {
            organization_id: context.organizationId,
            lead_id: context.leadId,
            lead_phone: context.leadPhone,
            conversation_id: context.conversationId,
          },
          first_touch: snapshot.firstTouch,
          last_touch: snapshot.lastTouch,
          attribution: snapshot.attribution,
          consent: snapshot.consent,
          tracking_cookies: snapshot.cookies,
        },
      }),
    });

    if (!response.ok) {
      return "failed";
    }

    return "granted";
  } catch {
    return "failed";
  }
}

function getAttendancePushPromptMessage(result: "granted" | "denied" | "dismissed" | "unsupported" | "failed") {
  if (result === "granted") {
    return "Pronto. Você vai receber alertas quando leads responderem.";
  }

  if (result === "denied") {
    return "O navegador bloqueou notificações. Libere pelo cadeado ao lado do endereço do site.";
  }

  if (result === "dismissed") {
    return "Você fechou o aviso do navegador. Clique em ativar quando quiser receber alertas.";
  }

  if (result === "unsupported") {
    return "Não encontramos a configuração de push ou este navegador não suporta alertas nesta sessão.";
  }

  return "Não conseguimos ativar agora. Tente novamente em alguns instantes.";
}

async function resolveAttendanceVapidPublicKey() {
  if (attendanceVapidPublicKey !== null) {
    return attendanceVapidPublicKey;
  }

  if (!attendanceVapidPublicKeyPromise) {
    attendanceVapidPublicKeyPromise = fetch("/api/push/config", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) {
          return "";
        }

        const payload = await response.json().catch(() => null) as { public_key?: unknown } | null;
        return typeof payload?.public_key === "string" ? payload.public_key.trim() : "";
      })
      .catch(() => "");
  }

  attendanceVapidPublicKey = await attendanceVapidPublicKeyPromise;
  return attendanceVapidPublicKey;
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }

  return outputArray;
}

async function primeAttendanceNotificationSound(): Promise<AttendanceSoundPermissionState> {
  const context = getAttendanceAudioContext();

  if (!context) {
    return "unsupported";
  }

  try {
    if (context.state === "suspended") {
      await context.resume();
    }

    if (context.state !== "running") {
      return "blocked";
    }

    if (!attendanceSoundPrimed) {
      playSilentAttendanceTone(context);
      attendanceSoundPrimed = true;
    }

    return "ready";
  } catch {
    return "blocked";
  }
}

async function playAttendanceLeadNotificationSound(): Promise<AttendanceSoundPermissionState> {
  const context = getAttendanceAudioContext();

  if (!context) {
    return "unsupported";
  }

  try {
    if (context.state === "suspended") {
      await context.resume();
    }

    if (context.state !== "running") {
      return "blocked";
    }

    const now = context.currentTime;
    playAttendanceTone(context, now, 660, 0.09, 0.12);
    playAttendanceTone(context, now + 0.11, 880, 0.11, 0.10);
    attendanceSoundPrimed = true;

    return "ready";
  } catch {
    return "blocked";
  }
}

function getAttendanceAudioContext() {
  if (!canUseAttendanceAudioContext()) {
    return null;
  }

  if (attendanceAudioContext?.state === "closed") {
    attendanceAudioContext = null;
    attendanceSoundPrimed = false;
  }

  if (!attendanceAudioContext) {
    const audioWindow = window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
    const AudioContextConstructor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;

    if (!AudioContextConstructor) {
      return null;
    }

    attendanceAudioContext = new AudioContextConstructor();
  }

  return attendanceAudioContext;
}

function canUseAttendanceAudioContext() {
  if (typeof window === "undefined") {
    return false;
  }

  const audioWindow = window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  return Boolean(audioWindow.AudioContext || audioWindow.webkitAudioContext);
}

function playSilentAttendanceTone(context: AudioContext) {
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  gain.gain.setValueAtTime(0.0001, now);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.01);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

function playAttendanceTone(
  context: AudioContext,
  startAt: number,
  frequency: number,
  durationSeconds: number,
  volume: number,
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const endAt = startAt + durationSeconds;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt + 0.02);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

function showLeadBrowserNotification(lead: ClientLeadRecord, message: ClientLeadMessage, href: string) {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return;
  }

  if (Notification.permission !== "granted") {
    return;
  }

  const notification = new Notification(`Nova resposta de ${lead.name}`, {
    body: formatLeadNotificationBody(message),
    icon: lead.avatarUrl ?? "/brand/connectyhub-app-icon-192.png",
    tag: `connectyhub-lead-${lead.id}`,
  });

  notification.onclick = () => {
    window.focus();
    window.location.href = href;
    notification.close();
  };
}

function formatLeadNotificationBody(message: ClientLeadMessage) {
  if (message.mediaKind === "audio") {
    const text = isGenericMediaPlaceholder(message.text) ? "" : previewNotificationText(message.text, 96);
    return text ? `Áudio recebido: ${text}` : "Áudio recebido do lead.";
  }

  const content = describeMessageContent(message);
  return content ? previewNotificationText(content, 120) : "O lead enviou uma nova mensagem.";
}

function previewNotificationText(value: string, maxLength: number) {
  const clean = redactInternalProviderNames(value).replace(/\s+/g, " ").trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 3)}...` : clean;
}

export function SocialApprovalQueue({
  approvals,
  onReviewed,
  onSelectLead,
}: {
  approvals: ClientSocialApproval[];
  onReviewed: (runId: string, action: "approve" | "reject") => void;
  onSelectLead: (leadId: string) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(approvals.map((item) => [item.id, item.suggestedReply])),
  );
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  if (!approvals.length) {
    return null;
  }

  async function reviewApproval(item: ClientSocialApproval, action: "approve" | "reject") {
    setReviewingId(item.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/social-approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          runId: item.id,
          responseText: drafts[item.id] ?? item.suggestedReply,
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(typeof payload?.error === "string" ? payload.error : "Não foi possível revisar esta resposta.");
      }

      onReviewed(item.id, action);
      setNotice({
        tone: "success",
        message: typeof payload?.message === "string" ? payload.message : "Aprovacao social revisada.",
      });
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <Panel
      eyebrow="Meta / Social"
      title="Aprovacoes sociais"
      tone="amber"
      action={<NeonBadge tone="amber">{approvals.length} pendentes</NeonBadge>}
    >
      <div className="grid gap-3">
        {notice ? (
          <div className={cn(
            "rounded-xl border px-3 py-2 text-[12px]",
            notice.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700",
          )}>
            {notice.message}
          </div>
        ) : null}

        {approvals.slice(0, 6).map((item) => {
          const isReviewing = reviewingId === item.id;
          const draft = drafts[item.id] ?? item.suggestedReply;

          return (
            <div
              key={item.id}
              className="grid gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)]"
            >
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <NeonBadge tone={item.publicSurface ? "amber" : "cyan"}>{item.channelLabel}</NeonBadge>
                  <span className="rounded-lg border border-amber-200 bg-white/70 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                    {item.companyName}
                  </span>
                  <span className="rounded-lg border border-amber-200 bg-white/70 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                    {formatDateTime(item.preparedAt ?? item.createdAt)}
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px]">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-950">{item.leadName}</p>
                    <p className="mt-1 truncate text-[11px] text-slate-400">{item.leadPhone ?? item.providerChatId ?? "Contato social"}</p>
                  </div>
                  <div className="min-w-0 text-left sm:text-right">
                    <p className="truncate font-mono text-[11px] uppercase tracking-wide text-slate-500">Agente</p>
                    <p className="truncate text-[12px] font-semibold text-slate-950">{item.agentName}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Mensagem do lead</p>
                    {item.publicSurface ? <ShieldCheck className="h-3.5 w-3.5 text-amber-600" /> : <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />}
                  </div>
                  <p className="line-clamp-3 whitespace-pre-wrap text-[12px] leading-5 text-slate-700">{item.leadMessage}</p>
                </div>

                {item.approvalReasons.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {item.approvalReasons.slice(0, 4).map((reason) => (
                      <span key={reason} className="rounded-md border border-amber-200 bg-amber-100 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-amber-800">
                        {formatApprovalReason(reason)}
                      </span>
                    ))}
                  </div>
                ) : null}

                {item.leadId ? (
                  <button
                    className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-100"
                    onClick={() => onSelectLead(item.leadId!)}
                    type="button"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Ver conversa
                  </button>
                ) : null}
              </div>

              <div className="grid min-w-0 gap-2">
                <label className="grid gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Rascunho</span>
                  {item.responseTarget && <span className="text-xs text-slate-500">Destino: {item.responseTarget}</span>}
                  {item.button && <span className="rounded-lg border bg-blue-50 p-2 text-xs text-blue-700">Botão: {item.button.title} · {item.button.url}</span>}
                  <textarea
                    className="min-h-[126px] resize-y rounded-xl border border-slate-200 bg-white px-3 py-3 text-[13px] leading-5 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-400"
                    disabled={isReviewing}
                    maxLength={1500}
                    onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                    value={draft}
                  />
                </label>

                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-600 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isReviewing}
                    onClick={() => reviewApproval(item, "approve")}
                    type="button"
                  >
                    {isReviewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    Aprovar rascunho
                  </button>
                  <button
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isReviewing}
                    onClick={() => reviewApproval(item, "reject")}
                    type="button"
                  >
                    {isReviewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                    Rejeitar
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function SocialDispatchMonitorPanel({
  monitor,
  onRefresh,
  onSelectLead,
  refreshing,
}: {
  monitor: ClientSocialDispatchMonitor;
  onRefresh: () => Promise<void>;
  onSelectLead: (leadId: string) => void;
  refreshing: boolean;
}) {
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const visibleItems = monitor.items.slice(0, 8);

  async function retryDispatch(item: ClientSocialDispatch) {
    setRetryingId(item.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/social-approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "retry_dispatch",
          runId: item.id,
        }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string; message?: string };

      if (!response.ok) {
        throw new Error(typeof payload.error === "string" ? payload.error : "Não foi possível reenfileirar este envio.");
      }

      setNotice({
        tone: "success",
        message: typeof payload.message === "string" ? payload.message : "Envio social reenfileirado.",
      });
      await onRefresh();
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado ao reenfileirar.",
      });
    } finally {
      setRetryingId(null);
    }
  }

  async function refresh() {
    setNotice(null);

    try {
      await onRefresh();
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Não foi possível atualizar operacao Meta.",
      });
    }
  }

  return (
    <Panel
      eyebrow="Meta / Operacao"
      title="Envios sociais"
      tone={monitor.summary.failed ? "rose" : "cyan"}
      action={
        <div className="flex items-center gap-2">
          <NeonBadge tone={monitor.summary.failed ? "rose" : "cyan"}>
            {monitor.summary.failed ? `${monitor.summary.failed} falhas` : `${monitor.summary.sent} enviados`}
          </NeonBadge>
          <button
            className="inline-flex h-8 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55"
            disabled={refreshing}
            onClick={() => void refresh()}
            type="button"
          >
            {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
            Atualizar
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <SocialDispatchMetric label="Na fila" value={monitor.summary.pending} tone="amber" />
          <SocialDispatchMetric label="Enviando" value={monitor.summary.sending} tone="cyan" />
          <SocialDispatchMetric label="Enviados" value={monitor.summary.sent} tone="green" />
          <SocialDispatchMetric label="Falhas" value={monitor.summary.failed} tone="rose" />
          <SocialDispatchMetric label="Bloqueados" value={monitor.summary.blocked} tone="amber" />
          <SocialDispatchMetric label="Retry" value={monitor.summary.retryable} tone="violet" />
        </div>

        {notice ? (
          <div className={cn(
            "rounded-xl border px-3 py-2 text-[12px]",
            notice.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700",
          )}>
            {notice.message}
          </div>
        ) : null}

        {visibleItems.length ? (
          <div className="grid gap-2">
            {visibleItems.map((item) => {
              const isRetrying = retryingId === item.id;
              const lastAudit = item.audit[0] ?? null;

              return (
                <div key={item.id} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 lg:grid-cols-[minmax(0,1fr)_220px]">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <MetaDispatchStatusPill label={item.dispatchStatusLabel} status={item.dispatchStatus} />
                      <NeonBadge tone={item.publicSurface ? "amber" : "cyan"}>{item.channelLabel}</NeonBadge>
                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        {item.companyName}
                      </span>
                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        {formatDateTime(item.sentAt ?? item.failedAt ?? item.startedAt ?? item.approvedAt ?? item.createdAt)}
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-slate-950">{item.leadName}</p>
                        <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-slate-400">{item.approvedReply}</p>
                      </div>
                      <div className="min-w-0 text-left sm:text-right">
                        <p className="truncate font-mono text-[11px] uppercase tracking-wide text-slate-500">Agente</p>
                        <p className="truncate text-[12px] font-semibold text-slate-950">{item.agentName}</p>
                      </div>
                    </div>

                    {item.lastError ? (
                      <p className="line-clamp-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] leading-5 text-rose-700">
                        {item.lastError}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        Tentativas {item.attempts}
                      </span>
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        Retry {item.retryCount}
                      </span>
                      {item.httpStatus ? (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                          HTTP {item.httpStatus}
                        </span>
                      ) : null}
                      {item.targetKind ? (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                          {formatDispatchTarget(item.targetKind)}
                        </span>
                      ) : null}
                      {lastAudit ? (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                          {formatDispatchAuditType(lastAudit.type)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid content-start gap-2">
                    {item.leadId ? (
                      <button
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-100"
                        onClick={() => onSelectLead(item.leadId!)}
                        type="button"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Ver conversa
                      </button>
                    ) : null}
                    {item.retryable ? (
                      <button
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
                        disabled={isRetrying || refreshing}
                        onClick={() => void retryDispatch(item)}
                        type="button"
                      >
                        {isRetrying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                        Reenfileirar
                      </button>
                    ) : (
                      <span className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        <Send className="h-3.5 w-3.5" />
                        Sem ação
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title="Sem envios Meta" detail="As respostas aprovadas para Instagram e Facebook aparecem aqui depois da primeira aprovacao." />
        )}
      </div>
    </Panel>
  );
}

function SocialDispatchMetric({
  label,
  tone,
  value,
}: {
  label: string;
  tone: "green" | "cyan" | "amber" | "rose" | "violet";
  value: number;
}) {
  const toneClassName = {
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    cyan: "border-blue-200 bg-blue-50 text-blue-700",
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
    rose: "border-rose-200 bg-rose-50 text-rose-700",
    violet: "border-indigo-200 bg-indigo-50 text-indigo-700",
  }[tone];

  return (
    <div className={cn("rounded-xl border px-3 py-3", toneClassName)}>
      <p className="font-mono text-[11px] uppercase tracking-widest opacity-75">{label}</p>
      <p className="mt-1 font-mono text-[20px] font-bold leading-none">{value}</p>
    </div>
  );
}

function MetaDispatchStatusPill({
  label,
  status,
}: {
  label: string;
  status: ClientSocialDispatchStatus;
}) {
  return <NeonBadge tone={getDispatchStatusTone(status)}>{label}</NeonBadge>;
}

type LinkedChannel = {phone?:string|null;viaButton?:boolean;id:string; conversationId:string; channel:string; name:string|null; summary:string|null};
function LeadChannels({lead, contacts, select}:{
  lead: ClientLeadRecord; contacts: ClientLeadRecord[]; select:(item:LinkedChannel|null)=>void;
}) {
  const [state,setState]=useState<{canEdit:boolean;channels:LinkedChannel[]}|null>(null);
  const [edit,setEdit]=useState(false);
  const [pending,setPending]=useState<{item:LinkedChannel;action:"link"|"unlink"}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const {companyId,id:leadId}=lead;
  const conversationId=lead.conversation.id;
  const request=useMemo(()=>async(action:string,otherId?:string)=>{
    const response=await fetch("/api/dashboard/attendance/channels",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({companyId,leadId,conversationId,action,otherId,confirmed:action!=="list"})});
    const result=await response.json();
    if(!response.ok) throw Error(result.error || "Não foi possível consultar os canais.");
    return result;
  },[companyId,leadId,conversationId]);
  useEffect(()=>{
    let active=true;
    if(conversationId) void request("list").then(result=>{if(active)setState(result);}).catch(()=>{if(active)setError("Vínculos indisponíveis nesta conversa.");});
    return ()=>{active=false;};
  },[request,conversationId]);
  async function confirm(){
    if(!pending || busy)return;
    setBusy(true);setError("");
    try{setState(await request(pending.action,pending.item.conversationId));select(null);setPending(null);setEdit(false);}
    catch(e){setError(e instanceof Error?e.message:"Falha ao salvar.");}
    finally{setBusy(false);}
  }
  if(!state)return error?<p className="text-xs text-slate-500">{error}</p>:null;
  const channels=state.channels;
  const available=edit?contacts.filter(c=>c.companyId===companyId && c.id!==leadId && c.channel!==lead.channel &&
    !channels.some(x=>x.channel===c.channel) && ["whatsapp","instagram_direct","facebook_messenger"].includes(c.channel))
    .flatMap(c=>c.leadFile.conversations.filter(t=>t.channel===c.channel && !/@g\.us/i.test(t.providerChatId??"")).map(t=>({
      id:c.id,conversationId:t.id,channel:t.channel,name:[c.name,c.phone,t.agentName].filter(Boolean).join(" · "),summary:t.preview,
    }))):[];
  if(!state.canEdit&&!channels.length)return null;
  return <section className="space-y-3 rounded-2xl border bg-white p-4 text-xs text-slate-700">
    <h3 className="text-sm font-semibold text-slate-950">Canais do mesmo cliente</h3>
    {channels.map(item=><div key={item.id} className="space-y-1 border-t pt-2">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="text-left font-semibold text-blue-700" onClick={()=>select(item)}>
          <InboxChannelMark channel={item.channel}/>{attendanceLabel(item.channel)} · {item.name || "Abrir conversa"}
        </button>
        {state.canEdit && <button type="button" className="text-red-700" onClick={()=>setPending({item,action:"unlink"})}>Desvincular</button>}
      </div>
      {(item.phone || item.viaButton) && <p className="text-slate-600">{[item.phone,item.viaButton?"Vinculado pelo WhatsApp":null].filter(Boolean).join(" · ")}</p>}
      <p className="line-clamp-3 break-words">{item.summary}</p>
    </div>)}
    {state.canEdit && channels.length<2 && !pending && <button type="button" className="ch-btn ch-btn-secondary w-full" onClick={()=>setEdit(!edit)}>{edit?"Fechar seleção":"Vincular outro canal"}</button>}
    {edit&&!pending&&<><p>Selecione uma conversa privada desta empresa.</p>
      <div className="max-h-48 divide-y overflow-y-auto">
        {available.map(item=><button type="button" key={item.conversationId} className="block w-full rounded-lg p-2 text-left hover:bg-blue-50" onClick={()=>setPending({item,action:"link"})}>
          <InboxChannelMark channel={item.channel}/>{attendanceLabel(item.channel)} · {item.name}<span className="block truncate text-slate-500">{item.summary}</span>
        </button>)}
        {!available.length&&<p>Nenhum outro canal disponível nesta lista.</p>}
      </div></>}
    {pending&&<div className="space-y-2 rounded-xl bg-blue-50 p-3">
      <p className="font-semibold">{attendanceLabel(pending.item.channel)} · {pending.item.name}</p>
      <p>{pending.action==="link"?"Confirme que os dois perfis pertencem à mesma pessoa. O agente poderá usar o contexto dos dois canais. Confira a identidade além do nome.":"O agente deixará de consultar esse canal. O histórico original será mantido."}</p>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className="ch-btn ch-btn-secondary" onClick={()=>setPending(null)}>Cancelar</button>
      <button type="button" disabled={busy} onClick={()=>void confirm()} className="ch-btn ch-btn-primary">{busy?"Salvando…":pending.action==="link"?"Confirmar vínculo":"Desvincular"}</button></div>
    </div>}
    {error&&<p role="alert" className="text-red-700">{error}</p>}
  </section>;
}

function LeadDetailsModal({
  contacts,
  checkoutRecords,
  lead: liveLead,
  onClose,
}: {
  checkoutRecords: LeadCheckoutRecord[];
  lead: ClientLeadRecord;
  contacts: ClientLeadRecord[];
  onClose: () => void;
}) {
  const [mobileTab, setMobileTab] = useState<"details" | "messages">("details");
  // Uma ficha só: resumo, qualificação, origem, financeiro e histórico.
  const [fileSection, setFileSection] = useState<"resumo" | "qualificacao" | "origem" | "financeiro" | "historico">("resumo");
  const [linked,setLinked]=useState<LinkedChannel|null>(null);
  const history = useAttendanceHistory(liveLead.id, null, "events");
  const activities = mergeLeadActivities(history.activities, liveLead.activities);
  const trackingEvents = mergeLeadActivities(history.trackingEvents, liveLead.leadFile.trackingEvents);
  const trackingIds = new Set(trackingEvents.map((activity) => activity.id));
  const intelligenceEvents = activities.filter((activity) => !trackingIds.has(activity.id));
  const lead = { ...liveLead, technical: { ...liveLead.technical, ...mergeLeadTechnicalTracking(history.technical, liveLead.technical) }, activities, leadFile: { ...liveLead.leadFile, trackingEvents, intelligenceEvents, trackingEventCount: trackingEvents.length, intelligenceEventCount: intelligenceEvents.length } };
  const preferredConversationId = lead.conversation.id ?? lead.leadFile.conversations[0]?.id ?? null;
  const [conversationSelection, setConversationSelection] = useState<{ leadId: string; conversationId: string | null }>({
    leadId: lead.id,
    conversationId: preferredConversationId,
  });
  const selectedConversationId = conversationSelection.leadId === lead.id
    ? conversationSelection.conversationId
    : preferredConversationId;
  const selectedConversation = lead.leadFile.conversations.find((conversation) => conversation.id === selectedConversationId)
    ?? lead.leadFile.conversations[0]
    ?? null;

  return (
    <DialogFrame onClose={onClose} aria-label="Ficha do lead" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-0 sm:p-4">
      <div className="connecty-lead-file-modal flex h-[100svh] max-h-[100svh] w-full max-w-[1280px] flex-col overflow-hidden border border-blue-100 bg-white text-slate-950 shadow-2xl sm:h-auto sm:max-h-[92svh] sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-3 sm:gap-4 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <LeadAvatar lead={lead} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[16px] font-bold text-slate-950 sm:text-[18px]">Ficha do lead</h2>
                <StatusPill status={lead.status} />
              </div>
              <div className="mt-1 flex flex-wrap gap-3 text-[12px] text-slate-500">
                <span className="font-semibold text-slate-950">{lead.name}</span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  {lead.phone ?? "Sem telefone"}
                </span>
                {lead.email ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" />
                    {lead.email}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <button
            aria-label="Fechar detalhes do lead"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div role="tablist" aria-label="Seções da ficha do lead" className="grid shrink-0 grid-cols-2 gap-1 border-b border-slate-200 p-2 lg:hidden">
          {(["details", "messages"] as const).map(tab => <button key={tab} role="tab" aria-selected={mobileTab === tab} aria-controls={`lead-file-${tab}`} id={`lead-file-tab-${tab}`} tabIndex={mobileTab === tab ? 0 : -1} onKeyDown={event => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) { event.preventDefault(); const next = event.key === "Home" ? "details" : event.key === "End" ? "messages" : tab === "details" ? "messages" : "details"; setMobileTab(next); document.getElementById(`lead-file-tab-${next}`)?.focus(); } }} onClick={() => setMobileTab(tab)} className={cn("min-h-11 rounded-lg px-3 text-sm font-semibold", mobileTab === tab ? "ch-action" : "bg-slate-100 text-slate-700")}>{tab === "details" ? "Dados e jornada" : "Conversas"}</button>)}
        </div>
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[370px_minmax(0,1fr)] lg:overflow-hidden">
          <aside id="lead-file-details" aria-labelledby="lead-file-tab-details" className={cn("min-h-0 border-b border-slate-200 bg-slate-50 p-3 sm:p-4 lg:block lg:overflow-y-auto lg:border-b-0 lg:border-r", mobileTab !== "details" && "hidden")}>
            <div className="space-y-3">
              <PanelTabs
                variant="sub"
                label="Partes da ficha do lead"
                value={fileSection}
                onChange={setFileSection}
                items={[
                  { id: "resumo", label: "Resumo" },
                  { id: "qualificacao", label: "Qualificação" },
                  { id: "origem", label: "Origem" },
                  { id: "financeiro", label: "Financeiro" },
                  { id: "historico", label: "Histórico" },
                ]}
              />
              {fileSection === "resumo" ? <InfoPanel title="Resumo inteligente" text={lead.summary} /> : null}
              {fileSection === "resumo" && lead.phoneBusinesses && (
                <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
                  <h3 className="font-semibold text-slate-950">Possíveis empresas pelo telefone</h3>
                  {lead.phoneBusinesses.companies.map(company => (
                    <div className="space-y-1 break-words border-t border-slate-100 pt-2" key={company.cnpj}>
                      {company.name && <strong className="block text-slate-900">{company.name}</strong>}
                      <p>CNPJ {company.cnpj.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5")}</p>
                      <p>{[company.location, company.activity].filter(Boolean).join(" · ")}</p>
                      <p>{company.confirmation === "matched" ? "Telefone conferido no cadastro" : "Sem conferência externa"}</p>
                    </div>
                  ))}
                  {lead.phoneBusinesses.limited && <p>Telefone compartilhado. Exibindo até três CNPJs.</p>}
                  <p>Receita Federal · {lead.phoneBusinesses.month} · Consulta em {new Date(lead.phoneBusinesses.checkedAt).toLocaleDateString("pt-BR")}</p>
                  <p>O vínculo não confirma a titularidade do telefone.</p>
                </section>
              )}
              {fileSection==="resumo" && <button className="flex items-center gap-2 text-sm font-medium text-blue-700" type="button" onClick={()=>window.open(googlePath("drive",window.location.pathname.startsWith("/admin/"))+"?lead="+encodeURIComponent(lead.id),"_blank","noopener")}><GoogleDriveIcon size={17}/>Documentos do Google Drive</button>}
              <div hidden={fileSection!=="resumo"}><LeadChannels lead={lead} contacts={contacts} select={item=>{setLinked(item);if(item)setMobileTab("messages");}} /></div>
              {fileSection === "qualificacao" ? <QualificationGrid lead={lead} /> : null}
              {fileSection === "origem" ? <LeadTechnicalFile lead={lead} /> : null}
              {fileSection === "financeiro" ? <>
                <LeadFinancialArchive key={lead.id} leadId={lead.id} companyId={lead.companyId} />
                <LeadReturnsPanel key={`returns:${lead.id}`} leadId={lead.id} companyId={lead.companyId} />
                <LeadCheckoutSnapshot records={checkoutRecords} />
              </> : null}
              {fileSection === "historico" ? <><TrackingArchive events={lead.leadFile.trackingEvents} /><LeadFileSnapshot lead={lead} /><ActivityTimeline activities={lead.activities} /><HistoryPageControl history={history} label="Consultar eventos anteriores" /></> : null}
            </div>
          </aside>
          <main id="lead-file-messages" aria-labelledby="lead-file-tab-messages" className={cn("min-h-0 bg-white p-3 sm:p-4 lg:block lg:overflow-hidden", mobileTab !== "messages" && "hidden")}>
            <div className="flex min-h-[360px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white lg:h-full lg:min-h-[420px]">
              {linked?<div className="flex items-center justify-between border-b p-3 text-sm">
                <span><InboxChannelMark channel={linked.channel}/>{attendanceLabel(linked.channel)} · {linked.name}</span>
                <button type="button" className="ch-btn ch-btn-secondary" onClick={()=>setLinked(null)}>Voltar</button>
              </div>:<ConversationHeader lead={lead} conversation={selectedConversation} />}
              <div
                className="min-h-0 flex-1 overflow-y-auto border-t border-slate-200 p-3 sm:p-5"
                style={{
                  backgroundColor: "#efeae2",
                  backgroundImage:
                    `linear-gradient(rgba(239,234,226,0.28), rgba(239,234,226,0.28)), url("${whatsappConversationBackgroundUrl}")`,
                  backgroundPosition: "center",
                  backgroundRepeat: "repeat",
                  backgroundSize: "420px auto",
                }}
              >
                {linked?<ChatMessages key={linked.conversationId} leadId={linked.id} conversationId={linked.conversationId} leadName={linked.name??lead.name} messages={[]} />:<ChatMessages key={selectedConversation?.id} leadId={lead.id} conversationId={selectedConversation?.id} leadName={lead.name} agentName={selectedConversation?.agentName ?? null} messages={selectedConversation?.messages ?? []} />}
              </div>
              {!linked&&<ConversationSelector
                conversations={lead.leadFile.conversations}
                onSelect={(conversationId) => setConversationSelection({ leadId: lead.id, conversationId })}
                selectedId={selectedConversation?.id ?? null}
              />}
            </div>
          </main>
        </div>
      </div>
    </DialogFrame>
  );
}

function LeadFilters({
  compact = false,
  search,
  setSearch,
  setStatus,
  status,
}: {
  compact?: boolean;
  search: string;
  setSearch: (value: string) => void;
  setStatus: (value: "all" | ClientLeadStatus) => void;
  status: "all" | ClientLeadStatus;
}) {
  return (
    <div className={cn("grid gap-3", compact ? "grid-cols-1" : "md:grid-cols-[minmax(0,1fr)_220px]")}>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
        <input
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-[13px] text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-blue-50/30"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por nome, telefone, empresa ou região..."
          type="search"
          value={search}
        />
      </label>
      <label className="relative block">
        <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
        <select
          className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-10 pr-8 text-[13px] text-slate-950 outline-none transition focus:border-blue-400 focus:bg-blue-50/30"
          onChange={(event) => setStatus(event.target.value as "all" | ClientLeadStatus)}
          value={status}
        >
          {statusOptions.map((option) => (
            <option key={option.value} className="bg-white text-slate-950" value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      </label>
    </div>
  );
}

function LeadIdentity({ lead }: { lead: ClientLeadRecord }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <LeadAvatar lead={lead} />
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold text-slate-950">{lead.name}</p>
        <p className="mt-1 truncate font-mono text-[11px] uppercase tracking-wide text-slate-500">
          {lead.channel} / {lead.leadFile.messageCount} mensagens
        </p>
      </div>
    </div>
  );
}

function LeadAvatar({ lead, size = "md" }: { lead: ClientLeadRecord; size?: "md" | "lg" }) {
  const dimensions = size === "lg" ? "h-12 w-12" : "h-10 w-10";
  // Fotos do WhatsApp expiram; quando o link falha, mostra a inicial.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (lead.avatarUrl && failedUrl !== lead.avatarUrl) {
    return (
      <span className={cn("relative block shrink-0 overflow-hidden rounded-xl border border-emerald-300 bg-emerald-50", dimensions)}>
        <Image alt={`Foto do lead ${lead.name}`} className="object-cover" fill sizes={size === "lg" ? "48px" : "40px"} src={lead.avatarUrl} unoptimized onError={() => setFailedUrl(lead.avatarUrl)} />
      </span>
    );
  }

  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 font-semibold text-emerald-700", dimensions)}>
      {lead.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function AgentAvatar({
  avatarUrl,
  name,
  size = "md",
}: {
  avatarUrl: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const dimensions = {
    lg: "h-12 w-12",
    md: "h-10 w-10",
    sm: "h-8 w-8",
    xs: "h-5 w-5",
  }[size];
  const fontSize = {
    lg: "text-[14px]",
    md: "text-[13px]",
    sm: "text-[11px]",
    xs: "text-[11px]",
  }[size];
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageSize = {
    lg: "48px",
    md: "40px",
    sm: "32px",
    xs: "20px",
  }[size];

  if (avatarUrl && failedUrl !== avatarUrl) {
    return (
      <span className={cn("relative block shrink-0 overflow-hidden rounded-full border border-[#25D366]/55 bg-[#effff4]", dimensions)}>
        <Image alt={`Foto do agente ${name}`} className="object-cover" fill sizes={imageSize} src={avatarUrl} unoptimized onError={() => setFailedUrl(avatarUrl)} />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-[#25D366] bg-[#25D366] font-mono font-bold text-[#075E54]",
        dimensions,
        fontSize,
      )}
    >
      {getInitials(name)}
    </span>
  );
}

function getInitials(value: string) {
  const parts = value
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return "IA";

  return parts
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("");
}

function StatusPill({ status }: { status: ClientLeadStatus }) {
  const meta = statusMeta[status];

  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-wide",
        lightToneClassName[meta.tone],
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

function ScoreRing({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2 self-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-200 bg-blue-50 font-mono text-[11px] font-bold text-blue-700">
        {score}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Score</p>
        <ProgressBar value={score} tone={score >= 70 ? "green" : score >= 35 ? "cyan" : "amber"} />
      </div>
    </div>
  );
}

function InfoPanel({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="font-mono text-[11px] uppercase tracking-widest text-blue-700">{title}</p>
      <p className="mt-3 text-[12px] leading-5 text-slate-600">{redactInternalProviderNames(text)}</p>
    </div>
  );
}

function LeadFileSnapshot({ lead }: { lead: ClientLeadRecord }) {
  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-blue-700">Dossie do lead</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-950">CRM, conversas e rastreamento</p>
        </div>
        <Archive className="h-5 w-5 text-blue-600" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <InfoMini label="Conversas" value={String(lead.leadFile.conversationCount)} />
        <InfoMini label="Mensagens" value={String(lead.leadFile.messageCount)} />
        <InfoMini label="Rastreamentos" value={String(lead.leadFile.trackingEventCount)} />
        <InfoMini label="Eventos IA" value={String(lead.leadFile.intelligenceEventCount)} />
        <InfoMini label="Primeira aparicao" value={formatDateTime(lead.leadFile.firstSeenAt)} />
        <InfoMini label="Último sinal" value={formatDateTime(lead.leadFile.lastSeenAt)} />
      </div>
    </div>
  );
}

function LeadCheckoutSnapshot({ records }: { records: LeadCheckoutRecord[] }) {
  const summary = buildLeadCheckoutSummary(records);
  const latest = records.slice(0, 5);

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-emerald-700">Checkouts do lead</p>
          <p className="mt-1 text-[13px] font-semibold text-slate-950">Pedidos, pagamentos e abandono</p>
        </div>
        <CreditCard className="h-5 w-5 text-emerald-700" />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <InfoMini label="Pagos" value={`${summary.paid.count} / ${formatCurrencyCents(summary.paid.totalCents)}`} />
        <InfoMini label="Abertos" value={`${summary.open.count} / ${formatCurrencyCents(summary.open.totalCents)}`} />
        <InfoMini label="Falhas" value={`${summary.problem.count} / ${formatCurrencyCents(summary.problem.totalCents)}`} />
      </div>

      {latest.length ? (
        <div className="mt-3 space-y-2">
          {latest.map((record) => (
            <LeadCheckoutRecordRow key={record.id} record={record} />
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-xl border border-emerald-200/70 bg-white/70 px-3 py-2 text-[12px] leading-5 text-slate-600">
          Nenhum checkout encontrado para este lead ainda.
        </p>
      )}
    </div>
  );
}

function LeadCheckoutMiniList({ records }: { records: LeadCheckoutRecord[] }) {
  const latest = records.slice(0, 2);

  if (!latest.length) {
    return null;
  }

  return (
    <div className="mt-3 rounded-2xl border border-emerald-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-widest text-emerald-700">Checkouts</p>
        <NeonBadge tone={getLeadCheckoutStageTone(latest[0].status.stage)}>{latest[0].status.label}</NeonBadge>
      </div>
      <div className="mt-2 space-y-1.5">
        {latest.map((record) => (
          <LeadCheckoutRecordRow compact key={record.id} record={record} />
        ))}
      </div>
    </div>
  );
}

function LeadCheckoutRecordRow({ compact = false, record }: { compact?: boolean; record: LeadCheckoutRecord }) {
  const paymentDetails = [
    formatSalesCatalogPaymentStatus(record.order.paymentStatus),
    record.paymentSession ? formatSalesCatalogPaymentSessionStatus(record.paymentSession.status) : null,
  ].filter(Boolean).join(" / ");

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-slate-950">{record.itemSummary}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] uppercase tracking-wide text-slate-500">
            <span>{formatCurrencyCents(record.totalCents)}</span>
            <span>#{record.order.id.slice(0, 8)}</span>
            {paymentDetails ? <span>{paymentDetails}</span> : null}
            {record.latestAt ? <span>{formatDateTime(record.latestAt)}</span> : null}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-wide", lightToneClassName[getLeadCheckoutStageTone(record.status.stage)])}>
          {record.status.label}
        </span>
      </div>
      {!compact ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="line-clamp-2 text-[11px] leading-4 text-slate-500">{record.status.description}</p>
          {record.checkoutUrl ? (
            <a
              aria-label="Abrir checkout do lead"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100"
              href={record.checkoutUrl}
              rel="noreferrer"
              target="_blank"
            >
              Abrir
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ConversationSelector({
  conversations,
  onSelect,
  selectedId,
}: {
  conversations: ClientLeadConversationFile[];
  onSelect: (id: string) => void;
  selectedId: string | null;
}) {
  const selectedConversation = conversations.find((conversation) => conversation.id === selectedId) ?? null;

  return (
    <div className="border-t border-slate-200 bg-white p-3">
      <div className="flex items-center gap-3 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2">
        <MessageCircle className="h-4 w-4 shrink-0 text-emerald-700" />
        {conversations.length > 1 ? (
          <select
            className="min-w-0 flex-1 appearance-none bg-transparent text-[13px] text-slate-800 outline-none"
            onChange={(event) => onSelect(event.target.value)}
            value={selectedId ?? ""}
          >
            {conversations.map((conversation) => (
              <option key={conversation.id} className="bg-white text-slate-950" value={conversation.id}>
                {formatConversationLabel(conversation)}
              </option>
            ))}
          </select>
        ) : (
          <span className="min-w-0 flex-1 truncate text-[13px] text-slate-700">
            {selectedConversation ? formatConversationLabel(selectedConversation) : "Histórico geral"}
          </span>
        )}
        <span className="shrink-0 font-mono text-[11px] uppercase tracking-wide text-slate-500">
          {selectedConversation?.messageCount ?? 0} mensagens
        </span>
      </div>
    </div>
  );
}

function formatConversationLabel(conversation: ClientLeadConversationFile) {
  return [
    formatPublicSource(conversation.provider || conversation.channel || "Histórico geral"),
    conversation.status ? `status ${conversation.status}` : null,
    conversation.lastMessageAt ? formatDateTime(conversation.lastMessageAt) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function formatPublicSource(value: string | null | undefined) {
  const text = redactInternalProviderNames(value ?? "").trim();
  const normalized = text.toLowerCase().replace(/[\s_-]+/g, " ");

  if (!text) return "ConnectyHub";
  if (normalized.includes("whatsapp")) return "WhatsApp";
  if (normalized.includes("webhook")) return "WhatsApp";
  if (normalized.includes("api")) return "API WhatsApp";
  if (normalized.includes("meta") || normalized.includes("instagram") || normalized.includes("facebook")) return "Meta";
  if (normalized.includes("site") || normalized.includes("track") || normalized.includes("link")) return "Site / link";

  return text;
}

function isGenericMediaPlaceholder(value: string | null | undefined) {
  const normalized = normalizePlainText(readHumanMessageText(value) ?? "");

  return !normalized
    || normalized === "áudio recebido"
    || normalized === "mídia recebida"
    || normalized === "mensagem sem texto"
    || normalized.startsWith("mídia registrada");
}

function formatAudioMimeLabel(value: string) {
  const normalized = value.split(";")[0]?.trim().toLowerCase();

  if (!normalized) return "áudio";
  if (normalized.includes("ogg") || normalized.includes("opus")) return "ogg/opus";
  if (normalized.includes("mpeg") || normalized.includes("mp3")) return "mp3";
  if (normalized.includes("mp4") || normalized.includes("m4a")) return "m4a";
  if (normalized.includes("webm")) return "webm";
  if (normalized.includes("wav")) return "wav";

  return normalized.replace("audio/", "");
}

function normalizePlainText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function redactInternalProviderNames(value: string) {
  return value
    .replace(/uazapi[_\-\s]*webhook/gi, "WhatsApp")
    .replace(/\buazapi\b/gi, "WhatsApp")
    .replace(/\bprovider\b/gi, "canal")
    .replace(/\bwebhook\b/gi, "WhatsApp");
}

function TrackingArchive({ events }: { events: ClientLeadActivity[] }) {
  const [visibleCount, setVisibleCount] = useState(10);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-widest text-amber-700">Atividade no site</p>
        <NeonBadge tone="amber">{events.length}</NeonBadge>
      </div>
      <div className="mt-3 space-y-2">
        {events.slice(0, visibleCount).map((event) => (
          <div key={event.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[12px] font-semibold text-slate-950">{redactInternalProviderNames(event.title)}</p>
              <span className="shrink-0 font-mono text-[11px] text-slate-500">{formatDateTime(event.occurredAt)}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-400">{redactInternalProviderNames(event.summary)}</p>
          </div>
        ))}
        {events.length > visibleCount ? <button className="text-[12px] font-semibold text-blue-600" type="button" onClick={() => setVisibleCount((count) => count + 20)}>Mostrar mais atividades do site</button> : null}
        {!events.length ? <p className="text-[12px] text-slate-500">Sem eventos de cookies, push, GPS, cliques ou navegacao ainda.</p> : null}
      </div>
    </div>
  );
}

function QualificationGrid({ lead }: { lead: ClientLeadRecord }) {
  const items = [
    { label: "Interesse", value: lead.qualification.purpose ?? "Não informado", icon: Target },
    { label: "Dor", value: lead.qualification.mainPain ?? "Não informado", icon: MessageCircle },
    { label: "Investimento", value: lead.qualification.budget ?? "Não informado", icon: Activity },
    { label: "Prazo", value: lead.qualification.timeframe ?? "Não informado", icon: CalendarClock },
    { label: "Decisor", value: lead.qualification.decisionAuthority ?? "Não informado", icon: Building2 },
    { label: "Objecoes", value: lead.qualification.objections ?? "Não informado", icon: MessageCircle },
  ];
  const temperature = getTemperatureMeta(lead.qualification.temperature);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-widest text-blue-700">Panorama de qualificacao</p>
        <span className={cn("rounded-lg border px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-wide", temperature.className)}>
          {temperature.label}
        </span>
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-slate-500">
            <Activity className="h-3.5 w-3.5 text-blue-600" />
            Score
          </div>
          <p className="mt-2 text-[12px] font-semibold text-slate-950">{lead.score}/100</p>
        </div>
        <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 md:col-span-2">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-slate-500">
            <Target className="h-3.5 w-3.5 text-indigo-600" />
            Próxima ação
          </div>
          <p className="mt-2 text-[12px] font-semibold leading-5 text-slate-950">{lead.qualification.nextBestAction ?? "Continuar qualificando o lead."}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                <Icon className="h-3.5 w-3.5 text-blue-600" />
                {item.label}
              </div>
              <p className="mt-2 text-[12px] font-semibold text-slate-950">{item.value}</p>
            </div>
          );
        })}
      </div>

      {lead.qualification.nextBestQuestion ? (
        <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-emerald-700">
            <MessageCircle className="h-3.5 w-3.5" />
            Próxima pergunta sugerida
          </div>
          <p className="mt-2 text-[12px] font-semibold leading-5 text-slate-950">{lead.qualification.nextBestQuestion}</p>
        </div>
      ) : null}

      {lead.qualification.nextStepAcceptance ? (
        <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50 p-3">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-slate-500">
            <ExternalLink className="h-3.5 w-3.5 text-blue-600" />
            Aceite do próximo passo
          </div>
          <p className="mt-2 text-[12px] font-semibold leading-5 text-slate-950">{lead.qualification.nextStepAcceptance}</p>
        </div>
      ) : null}

      {lead.qualification.fields.length ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Campos personalizados capturados</p>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {lead.qualification.fields.map((field) => (
              <div key={field.key} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                <p className="font-mono text-[11px] uppercase tracking-wide text-slate-500">{field.label}</p>
                <p className="mt-1 text-[12px] font-semibold leading-5 text-slate-950">{field.value}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {lead.qualification.scoring ? <div className="mt-3 rounded-xl border border-slate-200 p-3">
        <p className="text-sm font-semibold">Pontuação por resposta: {lead.qualification.scoring.rawScore} de {lead.qualification.scoring.maxScore} pontos</p>
        <p className="mt-1 text-xs text-slate-500">A nota do lead é convertida para a escala de 0 a 100. Respostas obrigatórias pendentes impedem a classificação como qualificado ou VIP.</p>
        {lead.qualification.scoring.disqualified ? <div className="mt-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          <strong>Desqualificado pelos critérios configurados</strong>
          {lead.qualification.scoring.reasons.map(reason => <p key={reason} className="mt-1 text-xs">{reason}</p>)}
        </div> : null}
        <div className="mt-3 space-y-2">{lead.qualification.scoring.answers.map((answer, index) => <div key={index} className="rounded-lg bg-slate-50 p-3 text-xs">
          <p className="font-semibold">{answer.question}</p><p className="mt-1">Resposta: {answer.answer}</p>
          <p className="mt-1 text-slate-500">{answer.optionLabel} · {answer.disqualifies ? "Desqualifica" : `${answer.points} pontos`}</p>
        </div>)}</div>
      </div> : null}
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <InfoMini label="Respondidas" value={String(lead.qualification.answeredQuestionIds.length)} />
        <InfoMini label="Pendentes" value={String(lead.qualification.missingQuestionIds.length)} />
        <InfoMini label="Atualizacao" value={formatDateTime(lead.qualification.updatedAt)} />
      </div>
    </div>
  );
}

function InfoMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="font-mono text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 truncate text-[12px] font-semibold text-slate-950">{redactInternalProviderNames(value)}</p>
    </div>
  );
}

function getTemperatureMeta(value: ClientLeadRecord["qualification"]["temperature"]) {
  if (value === "vip") {
    return { label: "VIP", className: "border-emerald-500/30 bg-emerald-50 text-emerald-700" };
  }

  if (value === "hot") {
    return { label: "Quente", className: "border-emerald-500/25 bg-emerald-50 text-emerald-700" };
  }

  if (value === "warm") {
    return { label: "Morno", className: "border-amber-500/30 bg-amber-50 text-amber-800" };
  }

  if (value === "cold") {
    return { label: "Frio", className: "border-slate-300 bg-slate-100 text-slate-600" };
  }

  return { label: "Sem temperatura", className: "border-slate-300 bg-slate-100 text-slate-500" };
}

function LeadTechnicalFile({ lead }: { lead: ClientLeadRecord }) {
  const pushLabels: Record<string,string> = { granted: "Permitiu neste navegador", denied: "Bloqueou neste navegador", default: "Ainda não decidiu", unsupported: "Navegador sem suporte" };
  const rows = [
    { label: "Origem", value: formatPublicSource(lead.technical.origin), icon: Globe2 },
    ...(lead.technical.adReferral ? [{ label: "Veio do anúncio", value: lead.technical.adReferral.sourceUrl
      ? <a className="text-blue-700 underline" target="_blank" rel="noreferrer" href={lead.technical.adReferral.sourceUrl}>{lead.technical.adReferral.headline ?? "Ver anúncio"}</a>
      : lead.technical.adReferral.headline ?? `Anúncio ${lead.technical.adReferral.sourceId}`, icon: Globe2 }] : []),
    { label: "Notificações push", value: pushLabels[lead.technical.pushPermission ?? ""] || "Sem registro de consentimento", icon: Bell },
    { label: "Página registrada", value: lead.technical.landingPage || "Não registrada", icon: Globe2 },
    { label: "Página de referência", value: lead.technical.referrer || "Não registrada", icon: Globe2 },
    { label: "Campanha / mídia", value: [lead.technical.campaign, lead.technical.medium].filter(Boolean).join(" / ") || "Não registrada", icon: Globe2 },
    { label: "Dispositivo", value: lead.technical.device ?? "Não identificado", icon: Laptop },
    { label: "Sistema / nav.", value: [lead.technical.os, lead.technical.browser].filter(Boolean).join(" / ") || "Não identificado", icon: Laptop },
    { label: "Localização exata (GPS)", value: lead.technical.preciseLocation ? <a className="text-blue-700 underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${lead.technical.preciseLocation.latitude},${lead.technical.preciseLocation.longitude}`}>Ver no mapa{lead.technical.preciseLocation.accuracy ? ` (±${Math.round(lead.technical.preciseLocation.accuracy)} m)` : ""}{lead.technical.preciseLocation.capturedAt ? ` · ${formatDateTime(lead.technical.preciseLocation.capturedAt)}` : ""}</a> : "Não compartilhada", icon: MapPin },
    { label: "Localização aproximada (IP)", value: lead.technical.location ?? "Não identificada", icon: MapPin },
    { label: "IP", value: lead.technical.ipAddress ?? "Não identificado", icon: Activity },
    { label: "Último clique", value: formatDateTime(lead.technical.lastClick), icon: Clock },
    { label: "Endereço de entrega", value: lead.technical.deliveryAddress ?? "Não informado", icon: MapPin },
    ...(lead.technical.billingAddress ? [{ label: "Endereço de faturamento", value: lead.technical.billingAddress, icon: MapPin }] : []),
    ...(lead.technical.billingDocumentPreview ? [{ label: "Documento de faturamento", value: lead.technical.billingDocumentPreview, icon: Activity }] : []),
    { label: "CEP entrega", value: lead.technical.deliveryCep ?? "Não informado", icon: MapPin },
    { label: "CPF/CNPJ", value: lead.technical.customerDocument ?? "Não informado", icon: Activity },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="font-mono text-[11px] uppercase tracking-widest text-blue-700">Ficha tecnica</p>
      <div className="mt-3 space-y-2">
        {rows.map((row) => {
          const Icon = row.icon;

          return (
            <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="flex items-center gap-2 text-[11px] text-slate-500">
                <Icon className="h-3.5 w-3.5 text-blue-600" />
                {row.label}
              </span>
              <span className="min-w-0 max-w-[170px] break-words text-right text-[11px] font-semibold text-slate-950">{typeof row.value === "string" ? redactInternalProviderNames(row.value) : row.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ActivityTimeline({ activities }: { activities: ClientLeadActivity[] }) {
  const [visibleCount, setVisibleCount] = useState(10);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="font-mono text-[11px] uppercase tracking-widest text-blue-700">Atividade no ecossistema</p>
      <div className="mt-3 space-y-2">
        {activities.slice(0, visibleCount).map((activity) => (
          <div key={activity.id} className="grid grid-cols-[10px_1fr] gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className={cn("mt-1.5 h-2 w-2 rounded-full", activity.tone === "green" && "bg-emerald-400", activity.tone === "cyan" && "bg-cyan-400", activity.tone === "amber" && "bg-amber-400", activity.tone === "rose" && "bg-rose-400", activity.tone === "zinc" && "bg-slate-500")} />
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[12px] font-semibold text-slate-950">{redactInternalProviderNames(activity.title)}</p>
                <span className="shrink-0 font-mono text-[11px] text-slate-500">{formatDate(activity.occurredAt)}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-400">{redactInternalProviderNames(activity.summary)}</p>
            </div>
          </div>
        ))}
        {activities.length > visibleCount ? <button className="text-[12px] font-semibold text-blue-600" type="button" onClick={() => setVisibleCount((count) => count + 20)}>Mostrar mais atividades</button> : null}
        {!activities.length ? <p className="text-[12px] text-slate-500">Sem eventos registrados ainda.</p> : null}
      </div>
    </div>
  );
}

function ConversationHeader({
  conversation,
  lead,
}: {
  conversation?: ClientLeadConversationFile | null;
  lead: ClientLeadRecord;
}) {
  const messageCount = conversation?.messageCount ?? lead.conversation.messageCount;
  const messages = conversation?.messages ?? lead.conversation.messages;
  const hasStorefrontMessages = messages.some((message) => message.channel !== "whatsapp");

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
      <div className="flex min-w-0 items-center gap-3">
        <LeadAvatar lead={lead} />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-slate-950">{lead.name}</p>
          <p className="truncate text-[11px] text-slate-400">{lead.phone ?? lead.companyName}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {hasStorefrontMessages ? <NeonBadge tone="green">Omnicanal</NeonBadge> : null}
        {conversation ? <NeonBadge tone="zinc">{conversation.status ?? "sem status"}</NeonBadge> : null}
        <NeonBadge tone="cyan">{messageCount} mensagens</NeonBadge>
      </div>
    </div>
  );
}

function formatMessageOriginBadge(message: ClientLeadMessage) {
  if (isSocialChat(message.channel)) return attendanceLabel(message.channel);
  const channelLabel = formatMessageChannelLabel(message.channel, message.surface);

  switch (message.originSource) {
    case "connectyhub_ai_storefront":
      return `IA ${channelLabel}`;
    case "lead_storefront":
      return `Lead ${channelLabel}`;
    case "connectyhub_dashboard_human":
      return "Humano Painel";
    case "connectyhub_admin_human":
      return "Admin Painel";
    case "connectyhub_dashboard_storefront":
      return "Humano Loja";
    case "connectyhub_ai_whatsapp":
      return "IA WhatsApp";
    case "connected_whatsapp_mobile":
      return "Celular WhatsApp";
    case "connected_whatsapp_web":
      return "WhatsApp Web";
    case "connected_whatsapp_desktop":
      return "WhatsApp Desktop";
    case "connected_whatsapp_external":
      return "Fora do painel";
    case "lead_whatsapp":
      return "WhatsApp";
    case "connectyhub_payment_system":
      return "Sistema";
    default:
      if (message.channel && message.channel !== "whatsapp") {
        return channelLabel;
      }

      return null;
  }
}

function formatMessageChannelLabel(channel: string | null | undefined, surface: string | null | undefined) {
  const value = (surface || channel || "").toLowerCase();

  if (isSocialChat(value)) return attendanceLabel(value);
  if (value === "checkout") return "Checkout";
  if (value === "cart" || value === "carrinho") return "Carrinho";
  if (value === "product" || value === "produto") return "Produto";
  if (value === "store" || value === "storefront" || value === "loja") return "Loja";
  if (value === "whatsapp") return "WhatsApp";

  return "Loja";
}

function getMessageOriginBadgeClass(message: ClientLeadMessage) {
  if (message.originSource.includes("storefront") || message.channel !== "whatsapp") {
    return "border-cyan-300 bg-cyan-50 text-cyan-700";
  }

  if (message.originSource.includes("dashboard")) {
    return "border-blue-300 bg-blue-50 text-blue-700";
  }

  if (message.originSource.includes("external") || message.originSource.includes("connected_whatsapp")) {
    return "border-orange-300 bg-orange-50 text-orange-700";
  }

  if (message.originSource.includes("ai")) {
    return "border-emerald-300 bg-emerald-50 text-emerald-700";
  }

  return "border-slate-300 bg-white/70 text-slate-600";
}

function formatMessageOriginTitle(message: ClientLeadMessage) {
  const parts = [
    `Origem: ${formatMessageOriginBadge(message) ?? message.originSource}`,
    message.originDevice ? `Dispositivo: ${formatOriginDeviceLabel(message.originDevice)}` : null,
    `Confianca: ${formatOriginConfidenceLabel(message.originConfidence)}`,
  ].filter(Boolean);

  return parts.join(" / ");
}

function formatOriginDeviceLabel(value: string) {
  if (value === "mobile") return "celular";
  if (value === "web") return "navegador";
  if (value === "desktop") return "computador";
  return value;
}

function formatOriginConfidenceLabel(value: ClientLeadMessage["originConfidence"]) {
  if (value === "high") return "alta";
  if (value === "medium") return "media";
  return "baixa";
}

function HistoryPageControl({ history, label }: { history: ReturnType<typeof useAttendanceHistory>; label: string }) {
  if (!history.enabled) return null;
  return <div className="py-2 text-center text-[12px] text-slate-600">
    {history.error ? <p role="alert" className="mb-2 text-rose-700">{history.error}</p> : null}
    {history.loading ? <span role="status">Carregando histórico…</span> : history.cursor || history.error ? (
      <button className="rounded-full border border-slate-200 bg-white px-4 py-2 font-semibold text-blue-700 shadow-sm" type="button" onClick={() => void history.loadMore()}>{history.error ? "Tentar novamente" : label}</button>
    ) : <span>Início do histórico carregado</span>}
  </div>;
}

function ChatMessages({ messages: liveMessages, leadId, conversationId, leadName, agentName }: {
  messages: ClientLeadMessage[]; leadId?: string | null; conversationId?: string | null; leadName?: string; agentName?: string | null;
}) {
  const history = useAttendanceHistory(leadId ?? null, conversationId ?? null, "messages");
  const messages = mergeConversationMessages(liveMessages, history.messages);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const lastMessageId = messages.at(-1)?.id;
  const previousHeight = useRef(0);
  const previousLastId = useRef<string | undefined>(undefined);

  useEffect(() => {
    const container = topRef.current?.parentElement;
    if (previousLastId.current !== lastMessageId) {
      bottomRef.current?.scrollIntoView({ block: "end" });
    } else if (container && previousHeight.current) {
      container.scrollTop += container.scrollHeight - previousHeight.current;
    }
    previousLastId.current = lastMessageId;
    previousHeight.current = container?.scrollHeight ?? 0;
  }, [lastMessageId, messages.length]);

  const reactions = useMemo(() => collectMessageReactions(messages), [messages]);

  return (
    <div ref={topRef} className="space-y-2">
      <HistoryPageControl history={history} label="Carregar mensagens anteriores" />
      {!messages.length && !history.loading && !history.error ? <EmptyState title="Sem mensagens salvas" detail="As mensagens recebidas e enviadas aparecem aqui." /> : null}
      {messages.map((message) => {
        // Like WhatsApp, a reaction sits under the message it reacts to instead of being a message of its own.
        if (message.reaction && (reactions.attached.has(message.id) || !message.reaction.emoji)) return null;
        const messageReactions = reactions.byMessage.get(providerMessageKey(message.providerMessageId) ?? "") ?? [];
        const isLead = message.author === "lead" || message.direction === "inbound";
        const isAi = message.author === "ai";
        const isHuman = message.author === "human";
        const isSystem = message.author === "system" || message.author === "unknown" || message.direction === "system" || message.direction === "unknown";
        const label = (isLead && leadName) || (isAi && agentName && (!message.authorLabel || message.authorLabel === "Agente IA") ? agentName : message.authorLabel) || (isLead ? "Lead" : isHuman ? "Humano" : isAi ? "Agente IA" : "Sistema");
        const isOutbound = !isSystem && !isLead;
        const isAudio = message.mediaKind === "audio" && !message.deleted;
        const isSticker = message.mediaKind === "sticker" && !message.deleted;
        const emojiOnly = !message.mediaUrl && !message.reaction && isEmojiOnlyText(message.text);
        const quotedLabel = message.quotedMessage
          ? message.quotedMessage.authorLabel
            ?? (message.quotedMessage.direction === "inbound"
              ? "Lead"
              : message.quotedMessage.direction === "outbound"
                ? "Atendimento"
                : "Mensagem citada")
          : null;
        const originLabel = formatMessageOriginBadge(message);
        const bubbleStyle = isSystem
          ? { backgroundColor: "#fff7d6", borderColor: "#f6dc8c", color: "#3b3320" }
          : isOutbound
            ? { backgroundColor: isAi ? "#F1ECFB" : "#E6EDFF", borderColor: "transparent", color: "var(--ch-text, #1F2937)" }
            : { backgroundColor: "var(--ch-surface, #FFFFFF)", borderColor: "var(--ch-border, #DEE4ED)", color: "var(--ch-text, #1F2937)" };

        return (
          <div key={message.id} className={cn("flex", isSystem ? "justify-center" : isOutbound ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "ch-bubble min-w-0 max-w-[86%] rounded-[16px] border px-3.5 py-2 text-[14px] leading-[1.45] [overflow-wrap:anywhere] sm:max-w-[68%]",
                isOutbound ? "rounded-br-[6px]" : !isSystem && "rounded-bl-[6px]",
                isSystem && "max-w-[82%] text-center",
              )}
              style={isSticker ? { ...bubbleStyle, backgroundColor: "transparent", borderColor: "transparent", boxShadow: "none" } : bubbleStyle}
            >
              <div className={cn("mb-0.5 flex items-center justify-between gap-3", isLead && !originLabel && "sr-only")}>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={cn("truncate text-[12px] font-semibold", isAi ? "text-[#6A42B0]" : isOutbound ? "text-[#2F4FBF]" : "opacity-70")}>
                    {isAi && label !== "Agente IA" ? `${label} · IA` : label}
                  </span>
                  {originLabel ? (
                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold",
                        getMessageOriginBadgeClass(message),
                      )}
                      title={formatMessageOriginTitle(message)}
                    >
                      {originLabel}
                    </span>
                  ) : null}
                </span>
              </div>
              {message.quotedMessage ? (
                <div
                  className={cn(
                    "mb-2 overflow-hidden rounded-lg border-l-2 px-2.5 py-2 text-left",
                    isOutbound
                      ? "border-[#3156D3] bg-white/55"
                      : "border-[#3156D3] bg-[#F3F6FD]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-[#2F4FBF]">
                      {quotedLabel}
                    </span>
                    {message.quotedMessage.type && message.quotedMessage.type !== "text" ? (
                      <span className="shrink-0 font-mono text-[11px] uppercase tracking-wide text-slate-500">
                        {message.quotedMessage.type}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[12px] leading-4 text-slate-700">
                    {redactInternalProviderNames(message.quotedMessage.text)}
                  </p>
                </div>
              ) : null}
              {message.deleted ? (
                <p className="italic opacity-60">🚫 Mensagem apagada</p>
              ) : isAudio ? (
                <ChatAudioMessage message={message} isOutbound={isOutbound} />
              ) : (
                <ChatMessageBody message={message} isSticker={isSticker} emojiOnly={emojiOnly} />
              )}
              <span className="ch-bubble-time">
                {message.edited ? "editada · " : null}
                {formatTime(message.occurredAt)}
              </span>
              {messageReactions.length ? (
                <div className={cn("mt-1.5 flex", isOutbound ? "justify-end" : "justify-start")}>
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-1.5 py-0.5 text-[14px] leading-none shadow-sm"
                    title={messageReactions.map((reaction) => `${reaction.author}: ${reaction.emoji}`).join("\n")}
                  >
                    {Array.from(new Set(messageReactions.map((reaction) => reaction.emoji))).join("")}
                    {messageReactions.length > 1 ? <span className="ml-0.5 text-[11px] text-slate-500">{messageReactions.length}</span> : null}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}

type ChatReaction = { emoji: string; author: string };

function providerMessageKey(value: string | null | undefined) {
  return value ? value.split(":").at(-1) ?? value : null;
}

/** Latest reaction of each person per message (an empty one removes it), as WhatsApp shows them. */
function collectMessageReactions(messages: ClientLeadMessage[]) {
  const known = new Set(messages.map((message) => providerMessageKey(message.providerMessageId)).filter(Boolean));
  const latest = new Map<string, Map<string, ChatReaction>>();
  const attached = new Set<string>();

  for (const message of messages) {
    const target = message.reaction?.targetProviderMessageId;
    if (!message.reaction || !target || !known.has(target)) continue;
    attached.add(message.id);
    const author = message.direction === "inbound" ? "Lead" : message.authorLabel || "Atendimento";
    const byAuthor = latest.get(target) ?? new Map<string, ChatReaction>();
    if (message.reaction.emoji) byAuthor.set(`${message.direction}:${author}`, { emoji: message.reaction.emoji, author });
    else byAuthor.delete(`${message.direction}:${author}`);
    latest.set(target, byAuthor);
  }

  const byMessage = new Map<string, ChatReaction[]>();
  for (const [target, byAuthor] of latest) if (byAuthor.size) byMessage.set(target, Array.from(byAuthor.values()));
  return { byMessage, attached };
}

function isEmojiOnlyText(value: string) {
  const text = value.replace(/\s+/g, "");
  return text.length > 0 && text.length <= 16 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\u20e3|[#*0-9])+$/u.test(text) && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text);
}

function ChatMessageBody({ emojiOnly, isSticker, message }: { emojiOnly: boolean; isSticker: boolean; message: ClientLeadMessage }) {
  const caption = message.text ? redactInternalProviderNames(message.text) : "";
  const captionNode = caption ? <p className={cn("whitespace-pre-wrap", message.mediaUrl && "mt-1.5")}><WhatsAppFormatted text={caption} /></p> : null;

  if (message.template) {
    return <ChatTemplateBody messageId={message.id} template={message.template} fallback={caption} />;
  }
  if (message.reaction) {
    return <p className="text-[12px] opacity-75">Reagiu com <span className="text-[16px]">{message.reaction.emoji}</span> a uma mensagem</p>;
  }
  if (message.contact) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-black/[0.04] px-2.5 py-2">
        <Phone className="h-4 w-4 shrink-0 text-[#128C7E]" />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{message.contact.name}</span>
          {message.contact.phone ? <span className="block text-[12px] opacity-70">{message.contact.phone}</span> : null}
        </span>
      </div>
    );
  }
  if (message.location) {
    return (
      <a className="flex items-center gap-2 rounded-lg bg-black/[0.04] px-2.5 py-2 hover:underline" href={`https://www.google.com/maps?q=${message.location.latitude},${message.location.longitude}`} rel="noreferrer" target="_blank">
        <MapPin className="h-4 w-4 shrink-0 text-[#128C7E]" />
        <span>{message.location.name ?? "Localização"}</span>
      </a>
    );
  }
  if (message.mediaUrl && (message.mediaKind === "image" || isSticker)) {
    return <><ChatMediaImage message={message} sticker={isSticker} />{captionNode}</>;
  }
  if (message.mediaUrl && message.mediaKind === "video") {
    return (
      <>
        <video className="max-h-80 w-full min-w-[220px] rounded-lg bg-black" controls preload="metadata" src={message.mediaUrl} />
        {captionNode}
      </>
    );
  }
  if (message.mediaUrl && message.mediaKind === "document") {
    return (
      <>
        <a className="flex items-center gap-2 rounded-lg bg-black/[0.04] px-2.5 py-2 hover:bg-black/[0.07]" href={message.mediaUrl} rel="noreferrer" target="_blank">
          <FileText className="h-5 w-5 shrink-0 text-[#128C7E]" />
          <span className="min-w-0 truncate font-medium">{message.mediaFileName ?? "Documento"}</span>
        </a>
        {captionNode}
      </>
    );
  }
  if (!caption) return <p className="italic opacity-60">Mensagem sem conteúdo para exibir</p>;
  return <p className={cn("whitespace-pre-wrap", emojiOnly && "text-[32px] leading-10")}><WhatsAppFormatted text={caption} /></p>;
}

type ChatTemplate = NonNullable<ClientLeadMessage["template"]>;
type ChatTemplateMedia = NonNullable<ChatTemplate["cards"][number]["media"]>;

function ChatTemplateMediaView({ messageId, media, square }: { messageId: string; media: ChatTemplateMedia; square?: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = `/api/dashboard/attendance/media/${encodeURIComponent(messageId)}?part=${encodeURIComponent(media.part)}`;
  const box = cn("block w-full overflow-hidden rounded-lg bg-black/[0.06]", square ? "aspect-square" : "max-h-80");
  if (media.kind === "video") {
    return failed ? <p className="text-[12px] italic opacity-60">Vídeo indisponível no momento</p>
      : <video className={cn(box, "bg-black")} controls preload="none" poster={media.thumbnail ?? undefined} src={src} onError={() => setFailed(true)} />;
  }
  if (media.kind === "document") {
    return <a className="flex items-center gap-2 rounded-lg bg-black/[0.04] px-2.5 py-2 hover:bg-black/[0.07]" href={src} rel="noreferrer" target="_blank"><FileText className="h-5 w-5 shrink-0 text-[#128C7E]" /><span className="font-medium">Documento</span></a>;
  }
  const image = failed ? media.thumbnail : src;
  if (!image) return <p className="text-[12px] italic opacity-60">Foto indisponível no momento</p>;
  return (
    <a href={failed ? undefined : src} rel="noreferrer" target="_blank" className={box}>
      {/* eslint-disable-next-line @next/next/no-img-element -- private per-message media served by our proxy */}
      <img alt="" src={image} loading="lazy" onError={() => setFailed(true)} className={cn("h-full w-full", square ? "object-cover" : "object-contain")}
        style={media.thumbnail && !failed ? { backgroundImage: `url(${media.thumbnail})`, backgroundSize: "cover" } : undefined} />
    </a>
  );
}

function ChatTemplateButtons({ buttons }: { buttons: ChatTemplate["buttons"] }) {
  if (!buttons.length) return null;
  return (
    <div className="mt-1.5 grid divide-y divide-black/10 border-t border-black/10">
      {buttons.map((button, index) => (
        <span key={`${button.text}-${index}`} className="flex items-center justify-center gap-1.5 py-1.5 text-[13px] font-medium text-[#027EB5]">
          {button.kind === "url" ? <ExternalLink className="h-3.5 w-3.5" /> : button.kind === "call" ? <Phone className="h-3.5 w-3.5" /> : <CornerUpLeft className="h-3.5 w-3.5" />}
          {button.text}
        </span>
      ))}
    </div>
  );
}

/** Template and carousel exactly as WhatsApp shows them: header, text, footer, buttons and swipeable cards. */
function ChatTemplateBody({ messageId, template, fallback }: { messageId: string; template: ChatTemplate; fallback: string }) {
  const header = template.header;
  return (
    <div className="grid gap-1.5">
      {header && header.kind === "text" ? <p className="font-semibold">{header.text}</p> : header ? <ChatTemplateMediaView messageId={messageId} media={header} /> : null}
      {template.body || (!template.cards.length && fallback) ? <p className="whitespace-pre-wrap"><WhatsAppFormatted text={template.body || fallback} /></p> : null}
      {template.footer ? <p className="text-[12px] opacity-60">{template.footer}</p> : null}
      <ChatTemplateButtons buttons={template.buttons} />
      {template.cards.length ? (
        <div className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1">
          {template.cards.map((card, index) => (
            <div key={index} className="w-[220px] shrink-0 snap-start rounded-lg border border-black/10 bg-white p-1.5">
              {card.media ? <ChatTemplateMediaView messageId={messageId} media={card.media} square /> : null}
              {card.body ? <p className="mt-1.5 whitespace-pre-wrap px-1 text-[13px]"><WhatsAppFormatted text={card.body} /></p> : null}
              <ChatTemplateButtons buttons={card.buttons} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ChatMediaImage({ message, sticker }: { message: ClientLeadMessage; sticker: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!message.mediaUrl || failed) {
    return <p className="text-[12px] italic opacity-60">{sticker ? "Figurinha" : "Foto"} indisponível no momento</p>;
  }
  return (
    <a href={message.mediaUrl} rel="noreferrer" target="_blank" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element -- private per-message media served by our proxy */}
      <img
        alt={sticker ? "Figurinha" : "Foto enviada na conversa"}
        className={sticker ? "h-32 w-32 object-contain" : "max-h-80 w-full min-w-[180px] rounded-lg object-cover"}
        loading="lazy"
        onError={() => setFailed(true)}
        src={message.mediaUrl}
      />
    </a>
  );
}

function ChatAudioMessage({ isOutbound, message }: { isOutbound: boolean; message: ClientLeadMessage }) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const transcript = isGenericMediaPlaceholder(message.text)
    ? null
    : redactInternalProviderNames(readHumanMessageText(message.text) ?? "");
  const audioLabel = isOutbound
    ? "Áudio do atendimento"
    : "Áudio do lead";

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "rounded-xl border px-2.5 py-2",
          isOutbound ? "border-[#9bdc91] bg-white/45" : "border-slate-200 bg-slate-50/90",
        )}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wide text-[#128C7E]">
            <PlayCircle className="h-3.5 w-3.5" />
            {audioLabel}
          </span>
          {message.mediaMimeType ? (
            <span className="shrink-0 font-mono text-[11px] uppercase tracking-wide text-slate-500">
              {formatAudioMimeLabel(message.mediaMimeType)}
            </span>
          ) : null}
        </div>
        {message.mediaUrl ? (
          <audio
            key={attempt}
            className="h-9 w-full min-w-0 max-w-full"
            controls
            aria-label={audioLabel}
            onError={() => setFailed(true)}
            preload="none"
            src={message.mediaUrl}
          />
        ) : (
          <p className="text-[12px] font-medium text-slate-600">Áudio indisponível para reprodução.</p>
        )}
      </div>
      {failed && <p role="status" className="text-xs text-slate-600">Não foi possível carregar este áudio. <button type="button" className="font-semibold underline" onClick={() => {setFailed(false);setAttempt(value => value + 1);}}>Tentar novamente</button></p>}
      {transcript ? <div
        className={cn(
          "rounded-xl border-l-2 px-2.5 py-2",
          isOutbound ? "border-[#25D366] bg-white/45" : "border-[#25D366] bg-[#f0fdf4]",
        )}
      >
        <span className="font-mono text-[11px] font-bold uppercase tracking-wide text-[#128C7E]">
          Transcrição
        </span>
        <p className="mt-1 whitespace-pre-wrap text-[12px] leading-4 text-slate-700 [overflow-wrap:anywhere]">
          {transcript}
        </p>
      </div> : <p className="text-xs text-slate-500">Sem transcrição disponível.</p>}
    </div>
  );
}

function MiniChat({ lead, messages }: { lead: ClientLeadRecord; messages: ClientLeadMessage[] }) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Ultimas mensagens</p>
        <span className="text-[11px] text-slate-500">{lead.conversation.status ?? "sem status"}</span>
      </div>
      <ChatMessages messages={messages} />
    </div>
  );
}

function LeadSideFile({
  checkoutRecords,
  className,
  lead,
  onDetails,
}: {
  checkoutRecords?: LeadCheckoutRecord[];
  className?: string;
  lead: ClientLeadRecord;
  onDetails: () => void;
}) {
  return (
    <aside className={cn("space-y-3", className)}>
      <InfoPanel title="Resumo" text={lead.summary} />
      <LeadQualificationSnapshot lead={lead} />
      <LeadTechnicalFile lead={lead} />
      {checkoutRecords?.length ? <LeadCheckoutMiniList records={checkoutRecords} /> : null}
      <button
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-white transition hover:bg-blue-700"
        onClick={onDetails}
        type="button"
      >
        Abrir arquivo do lead
        <ExternalLink className="h-3.5 w-3.5" />
      </button>
    </aside>
  );
}

function LeadQualificationSnapshot({ lead }: { lead: ClientLeadRecord }) {
  const temperature = getTemperatureMeta(lead.qualification.temperature);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-widest text-blue-700">Qualificacao</p>
        <span className={cn("rounded-lg border px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-wide", temperature.className)}>
          {temperature.label}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <InfoMini label="Score" value={`${lead.score}/100`} />
        <InfoMini label="Status" value={statusMeta[lead.status].label} />
      </div>
      <p className="mt-3 text-[12px] font-semibold leading-5 text-slate-950">
        {lead.qualification.nextBestAction ?? "Continuar qualificando o lead."}
      </p>
    </div>
  );
}

function buildLeadCheckoutRecordMap(
  leads: (Pick<ClientLeadRecord, "id" | "phone"> & { leadFile: { conversations: { id: string | null }[] } })[],
  orders: ClientSalesCatalogOrder[],
  paymentSessions: ClientSalesCatalogPaymentSession[],
) {
  const recordsByLead = new Map<string, LeadCheckoutRecord[]>();
  const leadIds = new Set(leads.map((lead) => lead.id));
  const phoneLeadIds = new Map<string, Set<string>>();
  const conversationLeadIds = new Map<string, string>();
  const sessionsByOrder = new Map<string, ClientSalesCatalogPaymentSession[]>();

  for (const lead of leads) {
    for (const key of getLeadCheckoutPhoneKeys(lead.phone)) {
      const current = phoneLeadIds.get(key) ?? new Set<string>();
      current.add(lead.id);
      phoneLeadIds.set(key, current);
    }

    for (const conversation of lead.leadFile.conversations) {
      if (conversation.id) {
        conversationLeadIds.set(conversation.id, lead.id);
      }
    }
  }

  for (const session of paymentSessions) {
    const current = sessionsByOrder.get(session.orderId) ?? [];
    current.push(session);
    sessionsByOrder.set(session.orderId, current);
  }

  for (const order of orders) {
    const matchedLeadIds = new Set<string>();

    if (order.leadId && leadIds.has(order.leadId)) {
      matchedLeadIds.add(order.leadId);
    }

    if (order.conversationId) {
      const leadId = conversationLeadIds.get(order.conversationId);
      if (leadId) matchedLeadIds.add(leadId);
    }

    for (const key of getLeadCheckoutPhoneKeys(order.customerPhone)) {
      for (const leadId of phoneLeadIds.get(key) ?? []) {
        matchedLeadIds.add(leadId);
      }
    }

    if (!matchedLeadIds.size) {
      continue;
    }

    const sessions = (sessionsByOrder.get(order.id) ?? [])
      .sort((a, b) => toLeadCheckoutTimestamp(b.updatedAt ?? b.createdAt) - toLeadCheckoutTimestamp(a.updatedAt ?? a.createdAt));
    const paymentSession = order.latestPaymentSessionId
      ? sessions.find((session) => session.id === order.latestPaymentSessionId) ?? sessions[0] ?? null
      : sessions[0] ?? null;
    const status = resolveSalesCatalogCheckoutStatus({
      abandonedAfterMinutes: defaultSalesCatalogAbandonedCheckoutMinutes,
      order,
      paymentSession,
    });
    const latestAt = pickLeadCheckoutLatestDate([
      paymentSession?.paidAt,
      paymentSession?.updatedAt,
      paymentSession?.createdAt,
      order.updatedAt,
      order.createdAt,
    ]);
    const totalCents = parseCurrencyInputToCents(order.total ?? paymentSession?.amount ?? "0");
    const record: LeadCheckoutRecord = {
      checkoutUrl: paymentSession?.checkoutUrl ?? null,
      id: `${order.id}-${paymentSession?.id ?? "pedido"}`,
      itemSummary: formatLeadCheckoutItems(order),
      latestAt,
      order,
      paymentSession,
      status,
      totalCents,
    };

    for (const leadId of matchedLeadIds) {
      const current = recordsByLead.get(leadId) ?? [];
      current.push(record);
      recordsByLead.set(leadId, current);
    }
  }

  for (const [leadId, records] of recordsByLead) {
    recordsByLead.set(
      leadId,
      records.sort((a, b) => toLeadCheckoutTimestamp(b.latestAt) - toLeadCheckoutTimestamp(a.latestAt)),
    );
  }

  return recordsByLead;
}

function buildLeadCheckoutSummary(records: LeadCheckoutRecord[]) {
  const summary = {
    open: { count: 0, totalCents: 0 },
    paid: { count: 0, totalCents: 0 },
    problem: { count: 0, totalCents: 0 },
  };

  for (const record of records) {
    const bucket = record.status.stage === "paid"
      ? summary.paid
      : record.status.stage === "pending" || record.status.stage === "abandoned"
        ? summary.open
        : summary.problem;

    bucket.count += 1;
    bucket.totalCents += record.totalCents;
  }

  return summary;
}

function formatLeadCheckoutItems(order: ClientSalesCatalogOrder) {
  if (!order.items.length) {
    return "Pedido sem itens vinculados";
  }

  return order.items
    .slice(0, 3)
    .map((item) => `${item.quantity}x ${item.title}`)
    .join(", ");
}

function getLeadCheckoutStageTone(stage: SalesCatalogCheckoutStage): LeadTone {
  if (stage === "paid") return "green";
  if (stage === "pending") return "cyan";
  if (stage === "abandoned") return "amber";
  if (stage === "refunded") return "violet";
  return "rose";
}

function getLeadCheckoutPhoneKeys(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";
  const keys = new Set<string>();

  if (!digits) return keys;

  keys.add(digits);

  if (digits.length > 11) {
    keys.add(digits.slice(-11));
  }

  if (digits.length === 11 && !digits.startsWith("55")) {
    keys.add(`55${digits}`);
  }

  return keys;
}

function pickLeadCheckoutLatestDate(values: Array<string | null | undefined>) {
  return values
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => toLeadCheckoutTimestamp(b) - toLeadCheckoutTimestamp(a))[0] ?? null;
}

function toLeadCheckoutTimestamp(value: string | null | undefined) {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
      <Archive className="h-8 w-8 text-slate-400" />
      <p className="mt-3 text-[14px] font-semibold text-slate-950">{title}</p>
      <p className="mt-1 max-w-[420px] text-[12px] leading-5 text-slate-500">{detail}</p>
    </div>
  );
}

function getHeaderCopy(mode: ConsoleMode) {
  if (mode === "atendimento") {
    return {
      eyebrow: "WhatsApp / Leads / CRM",
      title: "Central de Atendimento",
      description: "Acompanhe conversas ao vivo, assuma atendimentos e controle o CRM do lead em uma única tela.",
    };
  }

  if (mode === "conversas") {
    return {
      eyebrow: "Atendimento / Multicanal",
      title: "Conversas",
      description: "Acompanhe o histórico dos leads e revise respostas sociais pendentes.",
    };
  }

  if (mode === "crm") {
    return {
      eyebrow: "Comercial / CRM",
      title: "CRM de leads",
      description: "Veja qualificacao, status, atividades e histórico de cada lead.",
    };
  }

  return {
    eyebrow: "Comercial / Leads",
    title: "Leads",
    description: "Consulte todos os leads capturados pelo WhatsApp e pelos links rastreados.",
  };
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(new Date(value));
}

function formatTime(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatCurrencyCents(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    currency: "BRL",
    style: "currency",
  }).format(value / 100);
}

function parseCurrencyInputToCents(value: string) {
  const cleaned = value.replace(/[^\d,.-]/g, "");
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  const decimalSeparator = lastComma > lastDot ? "," : lastDot > lastComma ? "." : null;
  let normalized = cleaned;

  if (decimalSeparator) {
    const separatorIndex = decimalSeparator === "," ? lastComma : lastDot;
    const integerPart = cleaned.slice(0, separatorIndex).replace(/[^\d-]/g, "");
    const decimalPart = cleaned.slice(separatorIndex + 1).replace(/\D/g, "");
    normalized = decimalPart.length <= 2 && decimalPart.length > 0
      ? `${integerPart}.${decimalPart}`
      : cleaned.replace(/[^\d-]/g, "");
  } else {
    normalized = cleaned.replace(/[^\d-]/g, "");
  }

  const parsed = Number.parseFloat(normalized);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }

  return Math.round(parsed * 100);
}

function buildAttendanceCatalogProducts(items: ClientSalesCatalogItem[], companyId: string | null): AttendanceQuickProduct[] {
  if (!companyId) {
    return [];
  }

  return items
    .filter((item) => item.companyId === companyId && item.status === "active")
    .map((item) => ({
      category: item.category ?? "Catalogo",
      companyId: item.companyId,
      description: item.description.trim() || item.highlightLabel || item.tag || "Produto cadastrado no catálogo.",
      id: item.id,
      name: item.title,
      priceCents: getSalesCatalogItemPriceCents(item),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function getSalesCatalogItemPriceCents(item: ClientSalesCatalogItem) {
  const sku = item.skus.find((entry) => entry.status === "active") ?? item.skus[0] ?? null;
  const candidates = [
    item.offer.salePrice,
    item.price,
    sku?.salePrice,
    sku?.price,
  ];

  for (const candidate of candidates) {
    const cents = parseCurrencyInputToCents(candidate ?? "");

    if (cents > 0) {
      return cents;
    }
  }

  return 0;
}

function buildLeadCartSummary(lead: Pick<ClientLeadRecord, "name">, items: AttendanceCartItem[]) {
  const totalCents = items.reduce((total, item) => total + (item.unitPriceCents * item.quantity), 0);
  const lines = [
    `${lead.name}, deixei seu pedido montado aqui:`,
    "",
    ...items.map((item, index) => (
      `${index + 1}. ${item.quantity}x ${item.name} - ${formatCurrencyCents(item.unitPriceCents * item.quantity)}`
    )),
    "",
    `Total: ${formatCurrencyCents(totalCents)}`,
    "",
    "Posso seguir com esse pedido e gerar o pagamento para você?",
  ];

  return lines.join("\n");
}

function buildLeadCheckoutMessage(lead: Pick<ClientLeadRecord, "name">, items: AttendanceCartItem[], checkoutUrl: string) {
  const totalCents = items.reduce((total, item) => total + (item.unitPriceCents * item.quantity), 0);
  const lines = [
    `${lead.name}, gerei o pagamento seguro do seu pedido:`,
    "",
    ...items.map((item, index) => (
      `${index + 1}. ${item.quantity}x ${item.name} - ${formatCurrencyCents(item.unitPriceCents * item.quantity)}`
    )),
    "",
    `Total: ${formatCurrencyCents(totalCents)}`,
    "",
    `Finalizar pagamento: ${checkoutUrl}`,
    "",
    "Assim que o pagamento for confirmado, seguimos com o pedido por aqui.",
  ];

  return lines.join("\n");
}

function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatApprovalReason(value: string) {
  switch (value) {
    case "public_social_surface":
      return "comentario público";
    case "channel_requires_human_approval":
      return "aprovacao do canal";
    case "channel_auto_reply_disabled":
      return "auto resposta off";
    case "agent_requires_human_approval":
      return "aprovacao do agente";
    default:
      return value.replace(/_/g, " ");
  }
}

function getDispatchStatusTone(status: ClientSocialDispatchStatus): "green" | "cyan" | "amber" | "rose" | "zinc" {
  switch (status) {
    case "sent":
      return "green";
    case "sending":
      return "cyan";
    case "pending_adapter":
    case "blocked":
      return "amber";
    case "failed":
      return "rose";
    case "rejected":
    case "unknown":
      return "zinc";
  }
}

function formatDispatchTarget(value: string) {
  switch (value) {
    case "direct_message":
      return "direct";
    case "private_comment_reply":
      return "private reply";
    case "public_comment_reply":
      return "comentario";
    default:
      return value.replace(/_/g, " ");
  }
}

function formatDispatchAuditType(value: string) {
  switch (value) {
    case "dispatch_queued":
      return "fila criada";
    case "dispatch_started":
      return "envio iniciado";
    case "dispatch_sent":
      return "confirmado";
    case "dispatch_failed":
      return "falhou";
    case "dispatch_blocked":
      return "bloqueado";
    case "dispatch_enqueue_failed":
      return "fila falhou";
    case "manual_retry_requested":
      return "retry manual";
    default:
      return value.replace(/_/g, " ");
  }
}
