"use client";
import { OfficeAgentsPanel } from "./office-agents-panel";
import { officeAvatar, type OfficeAvatar } from "@/lib/client-os/office";
import { QuestionVerificationPicker, UnlinkedVerifications, useAgentVerifications, type AgentVerificationsState } from "./agent-question-verifications";
import { AgentVoiceControls } from "./agent-voice-controls";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AttendanceChannelIconMark } from "./attendance-channel-icon";
import { ChannelName } from "./social-send-authorization";
import { AgentChannelSelector } from "./agent-channel-selector";
import { ActivitySelect } from "./activity-select";
import { cloneLessonKindLabels, cloneLessonTriggerLabels } from "@/lib/whatsapp/clone-lessons";
import { applyActivityCloneProfile, applyActivityQualification, applyActivitySetup, createActivityCloneProfile } from "@/lib/whatsapp/activity-setup";

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PanelTabs } from "./panel-tabs";
import { iconTones, type IconTone } from "@/lib/ui/icon-tones";
import Image from "next/image";
import Link from "next/link";
import {
  AudioLines,
  Bell,
  ListChecks,
  Target,
  CheckCheck,
  Headset,
  HeartHandshake,
  MessagesSquare,
  MessageSquareText,
  Mic,
  Palette,
  Pause,
  Play,
  Quote,
  Radio,
  SmilePlus,
  Sparkles,
  Store,
  Bot,
  Brain,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  CircleHelp,
  Coffee,
  Copy,
  Clock3,
  Eye,
  FileText,
  Forward,
  Globe2,
  ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  MessageCircle,
  MessageSquare,
  PenLine,
  PlugZap,
  Power,
  Plus,
  QrCode,
  RefreshCcw,
  Save,
  Repeat,
  Send,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Smile,
  Sticker,
  Timer,
  Trash2,
  type LucideIcon,
  UserRound,
  Video,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { NeonBadge, Panel, SectionHeader } from "./panel-primitives";
import { InfinityLoader } from "./infinity-loader";
import { useConnectyShellNotifications, type ConnectyShellNotification } from "./connecty-shell";
import {
  AgentResponsiblesEditor,
  createResponsibleHumanDraft,
  firstResponsibleHumanPayload,
  isResponsibleHumansDraftComplete,
  responsibleHumansToPayload,
  summarizeResponsibleHumans,
  toResponsibleHumanDrafts,
  type AgentResponsibleHumanInput,
  type ResponsibleHumanDraft,
} from "./agent-responsibles-editor";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  defaultWhatsappBehaviorConfig,
  defaultWhatsappCloneMemory,
  defaultWhatsappCloneProfile,
  normalizeWhatsappCloneMemory,
  normalizeWhatsappCloneProfile,
  normalizeWhatsappBehaviorSettings,
  type WhatsappBehaviorConfig,
  type WhatsappCloneMemory,
  type WhatsappCloneProfile,
  type WhatsappPresenceMode,
  type WhatsappQuoteReplyMode,
  type WhatsappAiDisclosureMode,
  type WhatsappRapportMode,
  type WhatsappResponseMode,
} from "@/lib/whatsapp/agent-behavior";
import type { OrganizationLocation } from "@/lib/company-locations/shared";
import {
  agentPromptTemplates,
  buildAgentPromptFromTemplate,
  createActivityPromptConfig,
  switchActivityPromptConfig,
  defaultAgentPromptTemplateId,
  isAgentPromptBuilderConfigEqual,
  normalizeAgentPromptBuilderConfig,
  type AgentPromptBuilderConfig,
  type AgentPromptTemplateId,
} from "@/lib/whatsapp/agent-prompt-templates";
import { professionalRegisters } from "@/lib/whatsapp/activity-profile";
import { activityPresetVersion } from "@/lib/whatsapp/activity-presets";
import { getAgentEditorValidationError } from "@/lib/whatsapp/agent-editor-validation";
import {
  defaultLeadQualificationConfig,
  qualificationOptions,
  isLeadQualificationConfigEqual,
  normalizeLeadQualificationConfig,
  type LeadQualificationConfig,
  type LeadQualificationQuestion,
} from "@/lib/leads/qualification";
import type { CloneHumanizationMetric } from "@/lib/whatsapp/clone-humanization";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import {
  defaultAgentChannelConfig,
  normalizeAgentChannelConfig,
  type AgentChannelConfig,
} from "@/lib/agents/multichannel";
import type { PlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";
import {
  metaFeatureComingSoonMessage,
  metaFeatureComingSoonTitle,
  metaFeatureLaunchPaused,
} from "@/lib/meta/launch-status";
import { cn } from "@/lib/utils";

type WhatsappStatus = "draft" | "qr_pending" | "connected" | "disconnected" | "blocked" | "error" | "archived";
type ConnectionMode = "qr" | "phone";
type ConnectionFinalStatus = "pending" | "success" | "passkey_blocked" | "qr_timeout" | "disconnected" | "provider_error" | "reset" | "unknown";
type AgentAutomationRoleKey = "signup_whatsapp_verification" | "trial_welcome" | "trial_conversion";
type AgentAutomationRoles = Record<AgentAutomationRoleKey, boolean>;
type ConnectionEventType =
  | "connect_requested"
  | "connect_response"
  | "qr_received"
  | "qr_updated"
  | "pair_code_received"
  | "pair_code_updated"
  | "status_poll"
  | "status_connected"
  | "status_disconnected"
  | "passkey_blocked"
  | "timeout"
  | "provider_error"
  | "reset_requested";

type ConnectionDiagnosticEvent = {
  type: ConnectionEventType;
  at: string;
  providerStatus: number | null;
  status: string | null;
  connected: boolean | null;
  loggedIn: boolean | null;
  hasQrCode: boolean;
  qrCodeLength: number | null;
  hasPairCode: boolean;
  pairCodeLength: number | null;
  lastDisconnectReason: string | null;
  message: string | null;
};

type ConnectionAttemptDiagnostic = {
  id: string;
  mode: ConnectionMode;
  phonePreview: string | null;
  startedAt: string;
  updatedAt: string;
  finishedAt: string | null;
  finalStatus: ConnectionFinalStatus;
  finalReason: string | null;
  lastDisconnectReason: string | null;
  qrReceivedCount: number;
  pairCodeReceivedCount: number;
  statusPollCount: number;
  scanDetected: boolean | null;
  events: ConnectionDiagnosticEvent[];
};

type ConnectionDiagnostics = {
  activeAttemptId: string | null;
  latestAttempt: ConnectionAttemptDiagnostic | null;
  attempts: ConnectionAttemptDiagnostic[];
};

type MigrationCredentialKind = "serverUrl" | "instanceToken";

const PASSKEY_CONNECTION_HELP_TEXT =
  "Esta conta pediu uma verificação extra por chave de acesso. Esse tipo de verificação ainda não pode ser concluído diretamente pelo QR Code do painel.";
const PASSKEY_CONNECTION_ASSISTED_TEXT =
  "Se o reset não resolver, será necessário usar uma conexão assistida por migração de sessão.";
const PASSKEY_CONNECTION_REASON_TEXT =
  "Conta pediu verificação por chave de acesso durante a leitura do QR.";
const PASSKEY_MIGRATION_EXTENSION_URL =
  "https://chromewebstore.google.com/detail/cdjfbjfolpeenlmanmkoglhhcjfgcbpp";
type RuntimeAlert = {
  id: string;
  kind: "internal_instance_block";
  tone: "warning";
  title: string;
  message: string;
  runId: string;
  conversationId: string | null;
  whatsappInstanceId: string | null;
  providerChatId: string | null;
  phoneNumber: string | null;
  occurredAt: string | null;
  inputPreview: string | null;
  outputSummary: string | null;
};

type ClientCompany = {
  id: string;
  name: string;
  slug: string | null;
  planCode: string;
  status: string;
  role: string;
  createdAt: string | null;
};

type ClientWhatsappAgent = {
  officeAvatar?: OfficeAvatar;
  id: string;
  companyId: string;
  companyName: string;
  sectorCode: string;
  sectorName: string;
  agentCode: string;
  name: string;
  avatarUrl: string | null;
  avatarAlt: string | null;
  whatsappStatus: string | null;
  personaName: string;
  roleTitle: string;
  description: string | null;
  prompt: string;
  promptTemplateConfig?: AgentPromptBuilderConfig;
  responsibleHuman?: AgentResponsibleHumanInput;
  responsibleHumans?: AgentResponsibleHumanInput[];
  status: string;
  autonomyLevel: number;
  updatedAt: string | null;
  createdAt: string | null;
};

type WhatsappState = {
  defaultResponsible?: { name: string; phone: string };
  companies: ClientCompany[];
  agents?: ClientWhatsappAgent[];
  selectedCompanyId: string | null;
  selectedAgentId: string | null;
  instance: {
    id: string;
    provider: "uazapi";
    status: WhatsappStatus;
    phoneNumber: string | null;
    displayName: string | null;
    profileImageUrl: string | null;
    connectedAt: string | null;
    disconnectedAt: string | null;
    lastSyncedAt: string | null;
    lastHeartbeatAt: string | null;
    lastMessageAt: string | null;
    tokenReady: boolean;
    connectionDiagnostics: ConnectionDiagnostics;
  } | null;
  agent: {
    id: string;
    companyId?: string;
    sectorCode?: string | null;
    sectorName?: string | null;
    name: string;
    internalName?: string;
    avatarUrl: string | null;
    avatarAlt: string | null;
    roleTitle?: string | null;
    description?: string | null;
    status?: string | null;
    prompt: string;
    promptPreview: string;
    promptTemplateConfig?: AgentPromptBuilderConfig;
    responsibleHuman?: ClientWhatsappAgent["responsibleHuman"];
    responsibleHumans?: AgentResponsibleHumanInput[];
    cloneProfile?: WhatsappCloneProfile;
    cloneMemory?: WhatsappCloneMemory;
    cloneProfileImport?: CloneProfileImportStatus;
    qualification?: LeadQualificationConfig;
    channelConfig?: AgentChannelConfig;
    automationRoles?: AgentAutomationRoles;
    updatedAt: string | null;
  } | null;
  globalSettings: {
    prompt: string;
    promptPreview: string;
    updatedAt: string | null;
  };
  behavior: WhatsappBehaviorConfig;
  audio: {
    configured: boolean;
    defaultVoiceId: string | null;
    defaultModelId: string | null;
    outputFormat: string | null;
    voices: AudioVoiceOption[];
    errorMessage: string | null;
  };
  knowledge: {
    files: KnowledgeFile[];
  };
  linkButtons: TrackedLinkButton[];
  companyLocations?: OrganizationLocation[];
  salesCatalog: ClientSalesCatalogItem[];
  cloneTest?: CloneRealTestSummary;
  learningHistory?: Array<{ day: string; count: number }>;
  runtimeAlerts: RuntimeAlert[];
  capability: {
    canConnect: boolean;
    schemaReady: boolean;
    message: string | null;
    metaSocialChannels: PlanFeatureEntitlement;
  };
};

type KnowledgeFile = {
  id: string;
  title: string;
  fileName: string;
  contentType: string | null;
  size: number | null;
  storageUrl: string | null;
  createdAt: string | null;
};

type TrackedLinkButton = {
  id: string;
  label: string;
  url: string;
  tag: string;
  trackingUrl: string;
  clicks: number;
  createdAt: string | null;
};

type CloneRealTestEvent = {
  id: string;
  title: string;
  summary: string;
  score: number | null;
  humanizationScore: number | null;
  humanizationMetrics: CloneHumanizationMetric[];
  reviewFlags: string[];
  outboundMessages: number;
  outboundModes: string[];
  linkCount: number;
  usedSharedCompanyContext: boolean;
  cloneProfileEnabled: boolean;
  createdAt: string | null;
};

type CloneRealTestSummary = {
  total: number;
  averageScore: number | null;
  lastScore: number | null;
  reviewCount: number;
  lastEventAt: string | null;
  events: CloneRealTestEvent[];
};

type AudioVoiceOption = {
  voiceId: string;
  name: string;
  source: "platform" | "customer" | "elevenlabs" | "library" | "gemini";
  previewUrl: string | null;
  category: string | null;
  status: string | null;
  publicOwnerId: string | null;
  language: string | null;
  accent: string | null;
  gender: string | null;
  useCase: string | null;
  defaultForAgents: boolean;
  isDefault: boolean;
};

type CloneProfileImportStatus = {
  status: "idle" | "queued" | "running" | "succeeded" | "failed";
  source: "uazapi_history";
  requestedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  requestedBy: string | null;
  sampledChats: number;
  sampledMessages: number;
  outboundSamples: number;
  error: string | null;
};

type ActionResponse = {
  state: WhatsappState;
  notice?: {
    tone: "success" | "warning" | "error";
    message: string;
  };
  qrCode?: string | null;
  pairCode?: string | null;
  error?: string;
};

type MigrationCredentialResponse = {
  value?: string;
  notice?: Notice;
  error?: string;
};

type Notice = {
  tone: "success" | "warning" | "error";
  message: string;
};

type ControlTone = "cyan" | "emerald" | "sky" | "violet" | "amber" | "rose" | "fuchsia" | "slate";

/** Fusos do Brasil com nomes que o cliente reconhece. */
const brazilTimezoneOptions: Array<[string, string]> = [
  ["America/Sao_Paulo", "Brasília (SP, RJ, MG, Sul, GO, DF)"],
  ["America/Bahia", "Bahia"],
  ["America/Fortaleza", "Nordeste (CE, RN, PB, PI, MA)"],
  ["America/Recife", "Pernambuco"],
  ["America/Maceio", "Alagoas e Sergipe"],
  ["America/Belem", "Pará e Amapá"],
  ["America/Araguaina", "Tocantins"],
  ["America/Cuiaba", "Mato Grosso"],
  ["America/Campo_Grande", "Mato Grosso do Sul"],
  ["America/Manaus", "Amazonas"],
  ["America/Porto_Velho", "Rondônia"],
  ["America/Boa_Vista", "Roraima"],
  ["America/Rio_Branco", "Acre"],
  ["America/Noronha", "Fernando de Noronha"],
];

/** "empresa" é feminino e "setor" é masculino: escolhe o artigo certo. */
function entityWith(variant: { entitySingular: string }, masculine: string, feminine: string) {
  return `${variant.entitySingular === "empresa" ? feminine : masculine} ${variant.entitySingular}`;
}

export type WhatsappConsoleTab = "connection" | "prompt" | "qualification" | "behavior" | "channels" | "files";

type WhatsappConsoleVariant = {
  entityIdKey: "companyId" | "sectorId";
  entitySingular: string;
  entityPlural: string;
  entityPromptToken: string;
  entityPromptLabel: string;
  entityPromptDescription: string;
  sectionEyebrow: string;
  missingEntityTitle: string;
  missingEntityDescription: string;
  missingEntityHref: string;
  missingEntityAction: string;
  agentGateEyebrow: string;
  agentGateTitle: string;
  agentGateDescription: string;
  agentGateSelectedLabel: string;
  agentGateSelectLabel: string;
  agentGateSideDescription: string;
  agentRoleTitle: string;
  noAgentPrompt: string;
  headerDescriptions: {
    missingEntity: string;
    needsAgent: string;
    ready: string;
  };
  endpoints: {
    state: string;
    action: string;
    createAgent: string;
    knowledge: string;
    links: string;
    channels: string;
    voices: string;
    promptAssistant?: string;
  };
  connectionEnabled: boolean;
  connectionDisabledReason?: string;
  voiceCloneEnabled: boolean;
  hiddenTabs?: WhatsappConsoleTab[];
};

type VoiceCloneResponse = {
  audio?: WhatsappState["audio"];
  voice?: {
    voiceId: string;
    name: string;
    status: string;
    requiresVerification: boolean;
  };
  notice?: Notice;
  error?: string;
};

const agentPromptMaxLength = 8000;

function normalizeEditableAgentName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

const clientWhatsappConsoleVariant = {
  entityIdKey: "companyId",
  entitySingular: "empresa",
  entityPlural: "empresas",
  entityPromptToken: "{{empresa}}",
  entityPromptLabel: "Empresa",
  entityPromptDescription: "Usa o nome da empresa cadastrada no painel.",
  sectionEyebrow: "Agentes / WhatsApp comercial",
  missingEntityTitle: "Cadastre uma empresa primeiro",
  missingEntityDescription: "O agente precisa estar vinculado a uma empresa para atender os leads certos.",
  missingEntityHref: "/dashboard/empresa",
  missingEntityAction: "Cadastrar empresa",
  agentGateEyebrow: "empresa / agente",
  agentGateTitle: "Nenhum agente criado",
  agentGateDescription: "Escolha qual empresa este agente vai atender antes de liberar conexão, prompt e comportamento.",
  agentGateSelectedLabel: "Empresa selecionada",
  agentGateSelectLabel: "Empresa",
  agentGateSideDescription: "Depois que o agente for criado, esta tela abre os controles de WhatsApp.",
  agentRoleTitle: "Agente de WhatsApp",
  noAgentPrompt: "Crie o agente para liberar prompt, conexão e comportamento.",
  headerDescriptions: {
    missingEntity: "Cadastre uma empresa antes de configurar WhatsApp e agentes.",
    needsAgent: "Escolha uma empresa cadastrada e crie o agente que vai atender os leads.",
    ready: "Defina como o agente atende no WhatsApp, no Instagram Direct e no Messenger. Escolha os canais em Editar agente.",
  },
  endpoints: {
    state: "/api/dashboard/whatsapp",
    action: "/api/dashboard/whatsapp",
    createAgent: "/api/dashboard/agents",
    knowledge: "/api/dashboard/knowledge",
    links: "/api/dashboard/whatsapp/links",
    channels: "/api/dashboard/whatsapp/channels",
    voices: "/api/dashboard/voices",
    promptAssistant: "/api/dashboard/whatsapp/prompt-assistant",
  },
  connectionEnabled: true,
  voiceCloneEnabled: true,
} satisfies WhatsappConsoleVariant;

export const adminWhatsappConsoleVariant = {
  entityIdKey: "sectorId",
  entitySingular: "setor",
  entityPlural: "setores",
  entityPromptToken: "{{setor}}",
  entityPromptLabel: "Setor",
  entityPromptDescription: "Usa o nome do setor interno cadastrado no Admin OS.",
  sectionEyebrow: "Admin OS / WhatsApp interno",
  missingEntityTitle: "Cadastre um setor primeiro",
  missingEntityDescription: "O agente interno da ConnectyHub precisa estar vinculado a um setor, do mesmo jeito que o agente do cliente fica vinculado a uma empresa.",
  missingEntityHref: "/admin/setores",
  missingEntityAction: "Cadastrar setor",
  agentGateEyebrow: "setor / agente",
  agentGateTitle: "Nenhum agente interno criado",
  agentGateDescription: "Escolha qual setor da ConnectyHub este agente vai atender antes de liberar prompt, arquivos, links, voz e comportamento.",
  agentGateSelectedLabel: "Setor selecionado",
  agentGateSelectLabel: "Setor",
  agentGateSideDescription: "Depois que o agente for criado, esta tela abre os mesmos controles do WhatsApp do painel do usuário.",
  agentRoleTitle: "Agente WhatsApp da ConnectyHub",
  noAgentPrompt: "Crie o agente do setor para liberar prompt, arquivos, links, voz e comportamento.",
  headerDescriptions: {
    missingEntity: "Cadastre um setor antes de configurar os agentes WhatsApp internos.",
    needsAgent: "Escolha um setor cadastrado e crie o agente que vai atender os leads da ConnectyHub.",
    ready: "Configure os agentes internos por setor e escolha os canais de atendimento em Editar agente.",
  },
  endpoints: {
    state: "/api/admin/whatsapp/internal",
    action: "/api/admin/whatsapp/internal",
    createAgent: "/api/admin/whatsapp/internal",
    knowledge: "/api/admin/whatsapp/internal/knowledge",
    links: "/api/admin/whatsapp/internal/links",
    channels: "/api/admin/whatsapp/internal/channels",
    voices: "/api/admin/whatsapp/internal/voices",
    promptAssistant: "/api/admin/whatsapp/internal/prompt-assistant",
  },
  connectionEnabled: true,
  connectionDisabledReason: "Crie o agente do setor antes de conectar o WhatsApp interno.",
  voiceCloneEnabled: true,
} satisfies WhatsappConsoleVariant;

export function WhatsAppConsole({
  initialTab = "prompt",
  variant = clientWhatsappConsoleVariant,
}: {
  initialTab?: WhatsappConsoleTab;
  variant?: WhatsappConsoleVariant;
}) {
  const shellNotifications = useConnectyShellNotifications();
  const [state, setState] = useState<WhatsappState | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [metaComingSoonChannel, setMetaComingSoonChannel] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState<ConnectionMode>("qr");
  const [connectPhone, setConnectPhone] = useState("");
  const [promptDraft, setPromptDraft] = useState("");
  const [promptTemplateDraft, setPromptTemplateDraft] = useState<AgentPromptBuilderConfig>(() => normalizeAgentPromptBuilderConfig(null));
  const [promptAssistantRunning, setPromptAssistantRunning] = useState(false);
  const [behaviorDraft, setBehaviorDraft] = useState<WhatsappBehaviorConfig>(defaultWhatsappBehaviorConfig);
  const [cloneProfileDraft, setCloneProfileDraft] = useState<WhatsappCloneProfile>(defaultWhatsappCloneProfile);
  const [qualificationDraft, setQualificationDraft] = useState<LeadQualificationConfig>(defaultLeadQualificationConfig);
  const [newAgentChannels, setNewAgentChannels] = useState<AgentChannelConfig>(defaultAgentChannelConfig);
  const [channelConfigDraft, setChannelConfigDraft] = useState<AgentChannelConfig>(defaultAgentChannelConfig);
  const latestDraftSnapshotRef = useRef("");
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [agentTeam, setAgentTeam] = useState<"whatsapp" | "office">("whatsapp");
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [showAgentForm, setShowAgentForm] = useState(false);
  const [editingClientAgentId, setEditingClientAgentId] = useState<string | null>(null);
  const [newAgentCompanyId, setNewAgentCompanyId] = useState("");
  const [agentRoleTitle, setAgentRoleTitle] = useState(agentPromptTemplates[0].roleTitle);
  const [agentName, setAgentName] = useState("Assistente");
  const [newAvatar, setNewAvatar] = useState<OfficeAvatar>("neutral");
  const [agentSectorName, setAgentSectorName] = useState(agentPromptTemplates[0].sectorName);
  const [agentResponsibles, setAgentResponsibles] = useState<ResponsibleHumanDraft[]>(() => [createResponsibleHumanDraft()]);
  const [agentTemplateId, setAgentTemplateId] = useState<AgentPromptTemplateId>(defaultAgentPromptTemplateId);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [updatingClientAgentId, setUpdatingClientAgentId] = useState<string | null>(null);
  const [testingResponsibleAgentId, setTestingResponsibleAgentId] = useState<string | null>(null);
  const [deletingAgentId, setDeletingAgentId] = useState<string | null>(null);
  const [showInternalAgentForm, setShowInternalAgentForm] = useState(false);
  const [internalSectorName, setInternalSectorName] = useState("");
  const [internalSectorDescription, setInternalSectorDescription] = useState("");
  const [internalAgentName, setInternalAgentName] = useState("");
  const [internalTemplateId, setInternalTemplateId] = useState("");
  const [internalResponsibles, setInternalResponsibles] = useState<ResponsibleHumanDraft[]>(() => [createResponsibleHumanDraft()]);
  const [internalEditResponsibles, setInternalEditResponsibles] = useState<ResponsibleHumanDraft[]>(() => [createResponsibleHumanDraft()]);
  const [internalEditChannels, setInternalEditChannels] = useState<AgentChannelConfig>(defaultAgentChannelConfig);
  const [internalAgentRoleTitle, setInternalAgentRoleTitle] = useState(variant.agentRoleTitle);
  const [creatingInternalAgent, setCreatingInternalAgent] = useState(false);
  const [showInternalAgentEdit, setShowInternalAgentEdit] = useState(false);
  const [editingInternalAgent, setEditingInternalAgent] = useState(false);
  const [archivingInternalAgent, setArchivingInternalAgent] = useState(false);
  const [internalEditName, setInternalEditName] = useState("");
  const [internalEditPersonaName, setInternalEditPersonaName] = useState("");
  const [internalEditRoleTitle, setInternalEditRoleTitle] = useState("");
  const [internalEditDescription, setInternalEditDescription] = useState("");
  const [internalEditAutomationRoles, setInternalEditAutomationRoles] = useState<AgentAutomationRoles>(createEmptyAgentAutomationRoles());
  const [knowledgeUploading, setKnowledgeUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<WhatsappConsoleTab>(initialTab === "files" || initialTab === "connection" ? "prompt" : initialTab);
  const visibleWhatsappTabs = useMemo(
    () => whatsappConsoleTabs.filter((tab) => !variant.hiddenTabs?.includes(tab.id)),
    [variant.hiddenTabs],
  );
  const activeWhatsappTab = visibleWhatsappTabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : visibleWhatsappTabs[0]?.id ?? "prompt";
  const [migrationCopying, setMigrationCopying] = useState<MigrationCredentialKind | null>(null);
  const cloneProfileImportBaselineRef = useRef<string | null>(null);
  const appliedCloneProfileImportRef = useRef<string | null>(null);
  const isAwaitingConnection = Boolean(qrCode || pairCode) || state?.instance?.status === "qr_pending";
  const isConnected = state?.instance?.status === "connected";
  const canManageInternalAgents = variant.entityIdKey === "sectorId";
  const selectedWhatsappEntityId = canManageInternalAgents ? selectedCompanyId : selectedAgentId;
  const draftSnapshot = JSON.stringify({ selectedWhatsappEntityId, promptDraft,
    promptTemplateDraft, behaviorDraft, cloneProfileDraft, qualificationDraft, channelConfigDraft });
  useEffect(() => { latestDraftSnapshotRef.current = draftSnapshot; }, [draftSnapshot]);
  const whatsappActionPayload = useMemo(
    () => canManageInternalAgents
      ? { [variant.entityIdKey]: selectedCompanyId }
      : { companyId: selectedCompanyId, agentId: selectedAgentId },
    [canManageInternalAgents, selectedAgentId, selectedCompanyId, variant.entityIdKey],
  );
  const runtimeAlertNotifications = useMemo(
    () => buildRuntimeAlertNotifications(state?.runtimeAlerts ?? []),
    [state?.runtimeAlerts],
  );

  useEffect(() => {
    shellNotifications?.setNotificationGroup("whatsapp-runtime-alerts", runtimeAlertNotifications);

    return () => {
      shellNotifications?.clearNotificationGroup("whatsapp-runtime-alerts");
    };
  }, [runtimeAlertNotifications, shellNotifications]);

  const applyWhatsappState = useCallback((nextState: WhatsappState, options?: { preserveDrafts?: boolean }) => {
    const nextAgents = nextState.agents ?? [];
    const nextAgentId = nextState.selectedAgentId ?? nextState.agent?.id ?? nextAgents[0]?.id ?? "";
    const nextAgent = nextAgents.find((agent) => agent.id === nextAgentId);
    const nextCompanyId = nextState.selectedCompanyId ?? nextAgent?.companyId ?? nextState.agent?.companyId ?? nextState.companies[0]?.id ?? "";

    setState({ ...nextState, agents: nextAgents.map(agent => agent.id === nextAgentId
      ? { ...agent, whatsappStatus: nextState.instance?.status ?? "draft" } : agent) });
    setSelectedCompanyId(nextCompanyId);
    setSelectedAgentId(nextAgentId);
    if (nextState.defaultResponsible) {
      setAgentResponsibles((current) => current.some((person) => person.name.trim() || person.phone.trim()) ? current : [createResponsibleHumanDraft(nextState.defaultResponsible)]);
    }

    if (!options?.preserveDrafts) {
      const nextPrompt = nextState.agent?.prompt ?? "";
      const nextPromptTemplateConfig = normalizeAgentPromptBuilderConfig(nextState.agent?.promptTemplateConfig);

      setPromptDraft(nextPrompt);
      setPromptTemplateDraft(nextPromptTemplateConfig);
      setAgentTemplateId(nextPromptTemplateConfig.templateId);
      const nextBehavior = normalizeWhatsappBehaviorSettings(nextState.behavior);
      setBehaviorDraft(nextBehavior);
      const savedProfile = normalizeWhatsappCloneProfile(nextState.agent?.cloneProfile);
      setCloneProfileDraft(nextState.agent && !savedProfile.activityTemplateId
        ? applyActivityCloneProfile(nextPromptTemplateConfig.templateId, nextState.agent.name, savedProfile)
        : savedProfile);
      setChannelConfigDraft(normalizeAgentChannelConfig(nextState.agent?.channelConfig));
      setQualificationDraft(nextState.agent
        ? applyActivityQualification(nextPromptTemplateConfig.templateId, nextState.agent.qualification)
        : normalizeLeadQualificationConfig(null));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      const nextState = await fetchWhatsappState(variant);

      if (!cancelled) {
        applyWhatsappState(nextState);
        if (nextState.capability.message) {
          setNotice({ tone: "warning", message: nextState.capability.message });
        }
        setLoading(false);
      }
    }

    load().catch((error: unknown) => {
      if (!cancelled) {
        setNotice({ tone: "error", message: error instanceof Error ? error.message : "Não foi possível carregar o WhatsApp." });
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [applyWhatsappState, variant]);

  useEffect(() => {
    const importStatus = state?.agent?.cloneProfileImport;
    const completedAt = importStatus?.completedAt;

    if (importStatus?.status !== "succeeded" || !completedAt || appliedCloneProfileImportRef.current === completedAt) {
      return;
    }

    const currentDraftSnapshot = JSON.stringify(normalizeWhatsappCloneProfile(cloneProfileDraft));
    const baselineSnapshot = cloneProfileImportBaselineRef.current;

    if (!baselineSnapshot || baselineSnapshot === currentDraftSnapshot) {
      setCloneProfileDraft(normalizeWhatsappCloneProfile(state?.agent?.cloneProfile));
      cloneProfileImportBaselineRef.current = null;
    }

    appliedCloneProfileImportRef.current = completedAt;
  }, [cloneProfileDraft, state?.agent?.cloneProfile, state?.agent?.cloneProfileImport]);

  useEffect(() => {
    if (!selectedWhatsappEntityId || !isAwaitingConnection || running === "disconnect") {
      return;
    }

    let cancelled = false;
    let attempts = 0;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    async function pollStatus() {
      attempts += 1;

      try {
        const response = await fetch(variant.endpoints.action, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "refresh_status", ...whatsappActionPayload }),
        });
        const data = (await response.json().catch(() => null)) as ActionResponse | null;

        if (!cancelled && response.ok && data?.state) {
          applyWhatsappState(data.state, { preserveDrafts: true });

          if (data.state.instance?.status === "connected") {
            setQrCode(null);
            setPairCode(null);
            setNotice({ tone: "success", message: "WhatsApp conectado. Foto e status sincronizados." });
            return;
          }

          const latestAttempt = data.state.instance?.connectionDiagnostics?.latestAttempt ?? null;
          const attemptFinished = Boolean(latestAttempt && latestAttempt.finalStatus !== "pending");
          const hasActiveArtifact = Boolean(data.qrCode || data.pairCode);

          if (attemptFinished || (data.state.instance?.status !== "qr_pending" && !hasActiveArtifact)) {
            setQrCode(null);
            setPairCode(null);
            if (data.notice) {
              setNotice(data.notice);
            }
          } else {
            const responsePairCode = data.pairCode ?? null;
            const responseQrCode = data.qrCode ?? null;
            const pollingPhoneMode = latestAttempt?.mode === "phone" || Boolean(responsePairCode);

            setQrCode((current) => pollingPhoneMode ? null : responseQrCode ?? current);
            setPairCode((current) => responsePairCode ?? current);
          }
        }
      } catch {
        // Mantem o polling silencioso; o botao Status continua disponivel para acao manual.
      }

      if (!cancelled && attempts < 60) {
        timeoutId = setTimeout(pollStatus, attempts < 10 ? 3000 : 6000);
      }
    }

    timeoutId = setTimeout(pollStatus, 2500);

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [applyWhatsappState, isAwaitingConnection, running, selectedWhatsappEntityId, variant.endpoints.action, whatsappActionPayload]);

  useEffect(() => {
    if (!selectedWhatsappEntityId || !isConnected || running === "disconnect") {
      return;
    }

    let cancelled = false;

    async function pollConnectedStatus() {
      try {
        const response = await fetch(variant.endpoints.action, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "refresh_status", ...whatsappActionPayload }),
        });
        const data = (await response.json().catch(() => null)) as ActionResponse | null;

        if (!cancelled && response.ok && data?.state) {
          applyWhatsappState(data.state, { preserveDrafts: true });

          if (data.state.instance?.status !== "connected") {
            setQrCode(null);
            setPairCode(null);
            setNotice(data.notice ?? { tone: "warning", message: "WhatsApp desconectado. Gere um novo QR Code para reconectar." });
          }
        }
      } catch {
        // A checagem automatica nao deve atrapalhar o uso da tela; o botao Status segue manual.
      }
    }

    const timeoutId = setTimeout(pollConnectedStatus, 4000);
    const intervalId = setInterval(pollConnectedStatus, 15000);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [applyWhatsappState, isConnected, running, selectedWhatsappEntityId, variant.endpoints.action, whatsappActionPayload]);

  useEffect(() => {
    if (canManageInternalAgents || !selectedAgentId || loading || running || updatingClientAgentId || creatingAgent) return;
    let cancelled = false;
    let pending = false;
    async function refreshAgentIndicators() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const snapshot = await fetchWhatsappState(variant, selectedAgentId);
        if (!cancelled) setState(current => current && current.agent?.id === selectedAgentId && snapshot.agent?.id === selectedAgentId ? {
          ...current,
          instance: snapshot.instance,
          selectedAgentId: snapshot.selectedAgentId,
          agents: current.agents?.map(agent => ({
          ...agent, whatsappStatus: snapshot.agents?.find(item => item.id === agent.id)?.whatsappStatus ?? null,
        })) } : current);
      } catch {
        if (!cancelled) setState(current => current ? { ...current, agents: current.agents?.map(agent => ({ ...agent, whatsappStatus: null })) } : current);
      } finally { pending = false; }
    }
    const interval = setInterval(refreshAgentIndicators, 15000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [canManageInternalAgents, creatingAgent, loading, running, selectedAgentId, updatingClientAgentId, variant]);

  const selectedAgentNameNormalized = normalizeEditableAgentName(state?.agent?.name ?? "");
  const selectedActivity = agentPromptTemplates.find((item) => item.id === promptTemplateDraft.templateId) ?? agentPromptTemplates[0];
  const promptTemplateForSave: AgentPromptBuilderConfig = selectedActivity.kind === "professional"
    ? { ...promptTemplateDraft, professionalIdentity: {
      ...(promptTemplateDraft.professionalIdentity ?? { registration: "", state: "", showPublic: false }),
      name: selectedAgentNameNormalized || state?.agent?.name || "",
    } }
    : promptTemplateDraft;
  const effectivePrompt = promptTemplateDraft.mode === "automatic"
    ? buildAgentPromptFromTemplate({ config: promptTemplateForSave, agentName: selectedAgentNameNormalized || state?.agent?.name || "Agente",
        companyName: state?.companies.find((company) => company.id === selectedCompanyId)?.name || "{{empresa}}" })
    : promptDraft;
  const promptChanged = state?.agent ? effectivePrompt.trim() !== state.agent.prompt.trim() : false;
  const promptTooLong = effectivePrompt.length > agentPromptMaxLength;
  const promptTemplateChanged = state?.agent
    ? !isAgentPromptBuilderConfigEqual(promptTemplateForSave, normalizeAgentPromptBuilderConfig(state.agent.promptTemplateConfig))
    : false;
  const behaviorChanged = state ? !isBehaviorEqual(behaviorDraft, state.behavior) : false;
  const cloneProfileChanged = state?.agent
    ? !isCloneProfileEqual(cloneProfileDraft, normalizeWhatsappCloneProfile(state.agent.cloneProfile))
    : false;
  const qualificationChanged = state?.agent
    ? !isLeadQualificationConfigEqual(qualificationDraft, normalizeLeadQualificationConfig(state.agent.qualification))
    : false;
  const channelConfigChanged = state?.agent
    ? Boolean(channelConfigDraft.authorizeOnSave) || !isAgentChannelConfigEqual(channelConfigDraft, normalizeAgentChannelConfig(state.agent.channelConfig))
    : false;
  const verifications = useAgentVerifications(state?.agent?.id ?? null);
  const settingsChanged = promptChanged || promptTemplateChanged || behaviorChanged || cloneProfileChanged || qualificationChanged || channelConfigChanged || verifications.changed;
  const companies = state?.companies ?? [];
  const agents = state?.agents ?? [];
  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) ?? companies[0] ?? null;
  const needsCompany = !loading && companies.length === 0;
  const needsAgent = !loading && companies.length > 0 && !state?.agent;
  const headerTitle = loading || (needsCompany && !canManageInternalAgents) ? "Agentes" : needsAgent || (needsCompany && canManageInternalAgents) ? "Criar agente WhatsApp" : "Agentes";
  const headerDescription = loading
    ? "Carregando seus agentes…"
    : needsCompany
    ? variant.headerDescriptions.missingEntity
    : needsAgent
      ? variant.headerDescriptions.needsAgent
      : variant.headerDescriptions.ready;
  const promptHelper = `${effectivePrompt.length.toLocaleString("pt-BR")} / ${agentPromptMaxLength.toLocaleString("pt-BR")} caracteres · ${promptTemplateDraft.mode === "automatic" ? "Atualizado automaticamente pela atividade" : "Instruções personalizadas preservadas"}`;

  function updateBehavior<K extends keyof WhatsappBehaviorConfig>(key: K, value: WhatsappBehaviorConfig[K]) {
    setBehaviorDraft((current) => ({ ...current, [key]: value, customizedStyleFields: [...new Set([...(current.customizedStyleFields ?? []), key])] }));
  }

  function openMetaChannelsComingSoon(channelLabel: string) {
    setMetaComingSoonChannel(channelLabel);
    setNotice({ tone: "warning", message: metaFeatureComingSoonMessage });
  }

  function handleWhatsappTabChange(tab: WhatsappConsoleTab) {
    if (metaFeatureLaunchPaused && tab === "channels") {
      openMetaChannelsComingSoon("Redes sociais");
      return;
    }

    setActiveTab(tab);
  }

  function updatePresenceMode(value: WhatsappPresenceMode) {
    setBehaviorDraft((current) => ({ ...current, presenceMode: value, alwaysOnline: value === "always" }));
  }

  function updateQuoteReplyMode(value: WhatsappQuoteReplyMode) {
    setBehaviorDraft((current) => ({ ...current, quoteReplyMode: value, quotedReplyContext: value !== "off" }));
  }

  function updatePromptDraft(value: string) {
    setPromptTemplateDraft((current) => ({ ...current, mode: "manual" }));
    setPromptDraft(value.slice(0, agentPromptMaxLength));
  }

  // The business activity belongs to the company: a new agent is trained for it.
  const [companyActivity, setCompanyActivity] = useState<AgentPromptTemplateId | null>(null);
  useEffect(() => {
    if (variant.entityIdKey !== "companyId") return;
    let alive = true;
    fetch("/api/dashboard/business-activity", { cache: "no-store" }).then((r) => r.ok ? r.json() : null)
      .then((data: { activity?: string | null } | null) => {
        const found = agentPromptTemplates.find((item) => item.id === data?.activity);
        if (alive && found) setCompanyActivity(found.id);
      }).catch(() => {});
    return () => { alive = false; };
  }, [variant.entityIdKey]);
  useEffect(() => {
    if (showAgentForm && companyActivity && agentTemplateId !== companyActivity) updateNewAgentTemplate(companyActivity);
    // Only when the form opens or the activity arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAgentForm, companyActivity]);

  function updateNewAgentTemplate(templateId: string) {
    const template = agentPromptTemplates.find((item) => item.id === templateId) ?? agentPromptTemplates[0];

    setAgentTemplateId(template.id);
    setAgentSectorName(template.sectorName);
    setAgentRoleTitle(template.roleTitle);
  }

  function updatePromptTemplateDraft(patch: Partial<AgentPromptBuilderConfig>) {
    const templateChanged = patch.templateId && patch.templateId !== promptTemplateDraft.templateId;
    // Preserve spaces, line breaks and empty fields while typing; normalize when saving.
    const next: AgentPromptBuilderConfig = {
      ...(templateChanged ? switchActivityPromptConfig(promptTemplateDraft, patch.templateId) : promptTemplateDraft),
      ...patch, mode: templateChanged ? "automatic" : promptTemplateDraft.mode, updatedAt: new Date().toISOString(),
    };
    if (templateChanged) applyProfileToDrafts(next);
    else setPromptTemplateDraft(next);
  }

  function applyProfileToDrafts(config: AgentPromptBuilderConfig) {
    const setup = applyActivitySetup({ config, agentName: selectedAgentNameNormalized || state?.agent?.name || "Agente",
      previousTemplateId: promptTemplateDraft.profileVersion ? promptTemplateDraft.templateId : undefined,
      cloneProfile: cloneProfileDraft, qualification: qualificationDraft, behavior: behaviorDraft });
    setPromptTemplateDraft(config);
    setCloneProfileDraft(setup.cloneProfile);
    setQualificationDraft(setup.qualification);
    setBehaviorDraft(setup.behavior);
  }

  function generatePromptFromTemplate() {
    if (!state?.agent) {
      setNotice({ tone: "warning", message: "Crie ou escolha um agente antes de gerar o prompt." });
      return;
    }

    applyProfileToDrafts({ ...promptTemplateDraft, mode: "automatic", profileVersion: activityPresetVersion });
    setNotice({ tone: "success", message: "Perfil aplicado: instruções, personalidade e qualificação prontas. Personalizações da personalidade e do CRM foram preservadas. Salve para usar no atendimento." });
  }

  async function improveCompanyComplementWithAi() {
    const endpoint = variant.endpoints.promptAssistant;
    const notes = promptTemplateDraft.companyComplement.trim();

    if (!endpoint) {
      setNotice({ tone: "warning", message: "Assistente de prompt indisponível nesta tela." });
      return;
    }

    if (!selectedCompanyId) {
      setNotice({ tone: "warning", message: `Escolha ${entityWith(variant, "um", "uma")} antes de melhorar com IA.` });
      return;
    }

    if (notes.length < 12) {
      setNotice({ tone: "warning", message: "Escreva um complemento sobre a empresa antes de pedir melhoria com IA." });
      return;
    }

    setPromptAssistantRunning(true);
    setNotice(null);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "company_context",
          [variant.entityIdKey]: selectedCompanyId,
          companyId: selectedCompanyId,
          notes,
          templateId: promptTemplateDraft.templateId,
        }),
      });
      const data = (await response.json().catch(() => null)) as { text?: string; prompt?: string; error?: string } | null;
      const improved = data?.text ?? data?.prompt ?? "";

      if (!response.ok || !improved) {
        throw new Error(data?.error ?? "Não foi possível melhorar o complemento.");
      }

      updatePromptTemplateDraft({ companyComplement: improved });
      setNotice({ tone: "success", message: "Complemento melhorado com IA e cobrado nos créditos da empresa. Gere o prompt para aplicar." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao melhorar complemento com IA." });
    } finally {
      setPromptAssistantRunning(false);
    }
  }

  function updateCloneProfileDraft(value: Partial<WhatsappCloneProfile>) {
    setCloneProfileDraft((current) => ({ ...current, ...value }));
  }

  async function generateCloneProfileFromHistory() {
    if (!state?.instance?.tokenReady) {
      setNotice({ tone: "warning", message: "Conecte ou reconecte o WhatsApp deste agente antes de gerar o DNA pelo histórico." });
      return;
    }

    cloneProfileImportBaselineRef.current = JSON.stringify(normalizeWhatsappCloneProfile(cloneProfileDraft));
    await runAction("generate_clone_profile_from_history");
  }

  function updateQualificationDraft(value: Partial<LeadQualificationConfig>) {
    setQualificationDraft((current) => ({ ...current, ...value, customized: true }));
  }

  function updateQualificationQuestion(id: string, value: Partial<LeadQualificationQuestion>) {
    setQualificationDraft((current) =>
      ({
        ...current,
        customized: true,
        questions: current.questions.map((question) => question.id === id ? { ...question, ...value } : question),
      }),
    );
  }

  function addQualificationQuestion() {
    setQualificationDraft((current) =>
      current.questions.length >= 16 ? current : ({
        ...current,
        customized: true,
        questions: [
          ...current.questions,
          {
            id: `custom_${crypto.randomUUID().replaceAll("-", "")}`,
            label: `Pergunta ${current.questions.length + 1}`,
            question: "Qual informação precisamos confirmar para saber se este lead está pronto para comprar?",
            crmField: `campo_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
            weight: 10,
            required: false,
            options: qualificationOptions([["Sim", 10], ["Talvez / precisa esclarecer", 5], ["Não", 0]]),
          },
        ],
      }),
    );
  }

  function removeQualificationQuestion(id: string) {
    setQualificationDraft((current) =>
      ({
        ...current,
        customized: true,
        questions: current.questions.filter((question) => question.id !== id),
      }),
    );
  }

  function selectAudioVoice(voice: AudioVoiceOption) {
    setBehaviorDraft((current) =>
      ({
        ...current,
        audioVoiceId: voice.isDefault ? "" : voice.voiceId,
        audioVoiceName: voice.name,
        audioVoiceSource: voice.source,
        audioVoicePublicOwnerId: voice.publicOwnerId ?? "",
        audioModelId: "",
      }),
    );
  }

  function applyClonedVoice(audio: WhatsappState["audio"], voiceId: string, nextNotice?: Notice) {
    setState((current) => (current ? { ...current, audio } : current));

    const clonedVoice = audio.voices.find((voice) => voice.voiceId === voiceId);

    if (clonedVoice) {
      selectAudioVoice(clonedVoice);
    }

    setNotice(nextNotice ?? { tone: "success", message: "Voz clonada e selecionada para o agente." });
  }

  async function runAction(action: string, payload: Record<string, unknown> = {}) {
    setRunning(action);
    setNotice(null);

    if (action === "connect" || action === "reset_connection") {
      setQrCode(null);
      setPairCode(null);
    }

    try {
      const response = await fetch(variant.endpoints.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...whatsappActionPayload, ...payload }),
      });
      const data = (await response.json().catch(() => null)) as ActionResponse | null;

      if (!response.ok || !data) {
        throw new Error(data?.error ?? "Não foi possível executar a ação.");
      }

      applyWhatsappState(data.state, { preserveDrafts: true });
      const nextPairCode = data.state.instance?.status === "connected" ? null : data.pairCode ?? null;
      setQrCode(data.state.instance?.status === "connected" || nextPairCode ? null : data.qrCode ?? null);
      setPairCode(nextPairCode);
      setNotice(data.notice ?? { tone: "success", message: "Ação concluída." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro inesperado no WhatsApp." });
    } finally {
      setRunning(null);
    }
  }

  async function copyMigrationCredential(kind: MigrationCredentialKind) {
    if (!selectedCompanyId) {
      setNotice({ tone: "warning", message: `Escolha ${entityWith(variant, "um", "uma")} antes de copiar os dados de migração.` });
      return;
    }

    setMigrationCopying(kind);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "copy_migration_credential",
          credential: kind,
          ...whatsappActionPayload,
        }),
      });
      const data = (await response.json().catch(() => null)) as MigrationCredentialResponse | null;

      if (!response.ok || !data?.value) {
        throw new Error(data?.error ?? "Não foi possível liberar a credencial de migração.");
      }

      await navigator.clipboard.writeText(data.value);
      setNotice(data.notice ?? {
        tone: "success",
        message: kind === "serverUrl" ? "Server URL copiada." : "Instance Token copiado com segurança.",
      });
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Não foi possível copiar a credencial de migração.",
      });
    } finally {
      setMigrationCopying(null);
    }
  }

  async function saveAgentSettings() {
    const validationError = getAgentEditorValidationError({
      prompt: effectivePrompt, promptConfig: promptTemplateForSave,
      cloneProfile: cloneProfileDraft, qualification: qualificationDraft, behavior: behaviorDraft,
    });
    if (validationError) {
      setNotice({ tone: "warning", message: validationError });
      return false;
    }

    setRunning("save_settings");
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.action, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...whatsappActionPayload,
          agentPrompt: effectivePrompt,
          promptTemplateConfig: promptTemplateForSave,
          behavior: behaviorDraft,
          cloneProfile: cloneProfileDraft.useAgentName ? { ...cloneProfileDraft, displayName: selectedAgentNameNormalized } : cloneProfileDraft,
          ...(qualificationChanged ? { qualificationConfig: qualificationDraft } : {}),
          ...(channelConfigChanged ? { channelConfig: channelConfigDraft } : {}),
        }),
      });
      const data = (await response.json().catch(() => null)) as (WhatsappState & { channelWarning?: string; error?: string }) | null;

      if (!response.ok || !data) {
        throw new Error(data?.error ?? "Não foi possível salvar a configuração.");
      }

      const editedWhileSaving = latestDraftSnapshotRef.current !== draftSnapshot;
      applyWhatsappState(data, { preserveDrafts: editedWhileSaving });
      await verifications.save();
      setNotice(data.channelWarning ? {tone:"warning",message:data.channelWarning} : { tone: "success", message: editedWhileSaving
        ? "Configuração enviada salva. As edições feitas durante o salvamento continuam pendentes."
        : "Configuração do agente salva." });
      return true;
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao salvar configuração." });
      return false;
    } finally {
      setRunning(null);
    }
  }

  /** Liga ou desliga o agente na hora, salvando só esse campo sobre a configuração já salva. */
  async function toggleAgentPower(next: boolean) {
    if (!state?.agent || running) return;
    setRunning("toggle_agent");
    setNotice(null);
    try {
      const response = await fetch(variant.endpoints.action, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...whatsappActionPayload, behavior: { ...state.behavior, agentEnabled: next } }),
      });
      const data = (await response.json().catch(() => null)) as (WhatsappState & { error?: string }) | null;
      if (!response.ok || !data) throw new Error(data?.error ?? "Não foi possível alterar o agente.");
      applyWhatsappState(data, { preserveDrafts: true });
      setBehaviorDraft((current) => ({ ...current, agentEnabled: data.behavior.agentEnabled }));
      setNotice({ tone: "success", message: data.behavior.agentEnabled ? "Agente ligado. Ele volta a responder automaticamente." : "Agente desligado. As configurações ficam guardadas." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao alterar o agente." });
    } finally {
      setRunning(null);
    }
  }

  async function uploadKnowledgeFile(file: File | null) {
    if (!file || !selectedCompanyId || knowledgeUploading) {
      return "Selecione um agente e aguarde o envio atual antes de anexar outro arquivo.";
    }

    const formData = new FormData();
    formData.set(variant.entityIdKey, selectedCompanyId);
    formData.set("file", file);
    setKnowledgeUploading(true);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.knowledge, {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        throw new Error(data?.error ?? "Não foi possível anexar o arquivo.");
      }

      const nextState = await fetchWhatsappState(variant, selectedWhatsappEntityId);
      applyWhatsappState(nextState, { preserveDrafts: true });
      setNotice({ tone: "success", message: "Arquivo adicionado a inteligência do agente." });
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao anexar arquivo.";
      setNotice({ tone: "error", message });
      return message;
    } finally {
      setKnowledgeUploading(false);
    }
  }

  async function createWhatsappAgent() {
    if (!newAgentCompanyId) {
      setNotice({ tone: "warning", message: `Escolha ${entityWith(variant, "um", "uma")} antes de criar o agente.` });
      return;
    }

    setCreatingAgent(true);
    setNotice(null);

    try {
      const template = agentPromptTemplates.find((item) => item.id === agentTemplateId) ?? agentPromptTemplates[0];
      const responsiblePayload = responsibleHumansToPayload(agentResponsibles);
      const firstResponsible = firstResponsibleHumanPayload(agentResponsibles);
      const promptTemplateConfig = createActivityPromptConfig(template.id);

      const response = await fetch(variant.endpoints.createAgent, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_agent",
          [variant.entityIdKey]: newAgentCompanyId,
          name: agentName.trim() || "Assistente",
          officeAvatar: newAvatar,
          sectorName: agentSectorName.trim() || "Atendimento WhatsApp",
          roleTitle: agentRoleTitle.trim() || template.roleTitle || variant.agentRoleTitle,
          responsibleHumans: responsiblePayload,
          responsibleHumanName: firstResponsible.name,
          responsibleHumanPhone: firstResponsible.phone,
          promptTemplateConfig,
          channelConfig: newAgentChannels,
        }),
      });
      const data = (await response.json().catch(() => null)) as { agent?: ClientWhatsappAgent; channelWarning?: string; error?: string } | null;

      if (!response.ok || !data?.agent?.id) {
        throw new Error(data?.error ?? "Não foi possível criar o agente.");
      }

      const nextState = await fetchWhatsappState(variant, data?.agent?.id ?? selectedWhatsappEntityId);
      applyWhatsappState(nextState);
      setAgentName("Assistente");
      setNewAvatar("neutral");
      setAgentSectorName(agentPromptTemplates[0].sectorName);
      setAgentRoleTitle(agentPromptTemplates[0].roleTitle);
      setAgentResponsibles([createResponsibleHumanDraft(nextState.defaultResponsible)]);
      setAgentTemplateId(defaultAgentPromptTemplateId);
      setShowAgentForm(false);
      setEditingClientAgentId(data.agent.id);
      setQrCode(null);
      setPairCode(null);
      setConnectPhone("");
      setConnectMode("qr");
      setActiveTab("prompt");
      setNotice(data.channelWarning ? {tone:"warning",message:data.channelWarning} : { tone: "success", message: "Agente criado desligado. Conecte o WhatsApp, termine as configurações e ative em Comportamento quando estiver pronto." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao criar agente." });
    } finally {
      setCreatingAgent(false);
    }
  }

  async function cloneWhatsappAgent(sourceAgentId: string, input: { companyId: string; name: string; sectorName: string }) {
    if (!sourceAgentId || !input.companyId) {
      setNotice({ tone: "warning", message: "Escolha o agente e a empresa de destino para clonar." });
      return;
    }

    setCreatingAgent(true);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.createAgent, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "clone",
          sourceAgentId,
          companyId: input.companyId,
          name: input.name.trim(),
          sectorName: input.sectorName.trim(),
          roleTitle: variant.agentRoleTitle,
        }),
      });
      const data = (await response.json().catch(() => null)) as { agent?: ClientWhatsappAgent; error?: string } | null;

      if (!response.ok || !data?.agent) {
        throw new Error(data?.error ?? "Não foi possível clonar o agente.");
      }

      const nextState = await fetchWhatsappState(variant, data.agent.id);
      applyWhatsappState(nextState);
      setQrCode(null);
      setPairCode(null);
      setNotice({ tone: "success", message: "Agente clonado sem copiar a instância. Gere o QR Code quando quiser conectar o novo WhatsApp." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao clonar agente." });
    } finally {
      setCreatingAgent(false);
    }
  }

  async function updateWhatsappAgent(agentId: string, input: {
    officeAvatar: OfficeAvatar;
    companyId: string;
    name: string;
    sectorName: string;
    roleTitle: string;
    prompt: string;
    responsibleHumans: ResponsibleHumanDraft[];
  }) {
    if (!agentId || !input.companyId) {
      setNotice({ tone: "warning", message: "Escolha o agente e a empresa antes de salvar." });
      return;
    }

    setUpdatingClientAgentId(agentId);
    setNotice(null);

    try {
      const responsiblePayload = responsibleHumansToPayload(input.responsibleHumans);
      const firstResponsible = firstResponsibleHumanPayload(input.responsibleHumans);
      const response = await fetch(variant.endpoints.createAgent, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId,
          companyId: input.companyId,
          name: input.name.trim(),
          sectorName: input.sectorName.trim(),
          roleTitle: input.roleTitle.trim(),
          officeAvatar: input.officeAvatar,
          prompt: input.prompt,
          ...(input.companyId === selectedCompanyId ? { channelConfig: channelConfigDraft } : {}),
          responsibleHumans: responsiblePayload,
          responsibleHumanName: firstResponsible.name,
          responsibleHumanPhone: firstResponsible.phone,
        }),
      });
      const data = (await response.json().catch(() => null)) as { agent?: ClientWhatsappAgent; channelWarning?: string; error?: string } | null;

      if (!response.ok || !data?.agent) {
        throw new Error(data?.error ?? "Não foi possível editar o agente.");
      }

      const nextState = await fetchWhatsappState(variant, data.agent.id);
      applyWhatsappState(nextState, { preserveDrafts: settingsChanged && agentId === selectedAgentId });
      setChannelConfigDraft(normalizeAgentChannelConfig(nextState.agent?.channelConfig));
      setNotice(data.channelWarning ? {tone:"warning",message:data.channelWarning} : { tone: "success", message: "Agente atualizado." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao editar agente." });
    } finally {
      setUpdatingClientAgentId(null);
    }
  }

  async function testWhatsappAgentResponsibles(agent: ClientWhatsappAgent, drafts?: ResponsibleHumanDraft[]) {
    setTestingResponsibleAgentId(agent.id);

    try {
      const responsiblePayload = drafts ? responsibleHumansToPayload(drafts) : [];
      await runAction("send_handoff_test", {
        companyId: agent.companyId,
        agentId: agent.id,
        ...(responsiblePayload.length > 0 ? { responsibleHumans: responsiblePayload } : {}),
      });
    } finally {
      setTestingResponsibleAgentId(null);
    }
  }

  async function deleteWhatsappAgent(agent: ClientWhatsappAgent) {
    const hasUnsavedChanges = agent.id === selectedAgentId && settingsChanged;
    const confirmed = window.confirm(
      `Excluir o agente "${agent.name}"?\n\nEsta ação remove o agente do painel e desconecta o WhatsApp vinculado a ele. Leads, conversas e histórico do CRM continuam preservados.${hasUnsavedChanges ? "\n\nAlteracoes não salvas deste agente serao descartadas." : ""}`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingAgentId(agent.id);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.createAgent, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: agent.id }),
      });
      const data = (await response.json().catch(() => null)) as { deletedAgentId?: string; error?: string } | null;

      if (!response.ok || data?.deletedAgentId !== agent.id) {
        throw new Error(data?.error ?? "Não foi possível excluir o agente.");
      }

      const remainingAgents = agents.filter((item) => item.id !== agent.id);
      const nextAgentId = selectedAgentId === agent.id ? remainingAgents[0]?.id ?? "" : selectedAgentId;
      const nextState = await fetchWhatsappState(variant, nextAgentId || undefined);

      applyWhatsappState(nextState);
      setQrCode(null);
      setPairCode(null);
      setNotice({ tone: "success", message: `Agente "${agent.name}" excluído.` });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao excluir agente." });
    } finally {
      setDeletingAgentId(null);
    }
  }

  async function switchWhatsappAgent(nextAgentId: string) {
    if (running || knowledgeUploading || !nextAgentId) return false;
    if (nextAgentId === selectedAgentId) return true;

    if (settingsChanged) {
      const confirmed = window.confirm("Existem alterações não salvas neste agente. Abrir outro agente mesmo assim?");

      if (!confirmed) {
        return false;
      }
    }

    setRunning("switch_agent");
    setNotice(null);

    try {
      const nextState = await fetchWhatsappState(variant, nextAgentId);
      applyWhatsappState(nextState);
      setConnectPhone("");
      setConnectMode("qr");
      setQrCode(null);
      setPairCode(null);
      setShowInternalAgentEdit(false);
      return true;
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Não foi possível abrir este agente." });
      return false;
    } finally {
      setRunning(null);
    }
  }

  async function switchWhatsappEntity(nextEntityId: string) {
    if (running || knowledgeUploading || !nextEntityId || nextEntityId === selectedCompanyId) {
      return;
    }

    if (settingsChanged) {
      const confirmed = window.confirm("Existem alterações não salvas neste agente. Trocar mesmo assim?");

      if (!confirmed) {
        return;
      }
    }

    setRunning("switch_entity");
    setNotice(null);

    try {
      const nextState = await fetchWhatsappState(variant, nextEntityId);
      applyWhatsappState(nextState);
      setConnectPhone("");
      setConnectMode("qr");
      setQrCode(null);
      setPairCode(null);
      setShowInternalAgentEdit(false);
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : `Não foi possível abrir ${entityWith(variant, "este", "esta")}.` });
    } finally {
      setRunning(null);
    }
  }

  async function createInternalWhatsappAgent() {
    const sectorName = internalSectorName.trim();
    const name = internalAgentName.trim() || sectorName;

    if (!sectorName) {
      setNotice({ tone: "warning", message: "Informe o setor interno do novo agente." });
      return;
    }
    if (!isResponsibleHumansDraftComplete(internalResponsibles)) {
      setNotice({ tone: "warning", message: "Informe o nome e WhatsApp de pelo menos um responsável humano." });
      return;
    }

    setCreatingInternalAgent(true);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.createAgent, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_sector_agent",
          templateId: internalTemplateId || undefined,
          responsibleHumans: responsibleHumansToPayload(internalResponsibles),
          sectorName,
          description: internalSectorDescription,
          name,
          roleTitle: internalAgentRoleTitle.trim() || variant.agentRoleTitle,
        }),
      });
      const data = (await response.json().catch(() => null)) as ActionResponse | null;

      if (!response.ok || !data?.state) {
        throw new Error(data?.error ?? "Não foi possível criar o agente interno.");
      }

      applyWhatsappState(data.state);
      setInternalSectorName("");
      setInternalSectorDescription("");
      setInternalAgentName("");
      setInternalTemplateId("");
      setInternalResponsibles([createResponsibleHumanDraft()]);
      setShowInternalAgentForm(false);
      openInternalAgentEdit(data.state.agent);
      setConnectPhone("");
      setConnectMode("qr");
      setQrCode(null);
      setPairCode(null);
      setNotice(data.notice ?? { tone: "success", message: "Agente interno criado. Agora configure prompt, conexão e comportamento." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao criar agente interno." });
    } finally {
      setCreatingInternalAgent(false);
    }
  }

  function openInternalAgentEdit(agent: WhatsappState["agent"] = state?.agent ?? null) {
    if (!agent) {
      setNotice({ tone: "warning", message: "Escolha um agente interno antes de editar." });
      return;
    }

    setInternalEditName(agent.internalName ?? agent.name);
    setInternalEditPersonaName(agent.name);
    setInternalEditResponsibles(toResponsibleHumanDrafts(agent.responsibleHumans));
    setInternalEditChannels(normalizeAgentChannelConfig(agent.channelConfig));
    setInternalEditRoleTitle(agent.roleTitle ?? variant.agentRoleTitle);
    setInternalEditDescription(agent.description ?? "");
    setInternalEditAutomationRoles(normalizeAgentAutomationRoles(agent.automationRoles));
    setShowInternalAgentEdit(true);
  }

  function updateInternalAgentAutomationRole(role: AgentAutomationRoleKey, enabled: boolean) {
    setInternalEditAutomationRoles((current) => ({
      ...current,
      [role]: enabled,
    }));
  }

  async function saveInternalAgentProfile() {
    if (!selectedCompanyId) {
      setNotice({ tone: "warning", message: "Escolha um agente interno antes de salvar." });
      return;
    }
    const responsiblePayload = responsibleHumansToPayload(internalEditResponsibles);
    if ((responsiblePayload.length > 0 || state?.agent?.responsibleHumans?.length) && !isResponsibleHumansDraftComplete(internalEditResponsibles)) {
      setNotice({ tone: "warning", message: "Informe o nome e WhatsApp de pelo menos um responsável humano." });
      return;
    }

    setEditingInternalAgent(true);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.createAgent, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_agent_profile",
          [variant.entityIdKey]: selectedCompanyId,
          name: internalEditName,
          personaName: internalEditPersonaName || internalEditName,
          roleTitle: internalEditRoleTitle,
          description: internalEditDescription,
          automationRoles: internalEditAutomationRoles,
          responsibleHumans: responsiblePayload.length ? responsiblePayload : undefined,
          channelConfig: internalEditChannels,
        }),
      });
      const data = (await response.json().catch(() => null)) as ActionResponse | null;

      if (!response.ok || !data?.state) {
        throw new Error(data?.error ?? "Não foi possível atualizar o agente interno.");
      }

      applyWhatsappState(data.state, { preserveDrafts: settingsChanged });
      setChannelConfigDraft(normalizeAgentChannelConfig(data.state.agent?.channelConfig));
      // Preserve other unsaved preferences, but never restore removed recipients.
      setBehaviorDraft(current => ({ ...current, humanHandoffNotificationNumbers: data.state!.behavior.humanHandoffNotificationNumbers,
        ...(!settingsChanged ? { humanHandoffNotifications: data.state!.behavior.humanHandoffNotifications } : {}) }));
      setShowInternalAgentEdit(false);
      setNotice(data.notice ?? { tone: "success", message: "Agente interno atualizado." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao atualizar agente interno." });
    } finally {
      setEditingInternalAgent(false);
    }
  }

  async function archiveInternalWhatsappAgent() {
    if (!selectedCompanyId || !state?.agent) {
      setNotice({ tone: "warning", message: "Escolha um agente interno antes de arquivar." });
      return;
    }

    if (state.instance?.status === "connected") {
      setNotice({ tone: "warning", message: "Desconecte o WhatsApp interno antes de arquivar este agente." });
      return;
    }

    const confirmed = window.confirm(
      `Arquivar o agente "${state.agent.name}"?\n\nEle saira da lista de agentes internos, mas o histórico e os registros continuam preservados.`,
    );

    if (!confirmed) {
      return;
    }

    setArchivingInternalAgent(true);
    setNotice(null);

    try {
      const response = await fetch(variant.endpoints.createAgent, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "archive_agent",
          [variant.entityIdKey]: selectedCompanyId,
        }),
      });
      const data = (await response.json().catch(() => null)) as ActionResponse | null;

      if (!response.ok || !data?.state) {
        throw new Error(data?.error ?? "Não foi possível arquivar o agente interno.");
      }

      applyWhatsappState(data.state);
      setShowInternalAgentEdit(false);
      setQrCode(null);
      setPairCode(null);
      setNotice(data.notice ?? { tone: "success", message: "Agente interno arquivado." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao arquivar agente interno." });
    } finally {
      setArchivingInternalAgent(false);
    }
  }

  const companyIdList = companies.map((company) => company.id).join(",");
  // Volta de "Criar nova empresa" no Novo agente: reabre o formulário com a empresa nova.
  useEffect(() => {
    if (loading || variant.entityIdKey !== "companyId") return;
    const params = new URLSearchParams(window.location.search);
    const companyId = params.get("empresa");
    if (params.get("novo") !== "1" || !companyId || !companyIdList.split(",").includes(companyId)) return;
    const timer = window.setTimeout(() => {
      setNewAgentCompanyId(companyId);
      setEditingClientAgentId(null);
      setShowAgentForm(true);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [companyIdList, loading, variant.entityIdKey]);

  function startNewClientAgent() {
    setNewAgentChannels(normalizeAgentChannelConfig(undefined));
    if (running || knowledgeUploading || creatingAgent || updatingClientAgentId) return;
    if (settingsChanged && !window.confirm("Existem alterações não salvas. Continuar com o cadastro de outro agente?")) return;
    setNewAgentCompanyId(selectedCompanyId || companies[0]?.id || "");
    setEditingClientAgentId(null);
    setNotice(null);
    setShowAgentForm(true);
  }

  async function openClientAgentEdit(agent: ClientWhatsappAgent) {
    if (knowledgeUploading || creatingAgent || updatingClientAgentId || deletingAgentId) return;
    if (!await switchWhatsappAgent(agent.id)) return;
    setShowAgentForm(false);
    setEditingClientAgentId(agent.id);
    setNotice(null);
  }

  const connectionEditor = state?.agent ? (
<CompactConnectionCard
                instance={state?.instance ?? null}
                qrCode={qrCode}
                pairCode={pairCode}
                connectMode={connectMode}
                connectPhone={connectPhone}
                running={running || (updatingClientAgentId || editingInternalAgent ? "save_agent" : null)}
                migrationCopying={migrationCopying}
                onConnect={() => runAction("connect", connectMode === "phone" ? { connectPhone: normalizeConnectPhoneInput(connectPhone) } : {})}
                onCopyMigrationCredential={copyMigrationCredential}
                onConnectModeChange={(mode) => {
                  setConnectMode(mode);
                  setQrCode(null);
                  setPairCode(null);
                }}
                onConnectPhoneChange={setConnectPhone}
                onDisconnect={() => {
                  const confirmed = window.confirm("Remover esta conexão WhatsApp?\n\nA conexão será excluída para evitar cobrança duplicada. Para conectar novamente, gere um novo QR Code ou código.");
                  if (confirmed) void runAction("disconnect");
                }}
                onRefresh={() => runAction("refresh_status")}
                onReset={() => runAction("reset_connection", connectMode === "phone" ? { connectPhone: normalizeConnectPhoneInput(connectPhone) } : {})}
                enabled={variant.connectionEnabled && Boolean(state?.capability.canConnect)}
                disabledReason={state?.capability.message ?? variant.connectionDisabledReason}
              />
  ) : null;

  // Guia de configuração: faixa fina ao lado do título "Agentes", só enquanto falta algo.
  const setupSteps = !loading && !canManageInternalAgents && !(state?.agent && isConnected) ? (
    <SetupStepsStrip
      steps={[
        { label: "Negócio", done: Boolean(selectedCompany?.name), hint: selectedCompany?.name || "Cadastre seu nome profissional ou comercial." },
        { label: "Atividade", done: Boolean(state?.agent), hint: state?.agent ? agentPromptTemplates.find((item) => item.id === state.agent?.promptTemplateConfig?.templateId)?.label || "Revisar atividade" : "Escolha e receba o atendimento pronto.", onClick: () => state?.agent ? setActiveTab("prompt") : startNewClientAgent() },
        { label: "WhatsApp", done: isConnected, hint: isConnected ? "WhatsApp conectado" : "Leia o QR Code para conectar.", disabled: !state?.agent, onClick: () => { const agent = agents.find(item => item.id === selectedAgentId); if (agent) void openClientAgentEdit(agent); } },
      ]}
    />
  ) : null;

  return (
    <>
      <SectionHeader
        eyebrow={variant.sectionEyebrow}
        title={headerTitle}
        description={headerDescription}
      />

      {notice && <NoticeBar notice={notice} />}
      {metaComingSoonChannel ? (
        <MetaChannelsComingSoonModal
          channelLabel={metaComingSoonChannel}
          onClose={() => setMetaComingSoonChannel(null)}
        />
      ) : null}

      {loading ? <LoadingState /> : companies.length === 0 && !canManageInternalAgents ? (
        <CompanyRequiredState variant={variant} />
      ) : (
      <>
        {!canManageInternalAgents ? (
          <ClientAgentsManager
            team={agentTeam}
            onTeamChange={setAgentTeam}
            setupSteps={setupSteps}
            agentPower={state?.agent ? {
              agentId: state.agent.id,
              enabled: state.behavior.agentEnabled,
              busy: running === "toggle_agent",
              disabled: Boolean(running) || !state.capability.schemaReady,
              onToggle: (next: boolean) => void toggleAgentPower(next),
            } : null}
            newChannels={<AgentChannelSelector companyId={newAgentCompanyId || selectedCompanyId} config={newAgentChannels} onChange={setNewAgentChannels} disabled={creatingAgent} />}
            editChannels={<AgentChannelSelector companyId={selectedCompanyId} config={channelConfigDraft} onChange={setChannelConfigDraft} whatsappConnected={isConnected} disabled={Boolean(updatingClientAgentId)} />}
            agentName={agentName}
            avatarField={<OfficeAvatarSelect value={newAvatar} onChange={setNewAvatar} disabled={creatingAgent} />}
            agentRoleTitle={agentRoleTitle}
            newCompanyId={newAgentCompanyId || selectedCompanyId}
            editingAgentId={editingClientAgentId}
            connection={connectionEditor}
            notice={notice}
            busy={Boolean(running || knowledgeUploading || updatingClientAgentId || testingResponsibleAgentId)}
            onAgentRoleTitleChange={setAgentRoleTitle}
            onEdit={openClientAgentEdit}
            onEditClose={() => setEditingClientAgentId(null)}
            agentTemplateId={agentTemplateId}
            agents={agents}
            companies={companies}
            creating={creatingAgent}
            deletingAgentId={deletingAgentId}
            sectorName={agentSectorName}
            responsibleHumans={agentResponsibles}
            selectedAgentId={selectedAgentId}
            selectedCompanyId={selectedCompanyId}
            showForm={showAgentForm}
            testingAgentId={testingResponsibleAgentId}
            updatingAgentId={updatingClientAgentId}
            onAgentNameChange={setAgentName}
            onAgentTemplateChange={updateNewAgentTemplate}
            companyActivityLocked={Boolean(companyActivity)}
            onCancel={() => setShowAgentForm(false)}
            onClone={cloneWhatsappAgent}
            onCreate={createWhatsappAgent}
            onDelete={deleteWhatsappAgent}
            onSectorNameChange={setAgentSectorName}
            onResponsibleHumansChange={setAgentResponsibles}
            onSelectAgent={switchWhatsappAgent}
            onSelectCompany={id => { if (id !== newAgentCompanyId) setNewAgentChannels(normalizeAgentChannelConfig(undefined)); setNewAgentCompanyId(id); }}
            onStart={startNewClientAgent}
            onTestResponsibles={testWhatsappAgentResponsibles}
            onUpdate={updateWhatsappAgent}
            variant={variant}
          />
        ) : null}

        {agentTeam === "office" && !canManageInternalAgents ? null : <>

        {canManageInternalAgents ? (
          <InternalAgentsManager
            templateId={internalTemplateId}
            onTemplateChange={setInternalTemplateId}
            responsibleHumans={internalResponsibles}
            onResponsiblesChange={setInternalResponsibles}
            editResponsibles={internalEditResponsibles}
            onEditResponsiblesChange={setInternalEditResponsibles}
            editChannels={<AgentChannelSelector internal companyId={selectedCompanyId} config={internalEditChannels} onChange={setInternalEditChannels} whatsappConnected={isConnected} disabled={editingInternalAgent} />}
            agent={state?.agent ?? null}
            agentName={internalAgentName}
            agentRoleTitle={internalAgentRoleTitle}
            onAgentRoleTitleChange={setInternalAgentRoleTitle}
            connection={connectionEditor}
            notice={notice}
            busy={Boolean(running || editingInternalAgent || knowledgeUploading)}
            archiving={archivingInternalAgent}
            companies={companies}
            creating={creatingInternalAgent}
            editing={editingInternalAgent}
            editAutomationRoles={internalEditAutomationRoles}
            editDescription={internalEditDescription}
            editName={internalEditName}
            editPersonaName={internalEditPersonaName}
            editRoleTitle={internalEditRoleTitle}
            instance={state?.instance ?? null}
            sectorDescription={internalSectorDescription}
            sectorName={internalSectorName}
            selectedCompany={selectedCompany}
            selectedCompanyId={selectedCompanyId}
            showEdit={showInternalAgentEdit}
            showForm={showInternalAgentForm}
            onAgentNameChange={setInternalAgentName}
            onArchive={archiveInternalWhatsappAgent}
            onCancel={() => setShowInternalAgentForm(false)}
            onCreate={createInternalWhatsappAgent}
            onEditAutomationRoleChange={updateInternalAgentAutomationRole}
            onEditCancel={() => setShowInternalAgentEdit(false)}
            onEditDescriptionChange={setInternalEditDescription}
            onEditNameChange={setInternalEditName}
            onEditPersonaNameChange={setInternalEditPersonaName}
            onEditRoleTitleChange={setInternalEditRoleTitle}
            onEditSave={saveInternalAgentProfile}
            onEditStart={() => openInternalAgentEdit()}
            onSectorDescriptionChange={setInternalSectorDescription}
            onSectorNameChange={setInternalSectorName}
            onSelectCompany={switchWhatsappEntity}
            onStart={() => {
              if (running || knowledgeUploading || creatingInternalAgent || editingInternalAgent) return;
              if (settingsChanged && !window.confirm("Existem alterações não salvas. Continuar com o cadastro de outro agente?")) return;
              setShowInternalAgentEdit(false); setNotice(null); setShowInternalAgentForm(true);
            }}
            variant={variant}
          />
        ) : null}

        {state?.agent ? <>
        <WhatsappConsoleTabs
          activeTab={activeWhatsappTab}
          onChange={handleWhatsappTabChange}
          tabs={visibleWhatsappTabs}
          action={
            <WhatsappSaveAction
              changedAreas={[
                promptChanged ? "Prompt" : null,
                promptTemplateChanged ? "Modelo" : null,
                cloneProfileChanged ? "Personalidade" : null,
                qualificationChanged ? "CRM" : null,
                verifications.changed ? "Verificações" : null,
                channelConfigChanged ? "Canais" : null,
                behaviorChanged ? "Comportamento" : null,
              ].filter((area): area is string => Boolean(area))}
              promptTooLong={promptTooLong}
              saving={running === "save_settings"}
              disabled={!state.capability.schemaReady || !settingsChanged || promptTooLong}
              onSave={saveAgentSettings}
              onRestore={() => { applyWhatsappState(state); verifications.reset(); }}
            />
          }
        />

        {activeWhatsappTab === "prompt" ? (
        <Panel
          title="Prompt do agente"
          eyebrow="atendimento / vendas"
          action={<NeonBadge tone={promptChanged || promptTemplateChanged || cloneProfileChanged ? "amber" : "green"}>{promptChanged || promptTemplateChanged || cloneProfileChanged ? "alterado" : "salvo"}</NeonBadge>}
        >
          {state?.agent ? (
            <div className="grid gap-4">
              <div className="grid gap-4">
                <SectionGroup label="Partes do prompt">
                <GuidedPromptBuilder
                  config={promptTemplateDraft}
                  improving={promptAssistantRunning}
                  onChange={updatePromptTemplateDraft}
                  onImproveComplement={improveCompanyComplementWithAi}
                  knowledgeFiles={variant.hiddenTabs?.includes("files") ? null : (
                    <KnowledgeFilesPanel
                      files={state.knowledge.files}
                      knowledgeUploading={knowledgeUploading}
                      onUploadFile={uploadKnowledgeFile}
                    />
                  )}
                />

                <BehaviorSection title="Prompt do agente" icon={Bot} tone="aprendizado" description="Texto final que o agente segue. Ele já vem pronto pela atividade; edite só se quiser mudar algo.">
                  {promptTemplateDraft.mode === "automatic" ? (
                    <p className="rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 text-sm text-slate-700">
                      Gerado pela atividade <strong>{selectedActivity.label}</strong>. Se você editar o texto, ele passa a ser personalizado.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      <span>Prompt personalizado por você. Mudanças na atividade não alteram este texto.</span>
                      <button type="button" onClick={generatePromptFromTemplate} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 font-semibold text-blue-700 hover:bg-white">
                        <RefreshCcw className="h-4 w-4" />Voltar ao padrão da atividade
                      </button>
                    </div>
                  )}
                  <PromptBox
                    label="Prompt usado pelo agente"
                    description="Texto final enviado ao agente. Produtos e links cadastrados entram automaticamente no contexto do atendimento."
                    value={effectivePrompt}
                    maxLength={agentPromptMaxLength}
                    onChange={updatePromptDraft}
                    helper={promptHelper}
                  />
                  {promptTemplateDraft.mode === "automatic" ? (
                    <TextAreaField
                      label="O que o agente nunca deve fazer"
                      description="Limites específicos do seu negócio, além dos limites automáticos da ConnectyHub. Entra no prompt acima."
                      minHeight="72px"
                      placeholder="Ex.: não prometer prazo de entrega; não dar desconto sem falar comigo."
                      value={promptTemplateDraft.neverRules}
                      onChange={(neverRules) => updatePromptTemplateDraft({ neverRules })}
                    />
                  ) : null}
                </BehaviorSection>
                </SectionGroup>

              </div>
            </div>
          ) : (
            <NoAgentState />
          )}
        </Panel>
        ) : null}

      {state?.agent && activeWhatsappTab === "qualification" ? (
      <div className="mt-5">
        <Panel
          title="Qualificação do lead"
          eyebrow="crm / perguntas / score"
          action={<NeonBadge tone={qualificationChanged ? "amber" : "green"}>{qualificationChanged ? "alterado" : "salvo"}</NeonBadge>}
        >
          <div className="grid content-start gap-4">
            <SectionGroup label="Partes da qualificação">
            <LeadQualificationEditor
              config={qualificationDraft}
              entityLabel={variant.entityPromptLabel}
              onAddQuestion={addQualificationQuestion}
              onChange={updateQualificationDraft}
              onQuestionChange={updateQualificationQuestion}
              onRemoveQuestion={(id) => {
                removeQualificationQuestion(id);
                const linked = verifications.config.rules.filter((rule) => rule.questionId === id);
                if (linked.length) verifications.setConfig({ ...verifications.config, rules: verifications.config.rules.filter((rule) => !linked.includes(rule)) });
              }}
              verifications={verifications}
            />
            </SectionGroup>
          </div>
        </Panel>
      </div>
      ) : null}

      {state?.agent && activeWhatsappTab === "behavior" ? (
      <div className="mt-5">
        <Panel
          title="Comportamento do agente"
          eyebrow="controles do atendimento"
          action={<NeonBadge tone={behaviorChanged ? "amber" : "green"}>{behaviorChanged ? "alterado" : "salvo"}</NeonBadge>}
        >
          <div className="grid gap-3 sm:gap-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-900">
                <ChannelName channel="whatsapp" />
                <ChannelName channel="instagram_direct" />
                <ChannelName channel="facebook_messenger" />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">Estas preferências valem nos canais habilitados, conforme os recursos de cada rede. Para escolher onde o agente atende, abra <strong>Editar agente</strong>.</p>
            </div>
            <SectionGroup label="Partes do comportamento">
              <BehaviorSection title="Atendimento" icon={Headset} tone="atendimento" description="Como o agente aparece e quando ele pode responder.">
                <div className="flex flex-wrap gap-2">
                  {canManageInternalAgents ? <ToggleTile compact icon={Power} tone="atendimento" label="Agente ativo" description="Liga ou pausa o atendimento automático. Ao pausar, suas configurações ficam guardadas para a próxima ativação." checked={behaviorDraft.agentEnabled} onChange={() => updateBehavior("agentEnabled", !behaviorDraft.agentEnabled)} /> : null}
                  <ToggleTile compact icon={CheckCheck} tone="atendimento" label="Marcar como lido" description="Marca mensagens como lidas depois que o sistema processa a conversa." checked={behaviorDraft.markAsRead} onChange={() => updateBehavior("markAsRead", !behaviorDraft.markAsRead)} />
                  <ToggleTile compact icon={Store} tone="vendas" label="Atender na loja e nos produtos" description="Leva este agente às páginas públicas vinculadas. Ao pausar o agente, o atendimento na loja também pausa." checked={behaviorDraft.storefrontEnabled ?? false} onChange={() => updateBehavior("storefrontEnabled", !behaviorDraft.storefrontEnabled)} />
                </div>
                <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                <ModeSelector<WhatsappPresenceMode>
                  card
                  icon={Radio}
                  tone="atendimento"
                  title="Presença no WhatsApp"
                  help="Define como o agente aparece online antes, durante e depois do atendimento."
                  value={behaviorDraft.presenceMode}
                  options={[
                    { value: "focused", label: "Só ao responder", description: "Online ao responder", help: "Aparece online apenas quando está lendo, digitando, gravando ou enviando resposta." },
                    { value: "natural", label: "Natural", description: "Aparece às vezes", help: "Meio-termo: aparece online em alguns momentos ao redor da conversa, sem ficar online o tempo todo." },
                    { value: "always", label: "Sempre online", description: "Presença contínua", help: "Mantém a presença online. O horário de atendimento continua definindo quando o agente pode responder." },
                  ]}
                  onChange={updatePresenceMode}
                />
                {behaviorDraft.storefrontEnabled ? (
                  <ModeSelector<NonNullable<WhatsappBehaviorConfig["storefrontMode"]>>
                    card
                    icon={Store}
                    tone="vendas"
                    title="Atuação na loja"
                    help="Usa a identidade, a profissão e as regras deste agente na loja e nas páginas dos produtos."
                    value={behaviorDraft.storefrontMode ?? "assistant"}
                    options={[
                      { value: "observer", label: "Observador", description: "Só responde quando chamado" },
                      { value: "assistant", label: "Assistente", description: "Ajuda quando o cliente precisa" },
                      { value: "active_seller", label: "Vendedor ativo", description: "Puxa conversa e recomenda produtos" },
                    ]}
                    onChange={(value) => updateBehavior("storefrontMode", value)}
                  />
                ) : null}
                <FieldCard icon={Clock3} tone="tempo" title="Horário de atendimento" help="Quando ligado, o agente responde apenas dentro deste horário.">
                  <div className="flex flex-wrap items-center gap-2">
                    <ToggleTile compact icon={Clock3} tone="tempo" label={behaviorDraft.aiScheduleEnabled ? "Só neste horário" : "Qualquer horário"} checked={behaviorDraft.aiScheduleEnabled} onChange={() => updateBehavior("aiScheduleEnabled", !behaviorDraft.aiScheduleEnabled)} />
                    {behaviorDraft.aiScheduleEnabled ? (
                      <>
                        <label className="flex items-center gap-1.5 text-sm text-slate-600">
                          das
                          <input type="time" aria-label="Início do atendimento" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500" value={behaviorDraft.aiScheduleStart} onChange={(event) => updateBehavior("aiScheduleStart", event.target.value)} />
                        </label>
                        <label className="flex items-center gap-1.5 text-sm text-slate-600">
                          às
                          <input type="time" aria-label="Fim do atendimento" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500" value={behaviorDraft.aiScheduleEnd} onChange={(event) => updateBehavior("aiScheduleEnd", event.target.value)} />
                        </label>
                        <select aria-label="Fuso horário" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500" value={behaviorDraft.aiScheduleTimezone} onChange={(event) => updateBehavior("aiScheduleTimezone", event.target.value)}>
                          {brazilTimezoneOptions.some(([zone]) => zone === behaviorDraft.aiScheduleTimezone) ? null : <option value={behaviorDraft.aiScheduleTimezone}>{behaviorDraft.aiScheduleTimezone}</option>}
                          {brazilTimezoneOptions.map(([zone, label]) => <option key={zone} value={zone}>{label}</option>)}
                        </select>
                      </>
                    ) : null}
                  </div>
                </FieldCard>
                </div>
              </BehaviorSection>

              <BehaviorSection title="Voz do agente" tabLabel="Voz" icon={Mic} tone="voz" description="Escolhe a voz usada quando o agente responder em áudio.">
                <VoiceSelector
                  behavior={behaviorDraft}
                  companyId={selectedCompanyId}
                  defaultVoiceId={state.audio.defaultVoiceId}
                  errorMessage={state.audio.errorMessage}
                  entityIdKey={variant.entityIdKey}
                  endpoint={variant.endpoints.voices}
                  cloneEnabled={variant.voiceCloneEnabled}
                  voices={state.audio.voices}
                  onCloned={applyClonedVoice}
                  onSelect={selectAudioVoice}
                  onSettingsChange={(value) => updateBehavior("audioStudioSettings", value)}
                />
              </BehaviorSection>

              <BehaviorSection title="Conversa" icon={MessagesSquare} tone="conversa" description="Formato, tom e estilo das respostas.">
                <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                <CloneProfileEditor
                  profile={cloneProfileDraft.useAgentName ? { ...cloneProfileDraft, displayName: selectedAgentNameNormalized } : cloneProfileDraft}
                  importStatus={state.agent.cloneProfileImport}
                  importing={running === "generate_clone_profile_from_history"}
                  canImport={Boolean(state.instance?.tokenReady)}
                  onGenerateFromHistory={generateCloneProfileFromHistory}
                  onDisableHistory={() => {
                    // Back to the activity's own way of writing; the owner's name choice is kept.
                    setCloneProfileDraft((current) => ({ ...createActivityCloneProfile(promptTemplateDraft.templateId, selectedAgentNameNormalized),
                      useAgentName: current.useAgentName, displayName: current.useAgentName ? selectedAgentNameNormalized : current.displayName }));
                    setNotice({ tone: "success", message: "O agente volta a escrever no jeito da atividade. Clique em Salvar tudo para aplicar." });
                  }}
                  onChange={updateCloneProfileDraft}
                />
                <ModeSelector<WhatsappResponseMode>
                  card
                  icon={MessageSquareText}
                  tone="conversa"
                  title="Responder em"
                  help="Define se o agente responde por texto, áudio ou segue o formato usado pelo lead."
                  value={behaviorDraft.responseMode}
                  options={[
                    { value: "text", label: "Texto", description: "Responde por texto", help: "Mesmo se o lead mandar áudio, o agente responde em texto." },
                    { value: "audio", label: "Áudio", description: "Prefere áudio", help: "O agente gera áudio com a voz selecionada sempre que possível." },
                    { value: "mirror", label: "Igual ao lead", description: "Segue o lead", help: "Se o lead mandar áudio, responde em áudio; se mandar texto, responde em texto." },
                  ]}
                  onChange={(value) => updateBehavior("responseMode", value)}
                />
                <ModeSelector<WhatsappBehaviorConfig["conversationStyle"]>
                  card
                  icon={Palette}
                  tone="estilo"
                  title="Estilo"
                  help="Nível de formalidade da conversa."
                  value={behaviorDraft.conversationStyle}
                  options={[
                    { value: "discreet", label: "Discreto", description: "Formal e cuidadoso", help: "Reações discretas; não envia figurinhas." },
                    { value: "balanced", label: "Equilibrado", description: "Consultivo e próximo", help: "Conversa profissional, sem intimidade excessiva." },
                    { value: "warm", label: "Descontraído", description: "Leve e acolhedor", help: "Acompanha a abertura do cliente sem perder o foco do atendimento." },
                  ]}
                  onChange={(value) => updateBehavior("conversationStyle", value)}
                />
                <ModeSelector<WhatsappRapportMode>
                  card
                  icon={HeartHandshake}
                  tone="estilo"
                  title="Adaptar ao jeito do lead"
                  help="Controla quanto o agente adapta linguagem, formalidade e tom ao perfil do lead."
                  value={behaviorDraft.adaptiveRapportMode}
                  options={[
                    { value: "off", label: "Não", description: "Usa o tom do prompt", help: "Mantém exatamente o tom definido no prompt do agente." },
                    { value: "soft", label: "Um pouco", description: "Adapta leve", help: "Ajusta pequenas escolhas de linguagem sem mudar o estilo principal." },
                    { value: "strong", label: "Bastante", description: "Adapta mais", help: "Adapta com mais força a linguagem do lead quando fizer sentido." },
                  ]}
                  onChange={(value) => updateBehavior("adaptiveRapportMode", value)}
                />
                <ModeSelector<WhatsappQuoteReplyMode>
                  card
                  icon={Quote}
                  tone="conversa"
                  title="Citar mensagens"
                  help="Controla quando a resposta sai citando uma mensagem específica do lead."
                  value={behaviorDraft.quoteReplyMode}
                  options={[
                    { value: "off", label: "Não citar", description: "Não cita", help: "O agente responde sem usar a citação do WhatsApp." },
                    { value: "smart", label: "Quando ajudar", description: "Só quando ajuda", help: "Cita apenas quando o lead enviou várias mensagens independentes, áudios ou perguntas separadas." },
                    { value: "always", label: "Sempre", description: "Cita tudo", help: "Toda resposta cita a última mensagem do lead." },
                  ]}
                  onChange={updateQuoteReplyMode}
                />
                </div>
                <AiDisclosureChoice
                  value={behaviorDraft.aiDisclosureMode}
                  onChange={(value) => {
                    updateBehavior("aiDisclosureMode", value);
                    updateBehavior("identityGuard", value === "clone_persona");
                  }}
                />
              </BehaviorSection>

              <BehaviorSection title="Detalhes" icon={Sparkles} tone="emoji" description="Pequenos toques que deixam a conversa mais natural. Emojis no texto, reações e figurinhas são recursos diferentes.">
                <div className="flex flex-wrap gap-2">
                  <ToggleTile compact icon={SmilePlus} tone="emoji" label="Reagir com emoji" description="Reage a mensagens do lead com emoji contextual antes de responder." checked={behaviorDraft.emojiReactions} onChange={() => updateBehavior("emojiReactions", !behaviorDraft.emojiReactions)} />
                  <ToggleTile compact icon={Smile} tone="estilo" label="Emojis no texto" description="Permite emojis no texto. Não altera as reações presas às mensagens." checked={behaviorDraft.textEmojis} onChange={() => updateBehavior("textEmojis", !behaviorDraft.textEmojis)} />
                  <ToggleTile compact icon={Forward} tone="midia" label="Mídia proativa" description="Permite que o agente envie imagens, catálogos ou mídias relevantes de forma espontânea." checked={behaviorDraft.proactiveMedia} onChange={() => updateBehavior("proactiveMedia", !behaviorDraft.proactiveMedia)} />
                  <ToggleTile compact icon={Coffee} tone="vendas" label="Conversa leve" description="Permite um breve papo informal quando o cliente der abertura." checked={behaviorDraft.smallTalk} onChange={() => updateBehavior("smallTalk", !behaviorDraft.smallTalk)} />
                </div>
              </BehaviorSection>

              <BehaviorSection title="Mídias" icon={ImageIcon} tone="midia" description="Fotos, vídeos e documentos que a IA pode olhar antes de responder.">
                <div className="flex flex-wrap gap-2">
                  <ToggleTile compact icon={ImageIcon} tone="midia" label="Analisar mídias" description="O agente olha fotos, vídeos e documentos enviados pelo lead. Desligado, ele pede ao lead que descreva o que enviou. Áudios continuam sendo transcritos." checked={behaviorDraft.mediaAnalysis} onChange={() => updateBehavior("mediaAnalysis", !behaviorDraft.mediaAnalysis)} />
                </div>
                {behaviorDraft.mediaAnalysis ? (
                  <div className="grid max-w-2xl gap-2 sm:grid-cols-3">
                    <NumberField label="Imagens" description="Máximo de imagens analisadas quando o lead envia várias mídias juntas." value={behaviorDraft.mediaBatchImageLimit} min={1} max={20} onChange={(value) => updateBehavior("mediaBatchImageLimit", value)} />
                    <NumberField label="Vídeos" description="Máximo de vídeos analisados em um mesmo lote de mensagens." value={behaviorDraft.mediaBatchVideoLimit} min={1} max={5} onChange={(value) => updateBehavior("mediaBatchVideoLimit", value)} />
                    <NumberField label="Documentos" description="Máximo de documentos analisados em um mesmo lote de mensagens." value={behaviorDraft.mediaBatchDocumentLimit} min={1} max={8} onChange={(value) => updateBehavior("mediaBatchDocumentLimit", value)} />
                  </div>
                ) : null}
              </BehaviorSection>

              <BehaviorSection title="Aprendizados" icon={Brain} tone="aprendizado" description="O agente registra o que funciona nas conversas reais e melhora com o tempo.">
                <div className="flex flex-wrap items-center gap-2">
                  <ToggleTile compact icon={Brain} tone="aprendizado" label="Aprender com as conversas" description="Registra padrões de atendimento. A análise usa IA e consome créditos conforme o uso." checked={behaviorDraft.cloneMemory} onChange={() => updateBehavior("cloneMemory", !behaviorDraft.cloneMemory)} />
                  <span className="text-xs text-slate-500">Usa IA e consome créditos conforme o uso.</span>
                </div>
                <LearningCurve history={state.learningHistory} enabled={behaviorDraft.cloneMemory} />
                <CloneMemoryPanel
                  memory={state.agent.cloneMemory}
                  enabled={behaviorDraft.cloneMemory}
                  busy={running === "discard_clone_lesson" || running === "clear_legacy_clone_memory"}
                  onDiscardLesson={(lessonId) => void runAction("discard_clone_lesson", { lessonId })}
                  onClearLegacy={() => { if (window.confirm("Apagar os aprendizados antigos sem origem? Os aprendizados novos continuam.")) void runAction("clear_legacy_clone_memory"); }}
                />
                {canManageInternalAgents ? (
                  <>
                    <ToggleTile icon={CheckCircle2} tone="aprendizado" label="Avaliar qualidade" description="Registra indicadores automáticos após as respostas, sem precisar ativar um modo de teste." checked={behaviorDraft.qualityMetrics} onChange={() => updateBehavior("qualityMetrics", !behaviorDraft.qualityMetrics)} />
                    <CloneRealTestPanel summary={state.cloneTest} enabled={behaviorDraft.qualityMetrics} />
                  </>
                ) : null}
              </BehaviorSection>
            </SectionGroup>

          </div>
        </Panel>
      </div>
      ) : null}

        </> : null}
        </>}
      </>
      )}
    </>
  );
}

async function fetchWhatsappState(variant: WhatsappConsoleVariant, entityId?: string) {
  const queryKey = variant.entityIdKey === "companyId" ? "agentId" : variant.entityIdKey;
  const query = entityId ? `?${queryKey}=${encodeURIComponent(entityId)}` : "";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${variant.endpoints.state}${query}`, { cache: "no-store", signal: controller.signal });
    const data = (await response.json().catch(() => null)) as (WhatsappState & { error?: string }) | null;

    if (!response.ok || !data) {
      throw new Error(data?.error ?? "Não foi possível carregar o WhatsApp.");
    }

    return data;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("O WhatsApp demorou para carregar. Atualize a página ou tente novamente em alguns segundos.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function createEmptyAgentAutomationRoles(): AgentAutomationRoles {
  return {
    signup_whatsapp_verification: false,
    trial_welcome: false,
    trial_conversion: false,
  };
}

function normalizeAgentAutomationRoles(value: AgentAutomationRoles | null | undefined): AgentAutomationRoles {
  const empty = createEmptyAgentAutomationRoles();

  return {
    signup_whatsapp_verification: value?.signup_whatsapp_verification ?? empty.signup_whatsapp_verification,
    trial_welcome: value?.trial_welcome ?? empty.trial_welcome,
    trial_conversion: value?.trial_conversion ?? empty.trial_conversion,
  };
}

function isBehaviorEqual(left: WhatsappBehaviorConfig, right: WhatsappBehaviorConfig) {
  return JSON.stringify(normalizeWhatsappBehaviorSettings(left)) === JSON.stringify(normalizeWhatsappBehaviorSettings(right));
}

function isAgentChannelConfigEqual(left: AgentChannelConfig, right: AgentChannelConfig) {
  return JSON.stringify(normalizeAgentChannelConfig(left)) === JSON.stringify(normalizeAgentChannelConfig(right));
}

function isCloneProfileEqual(left: WhatsappCloneProfile, right: WhatsappCloneProfile) {
  return JSON.stringify(normalizeWhatsappCloneProfile(left)) === JSON.stringify(normalizeWhatsappCloneProfile(right));
}



function NoticeBar({ notice }: { notice: Notice }) {
  const colors = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    error: "border-rose-200 bg-rose-50 text-rose-700",
  } satisfies Record<Notice["tone"], string>;

  return (
    <div className={cn("mb-5 rounded-xl border px-4 py-3 text-sm leading-5", colors[notice.tone])}>
      {notice.message}
    </div>
  );
}

function MetaChannelsComingSoonModal({
  channelLabel,
  onClose,
}: {
  channelLabel: string;
  onClose: () => void;
}) {
  return (
    <DialogFrame onClose={onClose}
      aria-labelledby="meta-coming-soon-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      role="dialog"
      tabIndex={0}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border p-5 text-left shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        style={{ background: "var(--ch-surface)", borderColor: "rgba(var(--ch-brand-primary-rgb),0.22)" }}
      >
        <button
          aria-label="Fechar aviso"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
          onClick={onClose}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>

        <div
          className="grid h-12 w-12 place-items-center rounded-2xl"
          style={{ background: "rgba(var(--ch-brand-primary-rgb),0.10)", color: "var(--ch-brand-primary)" }}
        >
          <MessageCircle className="h-6 w-6" />
        </div>

        <p className="mt-4 text-sm font-semibold text-blue-700">
          Em breve
        </p>
        <h3 id="meta-coming-soon-title" className="mt-2 pr-8 text-lg font-semibold" style={{ color: "var(--ch-text)" }}>
          {metaFeatureComingSoonTitle}
        </h3>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {metaFeatureComingSoonMessage}
        </p>
        <p className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-700">
          Canal selecionado: {channelLabel}. O atendimento principal continua liberado pelo WhatsApp.
        </p>

        <button
          className="mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
          onClick={onClose}
          type="button"
        >
          Entendi
        </button>
      </div>
    </DialogFrame>
  );
}

function buildRuntimeAlertNotifications(alerts: RuntimeAlert[]): ConnectyShellNotification[] {
  return alerts.slice(0, 10).map((alert) => ({
    id: alert.id,
    title: "Protecao entre instâncias",
    description: alert.inputPreview
      ? `Mensagem recebida: ${alert.inputPreview}`
      : alert.outputSummary || alert.message,
    meta: `${formatPhone(alert.phoneNumber ?? alert.providerChatId)} / ${formatDate(alert.occurredAt)} / IA não acionada`,
    occurredAt: alert.occurredAt,
    tone: "amber",
  }));
}

function LoadingState() {
  return (
    <Panel title="WhatsApp" eyebrow="carregando">
      <div className="grid min-h-[280px] place-items-center px-4 py-8">
        <InfinityLoader
          label="Carregando agente WhatsApp..."
          description="Preparando conexão, prompt e comportamento."
          size="md"
        />
      </div>
    </Panel>
  );
}

function CompanyRequiredState({ variant }: { variant: WhatsappConsoleVariant }) {
  return (
    <Panel title={`${entityWith(variant, "Nenhum", "Nenhuma")} ${variant.entitySingular === "empresa" ? "cadastrada" : "cadastrado"}`} eyebrow="primeiro passo">
      <div className="grid min-h-[280px] place-items-center text-center">
        <div className="max-w-sm">
          <div
            className="mx-auto grid h-14 w-14 place-items-center rounded-2xl"
            style={{ background: "rgba(var(--ch-whatsapp-rgb),0.10)", color: "var(--ch-whatsapp-deep)" }}
          >
            <Building2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-[16px] font-semibold" style={{ color: "var(--ch-text)" }}>{variant.missingEntityTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {variant.missingEntityDescription}
          </p>
          <Link
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition hover:brightness-110"
            href={variant.missingEntityHref}
            style={{ background: "#1d4ed8" }}
          >
            <Plus className="h-4 w-4" />
            {variant.missingEntityAction}
          </Link>
        </div>
      </div>
    </Panel>
  );
}

const whatsappConsoleTabs: Array<{
  id: WhatsappConsoleTab;
  label: string;
  description: string;
  icon: LucideIcon;
  comingSoon?: boolean;
}> = [
  { id: "prompt", label: "Prompt", description: "Texto do agente", icon: PenLine },
  { id: "qualification", label: "Qualificação", description: "CRM e score", icon: CheckCircle2 },
  { id: "behavior", label: "Comportamento", description: "WhatsApp, Instagram Direct e Messenger", icon: Shuffle },
];

/** Save button that sits on the tab row; shows a short note only when something is pending. */
function WhatsappSaveAction({
  changedAreas,
  promptTooLong,
  saving,
  disabled,
  onSave,
  onRestore,
}: {
  changedAreas: string[];
  promptTooLong: boolean;
  saving: boolean;
  disabled: boolean;
  onSave: () => void;
  onRestore?: () => void;
}) {
  const note = promptTooLong ? "Prompt longo" : changedAreas.length ? `Pendentes: ${changedAreas.join(", ")}` : null;
  return (
    <div className="flex min-w-0 items-center justify-end gap-2">
      {note ? <span className="hidden min-w-0 truncate text-xs font-semibold sm:inline" style={{ color: "var(--ch-warning)" }} title={note}>{note}</span> : null}
      {changedAreas.length && onRestore ? (
        <button type="button" onClick={onRestore} disabled={saving} title="Desfaz o que ainda não foi salvo e volta para a configuração atual." className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-700 disabled:opacity-50">
          <RefreshCcw className="h-4 w-4" /><span className="hidden lg:inline">Desfazer</span>
        </button>
      ) : null}
      {/* Phone: icon-only button on the tab row; a dot marks unsaved changes. */}
      <button
        type="button"
        onClick={onSave}
        disabled={disabled || saving}
        aria-label={note ? `Salvar tudo (${note})` : "Salvar tudo"}
        title={note ?? "Salvar tudo"}
        data-connecty-contrast="dark"
        className="connecty-dark-action relative grid size-10 shrink-0 place-items-center rounded-xl text-white transition disabled:cursor-not-allowed disabled:opacity-60 sm:hidden"
        style={{ background: "#1d4ed8" }}
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {note ? <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full ring-2 ring-white" style={{ background: "var(--ch-warning)" }} /> : null}
      </button>
      <div className="hidden shrink-0 sm:block">
        <ActionButton
          compact
          icon={Wand2}
          label="Salvar tudo"
          description="Salva as alterações deste agente nos canais habilitados."
          disabled={disabled}
          loading={saving}
          onClick={onSave}
        />
      </div>
    </div>
  );
}

function WhatsappConsoleTabs({
  activeTab,
  onChange,
  tabs,
  action,
}: {
  activeTab: WhatsappConsoleTab;
  onChange: (tab: WhatsappConsoleTab) => void;
  tabs: typeof whatsappConsoleTabs;
  action?: ReactNode;
}) {
  return (
    <div
      className="sticky top-[68px] z-20 mb-3 flex items-center gap-1 rounded-xl border p-1 sm:top-3 sm:mb-4"
      style={{ background: "var(--ch-panel)", borderColor: "var(--ch-border-strong)" }}
    >
      <div role="tablist" aria-label="Configurações do agente" className="grid min-w-0 flex-1 grid-cols-[0.8fr_1fr_1.2fr] gap-1 sm:grid-cols-3 lg:max-w-[720px]">
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          const comingSoon = tab.comingSoon && metaFeatureLaunchPaused;
          const Icon = tab.icon;
          const activeStyle = getWhatsappTabActiveStyle(tab.id);

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-current={active ? "page" : undefined}
              data-connecty-contrast={active ? "dark" : undefined}
              className={cn(
                "flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 text-center transition sm:flex-row sm:justify-start sm:gap-2 sm:px-2 sm:text-left lg:px-3",
                active
                  ? "connecty-dark-action text-white ring-1 ring-white/25"
                  : comingSoon
                    ? "text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                    : "text-slate-600 hover:bg-blue-50 hover:text-blue-700",
              )}
              style={active ? activeStyle : comingSoon ? { border: "1px solid rgba(var(--ch-brand-primary-rgb),0.24)" } : undefined}
              onClick={() => onChange(tab.id)}
            >
              <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-lg size-6 sm:size-8",
                active ? "bg-white" : tab.id==="prompt"?"bg-violet-50":tab.id==="qualification"?"bg-emerald-50":"bg-blue-50",
                tab.id==="behavior" && "max-sm:hidden")}>
                <Icon className="size-4 sm:size-[18px]" style={{stroke:tab.id==="prompt"?"#7c3aed":tab.id==="qualification"?"#047857":"#2563eb"}} strokeWidth={2.25} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="flex min-w-0 items-center justify-center gap-1.5 sm:justify-start">
                  <span className={cn("block truncate text-[11px] min-[380px]:text-xs sm:text-sm font-semibold leading-4", active ? "text-white" : "text-slate-800")}>{tab.label}</span>
                  {comingSoon ? (
                    <span className="shrink-0 rounded-xl bg-amber-100 px-1.5 py-0.5 text-sm font-semibold leading-none text-amber-700">
                      Em breve
                    </span>
                  ) : null}
                </span>
                {tab.id === "behavior" ? (
                  <span className="order-first mb-1 flex items-center justify-center sm:order-last sm:mb-0 sm:mt-0.5 sm:justify-start">
                    <span className="inline-flex rounded-full bg-white px-1.5 py-0.5" title="WhatsApp, Instagram Direct e Messenger">
                      <AttendanceChannelIconMark icon="whatsapp" />
                      <span className="sr-only">WhatsApp, Instagram Direct e Messenger</span>
                    </span>
                  </span>
                ) : <span className={cn("mt-0.5 hidden truncate text-sm sm:block", active ? "text-white/75" : "text-slate-500")}>{tab.description}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {action ? <div className="shrink-0 px-1 pb-1 sm:pb-0">{action}</div> : null}
    </div>
  );
}

function getWhatsappTabActiveStyle(tab: WhatsappConsoleTab) {
  if (tab === "connection") {
    return {
      background: "#1d4ed8",
      boxShadow: "0 10px 24px rgba(29,78,216,0.18)",
    };
  }

  if (tab === "prompt" || tab === "behavior" || tab === "files") {
    return {
      background: "#1d4ed8",
      boxShadow: "0 10px 24px rgba(29,78,216,0.18)",
    };
  }

  return {
    background: "#1d4ed8",
    boxShadow: "0 10px 24px rgba(29,78,216,0.18)",
  };
}

function getAgentConnectionIndicator(status: string | null | undefined) {
  if (status === "connected") return { label: "Online", className: "bg-emerald-500/10 text-emerald-700" };
  if (status === "qr_pending") return { label: "Conectando", className: "bg-amber-500/10 text-amber-700" };
  if (!status) return { label: "Indisponível", className: "bg-slate-100 text-slate-500" };
  return { label: "Offline", className: "bg-rose-500/10 text-rose-700" };
}

type AgentPowerState = { agentId: string; enabled: boolean; busy: boolean; disabled: boolean; onToggle: (next: boolean) => void };

/** Botão redondo de ligar/desligar: verde ligado, vermelho desligado. Desligar pede confirmação na própria tela. */
function AgentPowerButton({ power, agentName, size = "card" }: { power: AgentPowerState; agentName: string; size?: "card" | "panel" }) {
  const [confirming, setConfirming] = useState(false);
  const { enabled, busy, disabled } = power;
  const label = enabled ? "Ligado" : "Desligado";
  const toggle = () => {
    if (enabled && !confirming) { setConfirming(true); return; }
    setConfirming(false);
    power.onToggle(!enabled);
  };
  const round = (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled || busy}
      aria-pressed={enabled}
      aria-label={enabled ? `Desligar o agente ${agentName}` : `Ligar o agente ${agentName}`}
      title={enabled ? "Agente ligado. Clique para desligar." : "Agente desligado. Clique para ligar."}
      className={cn(
        "grid shrink-0 place-items-center rounded-full border-2 text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60",
        size === "panel" ? "size-12" : "size-8",
        enabled ? "border-emerald-700 bg-emerald-500 shadow-emerald-500/40" : "border-rose-700 bg-rose-500 shadow-rose-500/40",
      )}
    >
      {busy ? <Loader2 className={cn("animate-spin", size === "panel" ? "size-5" : "size-4")} /> : <Power className={size === "panel" ? "size-6" : "size-4"} strokeWidth={2.6} />}
    </button>
  );
  const confirm = confirming ? (
    <span role="alert" className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-xs font-semibold text-rose-700 shadow-sm">
      Desligar?
      <button type="button" className="rounded-md bg-rose-600 px-2 py-0.5 text-white hover:bg-rose-700" onClick={toggle}>Sim</button>
      <button type="button" className="rounded-md px-2 py-0.5 text-slate-600 hover:bg-slate-100" onClick={() => setConfirming(false)}>Não</button>
    </span>
  ) : null;

  if (size === "panel") {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        {round}
        <span className="min-w-0 flex-1">
          <span className={cn("block text-sm font-semibold", enabled ? "text-emerald-700" : "text-rose-700")}>Agente {label.toLowerCase()}</span>
          <span className="block text-xs text-slate-500">{enabled ? "Responde automaticamente as conversas." : "Não responde sozinho. As configurações ficam guardadas."}</span>
        </span>
        {confirm}
      </div>
    );
  }
  return (
    <span className="flex items-center gap-1">
      {confirm ?? round}
    </span>
  );
}

type SetupStep = { label: string; done: boolean; hint: string; disabled?: boolean; onClick?: () => void };

/** Passos da configuração inicial em uma faixa estreita: número (ou ✓) e nome, com a explicação na dica. */
function SetupStepsStrip({ steps }: { steps: SetupStep[] }) {
  return (
    <ol aria-label="Configuração inicial" className="flex flex-wrap items-center gap-1 text-xs">
      {steps.map((step, index) => {
        const content = (
          <>
            <span className={cn("grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold", step.done ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700")}>
              {step.done ? <Check className="size-3" /> : index + 1}
            </span>
            <span className={cn("font-semibold", step.done ? "text-slate-500" : "text-slate-800")}>{step.label}</span>
          </>
        );
        return (
          <li key={step.label} className="flex items-center gap-1">
            {index > 0 ? <span aria-hidden="true" className="h-px w-3 bg-slate-300" /> : null}
            {step.onClick ? (
              <button type="button" title={step.hint} disabled={step.disabled} onClick={step.onClick} className="inline-flex min-h-7 items-center gap-1.5 rounded-full px-2 transition hover:bg-blue-50 disabled:opacity-50">
                {content}
              </button>
            ) : (
              <span title={step.hint} className="inline-flex min-h-7 items-center gap-1.5 px-2">{content}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function ClientAgentsManager({
  team,
  onTeamChange,
  setupSteps,
  agentPower,
  newChannels, editChannels,
  avatarField,
  agentName,
  agentRoleTitle,
  newCompanyId,
  editingAgentId,
  connection,
  notice,
  busy,
  onAgentRoleTitleChange,
  onEdit,
  onEditClose,
  agentTemplateId,
  agents,
  companies,
  creating,
  deletingAgentId,
  responsibleHumans,
  sectorName,
  selectedAgentId,
  selectedCompanyId,
  showForm,
  testingAgentId,
  updatingAgentId,
  onAgentNameChange,
  onAgentTemplateChange,
  companyActivityLocked = false,
  onCancel,
  onClone,
  onCreate,
  onDelete,
  onResponsibleHumansChange,
  onSectorNameChange,
  onSelectAgent,
  onStart,
  onTestResponsibles,
  onUpdate,
  variant,
}: {
  team: "whatsapp" | "office";
  onTeamChange: (team: "whatsapp" | "office") => void;
  setupSteps?: ReactNode;
  agentPower?: AgentPowerState | null;
  newChannels: ReactNode; editChannels: ReactNode;
  avatarField: ReactNode;
  agentName: string;
  agentRoleTitle: string;
  newCompanyId: string;
  editingAgentId: string | null;
  connection: ReactNode;
  notice: Notice | null;
  busy: boolean;
  onAgentRoleTitleChange: (value: string) => void;
  onEdit: (agent: ClientWhatsappAgent) => Promise<void>;
  onEditClose: () => void;
  agentTemplateId: AgentPromptTemplateId;
  agents: ClientWhatsappAgent[];
  companies: ClientCompany[];
  creating: boolean;
  deletingAgentId: string | null;
  responsibleHumans: ResponsibleHumanDraft[];
  sectorName: string;
  selectedAgentId: string;
  selectedCompanyId: string;
  showForm: boolean;
  testingAgentId: string | null;
  updatingAgentId: string | null;
  onAgentNameChange: (value: string) => void;
  onAgentTemplateChange: (value: string) => void;
  companyActivityLocked?: boolean;
  onCancel: () => void;
  onClone: (sourceAgentId: string, input: { companyId: string; name: string; sectorName: string }) => Promise<void>;
  onCreate: () => void;
  onDelete: (agent: ClientWhatsappAgent) => Promise<void>;
  onResponsibleHumansChange: (drafts: ResponsibleHumanDraft[]) => void;
  onSectorNameChange: (value: string) => void;
  onSelectAgent: (value: string) => void;
  onSelectCompany: (value: string) => void;
  onStart: () => void;
  onTestResponsibles: (agent: ClientWhatsappAgent, drafts?: ResponsibleHumanDraft[]) => Promise<void>;
  onUpdate: (agentId: string, input: {
    officeAvatar: OfficeAvatar;
    companyId: string;
    name: string;
    sectorName: string;
    roleTitle: string;
    prompt: string;
    responsibleHumans: ResponsibleHumanDraft[];
  }) => Promise<void>;
  variant: WhatsappConsoleVariant;
}) {
  const [cloneSourceId, setCloneSourceId] = useState<string | null>(null);
  const [cloneCompanyId, setCloneCompanyId] = useState(selectedCompanyId);
  const [cloneName, setCloneName] = useState("");
  const [cloneSectorName, setCloneSectorName] = useState("");
  const cloneSource = agents.find((agent) => agent.id === cloneSourceId) ?? null;
  const editingAgent = agents.find((agent) => agent.id === editingAgentId) ?? null;
  const createFormComplete = Boolean(
    newCompanyId
      && agentRoleTitle.trim()
      && agentName.trim()
      && sectorName.trim()
      && isResponsibleHumansDraftComplete(responsibleHumans),
  );

  function openClone(agent: ClientWhatsappAgent) {
    setCloneSourceId(agent.id);
    setCloneCompanyId(agent.companyId);
    setCloneName(`Copia de ${agent.name}`);
    setCloneSectorName(agent.sectorName);
    onEditClose();
  }

  async function submitClone() {
    if (!cloneSource) return;

    await onClone(cloneSource.id, {
      companyId: cloneCompanyId || cloneSource.companyId,
      name: cloneName || `Copia de ${cloneSource.name}`,
      sectorName: cloneSectorName || cloneSource.sectorName,
    });
    setCloneSourceId(null);
  }

  return (
    <Panel
      title="Agentes"
      eyebrow="escolher / criar / clonar"
      titleAside={<div role="tablist" aria-label="Equipe" className="flex items-center gap-1">
        {([["whatsapp", "Agentes de WhatsApp", MessageCircle], ["office", "Agentes do escritório", Building2]] as const).map(([id, label, Icon]) =>
          <button key={id} type="button" role="tab" aria-selected={team === id} onClick={() => onTeamChange(id)}
            className={"inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[15px] font-semibold transition " + (team === id ? "bg-blue-50 text-blue-800" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800")}>
            <Icon className="size-[18px]" aria-hidden="true" />{label}</button>)}
      </div>}
      action={team === "office" ? undefined : <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{setupSteps}<NeonBadge tone="cyan">{agents.length === 1 ? "1 agente" : `${agents.length.toLocaleString("pt-BR")} agentes`}</NeonBadge></div>}
      className="mb-3 sm:mb-4"
    >
      {team === "office" ? <OfficeAgentsPanel companyId={selectedCompanyId || null} /> : <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start">
        <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] items-start gap-3">
          {agents.length > 0 ? agents.map((agent) => {
            const active = agent.id === selectedAgentId;
            const connectionIndicator = getAgentConnectionIndicator(agent.whatsappStatus);
            const deleting = deletingAgentId === agent.id;
            const testing = testingAgentId === agent.id;
            const updating = updatingAgentId === agent.id;

            return (
              <div key={agent.id} className="grid min-w-0 gap-2">
                <div
                  className="relative min-w-0 overflow-hidden rounded-xl border p-2.5 transition"
                  style={{
                    background: active ? "rgba(var(--ch-accent-rgb),0.12)" : "var(--ch-panel-2)",
                    borderColor: active ? "rgba(var(--ch-accent-rgb),0.58)" : "var(--ch-border)",
                    boxShadow: active ? "0 0 24px rgba(var(--ch-accent-rgb),0.12)" : "none",
                  }}
                >
                  <button
                    type="button"
                    aria-label={`Selecionar agente ${agent.name}`}
                    title={`${agent.name} · ${summarizeResponsibleHumans(agent.responsibleHumans, agent.responsibleHuman)}`}
                    aria-pressed={active}
                    disabled={busy || creating || deleting || updating}
                    onClick={() => onSelectAgent(agent.id)}
                    className="absolute inset-0 rounded-xl outline-none hover:bg-blue-500/5 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed"
                  />
                  <div className="pointer-events-none relative flex items-center gap-2">
                    <Avatar className="size-9">
                      {agent.avatarUrl ? <AvatarImage src={agent.avatarUrl} alt={agent.avatarAlt || `Foto de ${agent.name}`} /> : null}
                      <AvatarFallback>{getInitials(agent.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>
                        {agent.name}
                      </p>
                      <p className="truncate text-xs text-slate-500" title={`${agent.companyName} / ${agent.sectorName}`}>
                        {agent.companyName} / {agent.sectorName}
                      </p>
                    </div>
                    <span aria-label={`WhatsApp ${connectionIndicator.label}`} className={cn("inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[9px]", connectionIndicator.className)}>
                      <span className="size-1.5 rounded-full bg-current" />{connectionIndicator.label}
                    </span>
                    {agentPower && agentPower.agentId === agent.id ? (
                      <span className="pointer-events-auto relative">
                        <AgentPowerButton power={agentPower} agentName={agent.name} />
                      </span>
                    ) : null}
                  </div>
                  <div className="relative mt-2 grid min-w-0 grid-cols-2 gap-1 sm:grid-cols-4">
                    <SecondaryAction
                      compact
                      icon={PenLine}
                      label="Editar"
                      disabled={busy || creating || deleting || updating}
                      loading={updating}
                      onClick={() => onEdit(agent)}
                    />
                    <SecondaryAction
                      compact
                      icon={UserRound}
                      label="Testar"
                      disabled={busy || creating || deleting || testing}
                      loading={testing}
                      onClick={() => onTestResponsibles(agent)}
                    />
                    <SecondaryAction
                      compact
                      icon={Copy}
                      label="Clonar"
                      disabled={busy || creating || deleting || updating}
                      onClick={() => openClone(agent)}
                    />
                    <SecondaryAction
                      compact
                      icon={Trash2}
                      label="Excluir"
                      loading={deleting}
                      disabled={busy || creating || updating}
                      tone="danger"
                      onClick={() => onDelete(agent)}
                    />
                  </div>
                </div>

              </div>
            );
          }) : (
            <div className="rounded-xl border p-4 text-sm text-slate-500" style={{ background: "var(--ch-panel-2)", borderColor: "var(--ch-border)" }}>
              Nenhum agente criado ainda. Crie o primeiro agente para liberar conexão, prompt e comportamento.
            </div>
          )}
        </div>

        <ActionButton
          icon={Plus}
          label={showForm ? "Formulário aberto" : "Novo agente"}
          disabled={busy || showForm || creating}
          tone="ai"
          onClick={onStart}
        />
      </div>}

      {team === "whatsapp" && showForm ? (
        <AgentSetupDialog title="Novo agente" busy={creating || busy} notice={notice} onClose={onCancel}>
        <div className="space-y-4">
        <fieldset disabled={busy || creating || busy} className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {/* The agent belongs to the company the panel is working on; switching companies happens at the top. */}
            <div className="block">
              <span className="mb-1.5 block text-sm text-slate-500">{variant.agentGateSelectLabel}</span>
              <div className="flex h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900">
                <Building2 className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
                <span className="truncate">{companies.find((company) => company.id === newCompanyId)?.name ?? "Empresa atual"}</span>
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">{companyActivityLocked ? "Ramo de atuação da empresa" : "Profissão ou atividade"}</span>
              {companyActivityLocked ? (
                <div className="flex h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900" title="O ramo é da empresa. Para mudar, edite a empresa.">
                  <Briefcase className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="truncate">{agentPromptTemplates.find((item) => item.id === agentTemplateId)?.label ?? "Ramo da empresa"}</span>
                </div>
              ) : <ActivitySelect value={agentTemplateId} onChange={onAgentTemplateChange} />}
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome do agente</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Gustavo Vendas"
                value={agentName}
                onChange={(event) => onAgentNameChange(event.target.value)}
              />
            </label>
            <SectorPicker
              sectors={companySectors(agents, newCompanyId)}
              value={sectorName}
              onChange={onSectorNameChange}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
          {avatarField}
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-500">Função</span>
            <input className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" value={agentRoleTitle} onChange={(event) => onAgentRoleTitleChange(event.target.value)} />
          </label>
          </div>
          <div className="mt-3">
            <AgentResponsiblesEditor
              drafts={responsibleHumans}
              disabled={creating}
              onChange={onResponsibleHumansChange}
            />
          </div>
          {newChannels}
          <div className="mt-4 flex flex-wrap gap-2">
            <SecondaryAction icon={X} label="Fechar" disabled={creating} onClick={onCancel} />
            <ActionButton icon={Wand2} label="Salvar agente e continuar" disabled={busy || creating || !createFormComplete} loading={creating} tone="ai" onClick={onCreate} />
          </div>
        </fieldset>
        <PendingAgentConnection />
        </div>
        </AgentSetupDialog>
      ) : null}

      {team === "whatsapp" && editingAgent && editingAgent.id === selectedAgentId ? (
        <ClientAgentSetupModal key={editingAgent.id} agent={editingAgent} companies={companies}
          busy={busy || creating} testing={testingAgentId === editingAgent.id} notice={notice}
          channels={editChannels} connection={<>{agentPower && agentPower.agentId === editingAgent.id ? <AgentPowerButton power={agentPower} agentName={editingAgent.name} size="panel" /> : null}{connection}</>} onClose={onEditClose} onSave={onUpdate} onTest={onTestResponsibles} />
      ) : null}

      {team === "whatsapp" && cloneSource ? (
        <div className="mt-4 rounded-xl p-4" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">Clonar configuração</p>
          <p className="mt-1 text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{cloneSource.name}</p>
              <p className="mt-1 text-sm text-slate-500">O clone cópia prompt e controles, mas nasce sem instância WhatsApp.</p>
            </div>
            <SecondaryAction icon={X} label="Fechar" disabled={creating} onClick={() => setCloneSourceId(null)} />
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Empresa destino</span>
              <select
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                value={cloneCompanyId}
                onChange={(event) => setCloneCompanyId(event.target.value)}
              >
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome do clone</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                value={cloneName}
                onChange={(event) => setCloneName(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Setor destino</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                value={cloneSectorName}
                onChange={(event) => setCloneSectorName(event.target.value)}
              />
            </label>
          </div>
          <div className="mt-4">
            <ActionButton
              icon={Copy}
              label="Clonar agente"
              disabled={busy || creating || !cloneName.trim() || !cloneCompanyId}
              loading={creating}
              tone="ai"
              onClick={submitClone}
            />
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

function AgentSetupDialog({ title, busy, notice, onClose, children }: {
  title: string; busy: boolean; notice: Notice | null; onClose: () => void; children: ReactNode;
}) {
  const titleId = useId();
  const close = () => { if (!busy) onClose(); };
  return <DialogFrame aria-labelledby={titleId} onClose={close}
    className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="w-full max-w-5xl rounded-2xl border p-4 shadow-2xl sm:p-5"
      style={{ background: "var(--ch-surface, #fff)", borderColor: "var(--ch-border)", color: "var(--ch-text)" }}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div><h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">Dados do agente, canais de atendimento e conexões.</p></div>
        <button type="button" aria-label="Fechar configuração do agente" disabled={busy} onClick={close}
          className="grid size-9 shrink-0 place-items-center rounded-xl border disabled:opacity-50"><X className="size-4" /></button>
      </div>
      {notice ? <div className="mb-4" role="status"><NoticeBar notice={notice} /></div> : null}
      {children}
    </div>
  </DialogFrame>;
}

function PendingAgentConnection() {
  return <div className="flex items-center gap-4 rounded-xl border border-dashed p-4" style={{ borderColor: "var(--ch-border)" }}>
    <QrCode className="size-8 shrink-0 text-slate-500" />
    <div><p className="text-sm font-semibold">Conectar WhatsApp</p>
    <p className="mt-1 text-xs leading-5 text-slate-500">Preencha os dados e salve o agente. O QR Code e todas as opções de conexão serão liberados aqui, sem sair desta janela.</p></div>
  </div>;
}

function OfficeAvatarSelect({ value, onChange, disabled }: {
  value: OfficeAvatar; onChange: (value: OfficeAvatar) => void; disabled: boolean;
}) {
  return <label className="block">
    <span className="mb-1.5 block text-sm text-slate-500">Avatar no escritório 3D</span>
    <select className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
      disabled={disabled} value={value} onChange={event => onChange(officeAvatar(event.target.value))}>
      <option value="neutral">Indefinido</option>
      <option value="female">Feminino</option>
      <option value="male">Masculino</option>
    </select>
  </label>;
}

function ClientAgentSetupModal({ agent, companies, busy, testing, notice, connection, channels, onClose, onSave, onTest }: {
  agent: ClientWhatsappAgent; companies: ClientCompany[]; busy: boolean; testing: boolean;
  notice: Notice | null; connection: ReactNode; channels: ReactNode; onClose: () => void;
  onSave: (id: string, input: { companyId: string; name: string; sectorName: string; roleTitle: string; prompt: string; responsibleHumans: ResponsibleHumanDraft[]; officeAvatar: OfficeAvatar }) => Promise<void>;
  onTest: (agent: ClientWhatsappAgent, drafts?: ResponsibleHumanDraft[]) => Promise<void>;
}) {
  const [companyId, setCompanyId] = useState(agent.companyId);
  const [avatar, setAvatar] = useState<OfficeAvatar>(officeAvatar(agent.officeAvatar));
  const [name, setName] = useState(agent.name);
  const [sectorName, setSectorName] = useState(agent.sectorName);
  const [roleTitle, setRoleTitle] = useState(agent.roleTitle);
  const [responsibles, setResponsibles] = useState(() => toResponsibleHumanDrafts(agent.responsibleHumans?.length ? agent.responsibleHumans : agent.responsibleHuman ? [agent.responsibleHuman] : []));
  const changedCompany = companyId !== agent.companyId;
  return <AgentSetupDialog title="Editar agente" busy={busy || testing} notice={notice} onClose={onClose}>
    <div className="space-y-4">
      <ClientAgentInlineEditor companies={companies} companyId={companyId} name={name}
        avatarField={<OfficeAvatarSelect value={avatar} onChange={setAvatar} disabled={busy} />}
        sectorName={sectorName} roleTitle={roleTitle} responsibleHumans={responsibles} disabled={busy} testing={testing}
        onCompanyChange={setCompanyId} onNameChange={setName} onSectorNameChange={setSectorName} onRoleTitleChange={setRoleTitle}
        onResponsibleHumansChange={setResponsibles} onCancel={onClose}
        onSave={() => onSave(agent.id, { companyId, name, sectorName, roleTitle, prompt: agent.prompt, responsibleHumans: responsibles, officeAvatar: avatar })}
        onTest={() => onTest(agent, responsibles)} />
      <div className="min-w-0">
        {changedCompany ? <p className="mb-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Salve a alteração da empresa antes de gerenciar a conexão.</p> : null}
        <fieldset disabled={changedCompany || busy || testing} className="min-w-0 space-y-4 disabled:opacity-60">{channels}{connection}</fieldset>
      </div>
    </div>
  </AgentSetupDialog>;
}

function ClientAgentInlineEditor({
  avatarField,
  companies,
  companyId,
  disabled,
  name,
  responsibleHumans,
  roleTitle,
  sectorName,
  testing,
  onCancel,
  onCompanyChange,
  onNameChange,
  onResponsibleHumansChange,
  onRoleTitleChange,
  onSave,
  onSectorNameChange,
  onTest,
}: {
  avatarField: ReactNode;
  companies: ClientCompany[];
  companyId: string;
  disabled: boolean;
  name: string;
  responsibleHumans: ResponsibleHumanDraft[];
  roleTitle: string;
  sectorName: string;
  testing: boolean;
  onCancel: () => void;
  onCompanyChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onResponsibleHumansChange: (drafts: ResponsibleHumanDraft[]) => void;
  onRoleTitleChange: (value: string) => void;
  onSave: () => void;
  onSectorNameChange: (value: string) => void;
  onTest: () => void;
}) {
  const formComplete = Boolean(
    companyId
      && name.trim()
      && roleTitle.trim()
      && sectorName.trim()
      && isResponsibleHumansDraftComplete(responsibleHumans),
  );

  return (
    <div
      className="rounded-xl border p-3"
      style={{ background: "rgba(var(--ch-accent-rgb),0.06)", borderColor: "rgba(var(--ch-accent-rgb),0.24)" }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-500">Empresa</span>
          <select
            className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            disabled={disabled}
            value={companyId}
            onChange={(event) => onCompanyChange(event.target.value)}
          >
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-500">Nome do agente</span>
          <input
            className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            disabled={disabled}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </label>
        {avatarField}
        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-500">Setor</span>
          <input
            className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            disabled={disabled}
            value={sectorName}
            onChange={(event) => onSectorNameChange(event.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-500">Funcao</span>
          <input
            className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            disabled={disabled}
            value={roleTitle}
            onChange={(event) => onRoleTitleChange(event.target.value)}
          />
        </label>
      </div>
      <div className="mt-3">
        <AgentResponsiblesEditor
          drafts={responsibleHumans}
          disabled={disabled}
          testDisabled={!isResponsibleHumansDraftComplete(responsibleHumans)}
          testing={testing}
          onChange={onResponsibleHumansChange}
          onTest={onTest}
        />
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <SecondaryAction icon={RefreshCcw} label="Cancelar" disabled={disabled} onClick={onCancel} />
        <ActionButton
          icon={Wand2}
          label="Salvar edição"
          disabled={disabled || !formComplete}
          loading={disabled}
          tone="ai"
          onClick={onSave}
        />
      </div>
    </div>
  );
}

function InternalAgentsManager({
  templateId,
  onTemplateChange,
  responsibleHumans,
  onResponsiblesChange,
  editResponsibles,
  onEditResponsiblesChange,
  editChannels,
  agent,
  agentName,
  agentRoleTitle,
  onAgentRoleTitleChange,
  connection,
  notice,
  busy,
  archiving,
  companies,
  creating,
  editing,
  editAutomationRoles,
  editDescription,
  editName,
  editPersonaName,
  editRoleTitle,
  instance,
  sectorDescription,
  sectorName,
  selectedCompany,
  selectedCompanyId,
  showEdit,
  showForm,
  onAgentNameChange,
  onArchive,
  onCancel,
  onCreate,
  onEditAutomationRoleChange,
  onEditCancel,
  onEditDescriptionChange,
  onEditNameChange,
  onEditPersonaNameChange,
  onEditRoleTitleChange,
  onEditSave,
  onEditStart,
  onSectorDescriptionChange,
  onSectorNameChange,
  onSelectCompany,
  onStart,
  variant,
}: {
  templateId: string;
  onTemplateChange: (value: string) => void;
  responsibleHumans: ResponsibleHumanDraft[];
  onResponsiblesChange: (value: ResponsibleHumanDraft[]) => void;
  editResponsibles: ResponsibleHumanDraft[];
  onEditResponsiblesChange: (value: ResponsibleHumanDraft[]) => void;
  editChannels: ReactNode;
  agent: WhatsappState["agent"];
  agentName: string;
  agentRoleTitle: string;
  onAgentRoleTitleChange: (value: string) => void;
  connection: ReactNode;
  notice: Notice | null;
  busy: boolean;
  archiving: boolean;
  companies: ClientCompany[];
  creating: boolean;
  editing: boolean;
  editAutomationRoles: AgentAutomationRoles;
  editDescription: string;
  editName: string;
  editPersonaName: string;
  editRoleTitle: string;
  instance: WhatsappState["instance"];
  sectorDescription: string;
  sectorName: string;
  selectedCompany: ClientCompany | null;
  selectedCompanyId: string;
  showEdit: boolean;
  showForm: boolean;
  onAgentNameChange: (value: string) => void;
  onArchive: () => void;
  onCancel: () => void;
  onCreate: () => void;
  onEditAutomationRoleChange: (role: AgentAutomationRoleKey, enabled: boolean) => void;
  onEditCancel: () => void;
  onEditDescriptionChange: (value: string) => void;
  onEditNameChange: (value: string) => void;
  onEditPersonaNameChange: (value: string) => void;
  onEditRoleTitleChange: (value: string) => void;
  onEditSave: () => void;
  onEditStart: () => void;
  onSectorDescriptionChange: (value: string) => void;
  onSectorNameChange: (value: string) => void;
  onSelectCompany: (value: string) => void;
  onStart: () => void;
  variant: WhatsappConsoleVariant;
}) {
  const connectionIndicator = getAgentConnectionIndicator(instance?.status ?? "draft");
  const connectionLabel = connectionIndicator.label;
  const currentAutomationRoles = normalizeAgentAutomationRoles(agent?.automationRoles);
  const activeAutomationLabels = [
    currentAutomationRoles.signup_whatsapp_verification ? "Validacao cadastro" : null,
    currentAutomationRoles.trial_welcome ? "Boas-vindas trial" : null,
    currentAutomationRoles.trial_conversion ? "Conversao trial" : null,
  ].filter((label): label is string => Boolean(label));

  return (
    <Panel
      title="Agentes internos"
      eyebrow="criar / alternar"
      action={<NeonBadge tone="cyan">{companies.length === 1 ? "1 agente" : `${companies.length.toLocaleString("pt-BR")} agentes`}</NeonBadge>}
      className="mb-3 sm:mb-4"
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,auto)]">
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-500">Agente / setor ativo</span>
            <select
              className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              disabled={busy || companies.length === 0}
              value={selectedCompanyId}
              onChange={(event) => onSelectCompany(event.target.value)}
            >
              {companies.length === 0 ? (
                <option value="">Nenhum agente interno</option>
              ) : null}
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-2 sm:grid-cols-2">
            <InfoTile label={variant.agentGateSelectedLabel} value={selectedCompany?.name ?? "Nenhum"} />
            <InfoTile label="WhatsApp" value={connectionLabel} />
          </div>
        </div>

        <ActionButton
          icon={Plus}
          label={showForm ? "Formulário aberto" : "Novo agente"}
          disabled={showForm || busy || creating || editing}
          onClick={onStart}
        />
      </div>

      {agent ? (
        <div
          className="mt-4 grid gap-3 rounded-xl p-4 lg:grid-cols-[minmax(0,1fr)_auto]"
          style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="break-words text-base font-semibold" style={{ color: "var(--ch-text)" }}>
                {agent.name}
              </h3>
              <span aria-label={`WhatsApp ${connectionLabel}`} className={cn("inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs", connectionIndicator.className)}>
                <span className="size-1.5 rounded-full bg-current" />{connectionLabel}
              </span>
              {activeAutomationLabels.map((label) => (
                <NeonBadge key={label} tone="violet">{label}</NeonBadge>
              ))}
            </div>
            <p className="mt-2 text-sm leading-5 text-slate-500">
              {agent.roleTitle ?? variant.agentRoleTitle}
              {agent.description ? ` / ${agent.description}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 lg:justify-end">
            <SecondaryAction icon={PenLine} label="Editar agente" disabled={busy || editing || archiving} onClick={onEditStart} />
            <SecondaryAction
              icon={Trash2}
              label="Arquivar"
              tone="danger"
              disabled={editing || archiving || instance?.status === "connected"}
              loading={archiving}
              description={instance?.status === "connected" ? "Desconecte antes de arquivar." : undefined}
              onClick={onArchive}
            />
          </div>
        </div>
      ) : null}

      {showEdit && agent ? (
        <AgentSetupDialog title="Editar agente interno" busy={busy || editing} notice={notice} onClose={onEditCancel}>
        <div className="space-y-4">
        <fieldset disabled={busy || editing} className="min-w-0">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome interno</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Agente validacao"
                value={editName}
                onChange={(event) => onEditNameChange(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome/persona</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Ana ConnectyHub"
                value={editPersonaName}
                onChange={(event) => onEditPersonaNameChange(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Funcao</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Agente de onboarding"
                value={editRoleTitle}
                onChange={(event) => onEditRoleTitleChange(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Descrição</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Envia códigos e lembretes"
                value={editDescription}
                onChange={(event) => onEditDescriptionChange(event.target.value)}
              />
            </label>
          </div>

          <div className="mt-4 space-y-4">
            <AgentResponsiblesEditor drafts={editResponsibles} onChange={onEditResponsiblesChange} disabled={busy || editing} />
            {editChannels}
            <p className="text-xs text-slate-500">Atividade, instruções, qualificação, voz e comportamento ficam nas abas deste agente, abaixo do cadastro.</p>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-3">
            <AutomationRoleToggle
              checked={editAutomationRoles.signup_whatsapp_verification}
              label="Validacao no cadastro"
              description="Pode enviar código para confirmar o WhatsApp do novo usuário."
              onChange={(enabled) => onEditAutomationRoleChange("signup_whatsapp_verification", enabled)}
            />
            <AutomationRoleToggle
              checked={editAutomationRoles.trial_welcome}
              label="Boas-vindas do trial"
              description="Pode acionar novos usuários durante os 7 dias grátis."
              onChange={(enabled) => onEditAutomationRoleChange("trial_welcome", enabled)}
            />
            <AutomationRoleToggle
              checked={editAutomationRoles.trial_conversion}
              label="Conversao do trial"
              description="Pode chamar o lead perto do fim do teste ou sem créditos."
              onChange={(enabled) => onEditAutomationRoleChange("trial_conversion", enabled)}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <SecondaryAction icon={X} label="Cancelar" disabled={editing} onClick={onEditCancel} />
            <ActionButton icon={ShieldCheck} label="Salvar edição" disabled={editing || !editName.trim()} loading={editing} onClick={onEditSave} />
          </div>
        </fieldset>
        {connection}
        </div>
        </AgentSetupDialog>
      ) : null}

      {showForm ? (
        <AgentSetupDialog title="Novo agente interno" busy={creating || busy} notice={notice} onClose={onCancel}>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <fieldset disabled={creating || busy} className="min-w-0">
          <label className="mb-4 block text-xs font-semibold">
            Atividade do agente
            <select className="mt-2 h-11 w-full rounded-xl border px-3 text-sm" value={templateId} onChange={event => onTemplateChange(event.target.value)}>
              <option value="">Atendimento interno da ConnectyHub</option>
              {agentPromptTemplates.map(template => <option key={template.id} value={template.id}>{template.label}</option>)}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Setor interno</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Suporte comercial"
                value={sectorName}
                onChange={(event) => onSectorNameChange(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Nome do agente</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Lucas Atendimento"
                value={agentName}
                onChange={(event) => onAgentNameChange(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Descrição</span>
              <input
                className="h-11 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex: Atende novos leads"
                value={sectorDescription}
                onChange={(event) => onSectorDescriptionChange(event.target.value)}
              />
            </label>
          </div>

          <label className="mt-3 block">
            <span className="mb-1.5 block text-sm text-slate-500">Função</span>
            <input className="h-11 w-full rounded-xl border px-3 text-sm" value={agentRoleTitle} onChange={(event) => onAgentRoleTitleChange(event.target.value)} />
          </label>
          <AgentResponsiblesEditor className="mt-4" drafts={responsibleHumans} onChange={onResponsiblesChange} disabled={creating || busy} />
          <div className="mt-4 flex flex-wrap gap-2">
            {companies.length > 0 ? (
              <SecondaryAction icon={X} label="Fechar" disabled={creating} onClick={onCancel} />
            ) : null}
            <ActionButton icon={Wand2} label="Salvar agente e continuar" disabled={creating || !sectorName.trim() || !isResponsibleHumansDraftComplete(responsibleHumans)} loading={creating} onClick={onCreate} />
          </div>
        </fieldset>
        <PendingAgentConnection />
        </div>
        </AgentSetupDialog>
      ) : null}
    </Panel>
  );
}

function AutomationRoleToggle({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className="flex min-h-[84px] cursor-pointer items-start gap-3 rounded-xl border p-3 transition hover:border-cyan-300/35"
      style={{ background: "var(--ch-panel-2)", borderColor: "var(--ch-border)" }}
    >
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0 rounded border-blue-200 bg-white accent-emerald-600"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{label}</span>
        <span className="mt-1 block text-sm leading-5 text-slate-500">{description}</span>
      </span>
    </label>
  );
}

function WhatsappAvatar({
  alt,
  fallback,
  imageUrl,
  size = "md",
}: {
  alt: string;
  fallback: string;
  imageUrl: string | null;
  size?: "md" | "lg" | "xl";
}) {
  const dimension = size === "xl" ? "h-28 w-28" : size === "lg" ? "h-14 w-14" : "h-10 w-10";

  return (
    <div
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-2xl border", dimension)}
      style={{ background: "rgba(var(--ch-whatsapp-rgb),0.10)", borderColor: "rgba(var(--ch-whatsapp-rgb),0.24)", color: "var(--ch-whatsapp-deep)" }}
      title={imageUrl ? "Foto do WhatsApp conectado" : "Foto aparece quando o WhatsApp estiver conectado"}
    >
      {imageUrl ? (
        <Image
          alt={alt}
          className="object-cover"
          fill
          sizes={size === "xl" ? "112px" : size === "lg" ? "56px" : "40px"}
          src={imageUrl}
          unoptimized
        />
      ) : (
        <span className="text-sm font-semibold">{getInitials(fallback)}</span>
      )}
    </div>
  );
}

function InfoHint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          aria-label={text}
          className="inline-flex shrink-0 cursor-help items-center align-middle outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/45"
          role="button"
          tabIndex={0}
        >
          <CircleHelp className="h-3.5 w-3.5 text-current opacity-70 transition hover:opacity-100" />
        </span>
      </TooltipTrigger>
      <TooltipContent
        align="center"
        className="z-[1000] max-w-[280px] border border-slate-200 bg-white px-3 py-2 text-left font-sans text-sm normal-case leading-5 tracking-normal text-slate-950 shadow-[0_16px_40px_rgba(15,23,42,0.16)] ring-1 ring-slate-950/5 [&>svg]:bg-white [&>svg]:fill-white"
        collisionPadding={16}
        data-connecty-infohint="true"
        side="top"
        sideOffset={8}
      >
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

function GuidedPromptBuilder({
  config,
  improving,
  onChange,
  onImproveComplement,
  knowledgeFiles,
}: {
  config: AgentPromptBuilderConfig;
  improving: boolean;
  onChange: (patch: Partial<AgentPromptBuilderConfig>) => void;
  onImproveComplement: () => void;
  knowledgeFiles: ReactNode;
}) {
  const template = agentPromptTemplates.find((item) => item.id === config.templateId) ?? agentPromptTemplates[0];

  return (
    <>
    <BehaviorSection
      title="Atividade e atendimento"
      tabLabel="Atividade"
      icon={Building2}
      tone="vendas"
      description="Escolha sua atividade. As instruções, a personalidade e as perguntas já vêm preparadas para esse atendimento."
    >
      <div className="grid gap-3">
        <div className={cn("grid items-end gap-3", professionalRegisters[config.templateId] ? "md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_100px]" : "") }>
          <div className="min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-sm text-slate-500">
              Profissão ou atividade do negócio
              <InfoHint text={`${template.summary} Você pode ajustar as instruções e o comportamento nas outras abas.`} />
            </span>
            <ActivitySelect value={config.templateId} onChange={(templateId) => onChange({ templateId })} />
          </div>
          {professionalRegisters[config.templateId] ? <>
            <label className="text-xs">Registro {professionalRegisters[config.templateId]}
              <input className="mt-1 h-11 w-full rounded-xl border bg-transparent px-3" value={config.professionalIdentity?.registration ?? ""} maxLength={80}
                onChange={event => onChange({ professionalIdentity: { ...(config.professionalIdentity ?? { name: "", registration: "", state: "", showPublic: false }), registration: event.target.value } })} />
            </label>
            <label className="text-xs">UF do registro
              <input className="mt-1 h-11 w-full rounded-xl border bg-transparent px-3" value={config.professionalIdentity?.state ?? ""} maxLength={2}
                onChange={event => onChange({ professionalIdentity: { ...(config.professionalIdentity ?? { name: "", registration: "", state: "", showPublic: false }), state: event.target.value.toUpperCase() } })} />
            </label>
          </> : null}
        </div>
        {template.kind === "company" ? <label className="text-xs">Nome de apresentação da empresa
          <input className="mt-1 h-11 w-full rounded-xl border bg-transparent px-3" value={config.professionalIdentity?.name ?? ""} maxLength={120}
            onChange={event => onChange({ professionalIdentity: { ...(config.professionalIdentity ?? { name: "", registration: "", state: "", showPublic: false }), name: event.target.value } })} />
        </label> : null}
        {template.kind !== "general" ? <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={config.professionalIdentity?.showPublic ?? false}
            onChange={event => onChange({ professionalIdentity: { ...(config.professionalIdentity ?? { name: "", registration: "", state: "", showPublic: false }), showPublic: event.target.checked } })} />Exibir identificação nas páginas públicas vinculadas</label>
        : null}



        <p className="text-xs leading-5 text-slate-500">Ao trocar a atividade, o prompt, a personalidade e as perguntas do CRM são preparados de novo. Salve para aplicar.</p>
      </div>
    </BehaviorSection>
        <BehaviorSection title="Informações extras do seu negócio (opcional)" tabLabel="Informações extras" icon={FileText} tone="midia" description="Escreva informações, anexe arquivos ou combine os dois. Não é preciso repetir no texto o conteúdo dos arquivos.">
          <TextAreaField
            label="Complemento em texto"
            description="Acrescente detalhes que ajudem no atendimento. Produtos, preços e links cadastrados já entram no contexto do agente."
            minHeight="120px"
            placeholder="Ex.: regiões atendidas, diferenciais, horários e orientações que não estão nos arquivos."
            value={config.companyComplement}
            onChange={(companyComplement) => onChange({ companyComplement })}
          />
          <div className="flex flex-wrap gap-2">
            <SecondaryAction
              icon={Wand2}
              label={improving ? "Melhorando" : "Melhorar texto com IA"}
              description="Usa IA para organizar o texto acima. Essa ação consome créditos da conta. Escreva pelo menos uma frase para liberar."
              disabled={improving || config.companyComplement.trim().length < 12}
              loading={improving}
              onClick={onImproveComplement}
            />
          </div>
          {knowledgeFiles}
          <p className="text-xs leading-5 text-slate-500">Os arquivos são adicionados ao enviar. Para aplicar alterações no texto, salve as configurações do agente.</p>
        </BehaviorSection>
    </>
  );
}

function PromptBox({
  label,
  description,
  value,
  helper,
  maxLength,
  onChange,
}: {
  label: string;
  description?: string;
  value: string;
  helper: string;
  maxLength: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-1.5 text-sm text-slate-500">
        {label}
        {description ? <InfoHint text={description} /> : null}
      </span>
      <textarea
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-[240px] w-full resize-y rounded-xl border px-3 py-3 text-sm leading-5 outline-none sm:min-h-[320px] sm:px-4 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
        placeholder="Defina o comportamento do agente."
      />
      <span className="mt-2 block text-sm text-slate-500">{helper}</span>
    </label>
  );
}

/** Escolha rara: fica numa linha discreta e só abre as opções ao clicar em "mudar". */
function AiDisclosureChoice({ value, onChange }: { value: WhatsappAiDisclosureMode; onChange: (value: WhatsappAiDisclosureMode) => void }) {
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <ModeSelector<WhatsappAiDisclosureMode>
        title="Se perguntarem se é IA"
        help="Escolha se o agente atende em nome do titular/empresa ou se informa que é um assistente de IA quando perguntado diretamente."
        value={value}
        options={[
          { value: "clone_persona", label: "Atender como a empresa", description: "Não declara ser IA", help: "Atende naturalmente em nome do titular ou empresa sem se apresentar como IA." },
          { value: "disclose_when_asked", label: "Dizer que é IA", description: "Transparente se perguntado", help: "Conversa com naturalidade e, se o cliente perguntar diretamente, informa que é o assistente de IA." },
        ]}
        onChange={(next) => { onChange(next); setOpen(false); }}
      />
    );
  }
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
      <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: iconTones.identidade.soft, color: iconTones.identidade.color }}><Bot className="h-3.5 w-3.5" /></span>
      {value === "disclose_when_asked" ? "Se perguntarem, o agente diz que é um assistente virtual." : "Se perguntarem, o agente responde em nome da empresa, sem dizer que é IA."}
      <button type="button" onClick={() => setOpen(true)} className="font-semibold text-blue-700 underline-offset-2 hover:underline">mudar</button>
    </p>
  );
}

/**
 * A personalidade completa vem da atividade e fica no código. Na tela sobram só a assinatura
 * e a leitura do histórico do WhatsApp, que é o recurso exclusivo dela.
 */
function CloneProfileEditor({
  profile,
  importStatus,
  importing,
  canImport,
  onGenerateFromHistory,
  onDisableHistory,
  onChange,
}: {
  profile: WhatsappCloneProfile;
  importStatus?: CloneProfileImportStatus;
  importing: boolean;
  canImport: boolean;
  onGenerateFromHistory: () => void;
  onDisableHistory: () => void;
  onChange: (value: Partial<WhatsappCloneProfile>) => void;
}) {
  const status = importStatus ?? null;
  const importBusy = importing || status?.status === "queued" || status?.status === "running";

  return (
    <>
      <FieldCard icon={PenLine} tone="identidade" title="Assinatura" help="Nome que o agente usa para se apresentar.">
        <div className="flex flex-wrap items-center gap-2">
          <ToggleTile compact icon={UserRound} tone="identidade" label="Usar o nome do agente" checked={profile.useAgentName === true} onChange={() => onChange({ useAgentName: !profile.useAgentName })} />
          {profile.useAgentName ? null : (
            <input
              aria-label="Nome de assinatura"
              className="h-9 w-56 max-w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500"
              value={profile.displayName}
              maxLength={80}
              onChange={(event) => onChange({ displayName: event.target.value, useAgentName: false, source: "manual" })}
            />
          )}
        </div>
      </FieldCard>
      <FieldCard icon={Wand2} tone="estilo" title="Jeito de escrever" help="Desligado, o agente escreve no jeito da sua atividade, com português correto. Ligado, ele lê uma amostra das mensagens que você mesmo enviou pelo WhatsApp conectado e passa a escrever parecido com você. Os erros de digitação e as abreviações (vc, blz) ficam de fora.">
        <div className="flex flex-wrap items-center gap-2">
          <ToggleTile
            compact
            icon={Wand2}
            tone="estilo"
            label="Escrever como eu"
            description="Liga a leitura das suas mensagens e ajusta o jeito de escrever do agente. Desligue para voltar ao jeito da atividade."
            checked={profile.source === "history" || importBusy}
            disabled={importBusy || (!canImport && profile.source !== "history")}
            onChange={() => (profile.source === "history" ? onDisableHistory() : onGenerateFromHistory())}
          />
          <span className={cn("text-sm", status?.status === "failed" ? "text-rose-700" : "text-slate-500")}>
            {importBusy ? "Lendo suas mensagens…"
              : profile.source === "history" ? (status?.status === "succeeded" ? `Escrevendo como você (aprendido de ${status.outboundSamples} mensagens de ${status.sampledChats} conversas).` : "Escrevendo como você.")
                : !canImport ? "Conecte o WhatsApp para liberar."
                  : status?.status === "failed" && status.error ? status.error
                    : "Desligado: escreve no jeito da atividade."}
          </span>
        </div>
        {profile.source === "history" && (profile.tone || profile.vocabulary) ? (
          <div className="mt-2 grid gap-1 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
            {profile.tone ? <p><span className="font-semibold text-slate-700">Tom aprendido:</span> {profile.tone}</p> : null}
            {profile.vocabulary ? <p><span className="font-semibold text-slate-700">Palavras que você usa:</span> {profile.vocabulary}</p> : null}
            {profile.forbiddenPatterns ? <p><span className="font-semibold text-slate-700">O que ele evita:</span> {profile.forbiddenPatterns}</p> : null}
          </div>
        ) : null}
      </FieldCard>
    </>
  );
}

function CloneRealTestPanel({
  summary,
  enabled,
}: {
  summary?: CloneRealTestSummary;
  enabled: boolean;
}) {
  const data = summary ?? emptyCloneRealTestSummary();
  const hasEvents = data.events.length > 0;

  return (
    <BehaviorSection
      title="Qualidade do atendimento"
      description="Indicadores automáticos de clareza, repetição, contexto e entrega. A nota é uma estimativa por regras, não uma probabilidade de parecer humano."
    >
      <div className="grid gap-3">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          <InfoTile label="Modo" value={enabled ? "Ativo" : "Pausado"} />
          <InfoTile label="Avaliações recentes" value={String(data.total)} />
          <InfoTile label="Qualidade estimada" value={formatCloneScore(data.averageScore)} />
          <InfoTile label="Alertas" value={String(data.reviewCount)} />
        </div>

        {hasEvents ? (
          <div className="grid gap-2">
            {data.events.slice(0, 5).map((event) => (
              <div key={event.id} className="rounded-xl border px-3 py-2" style={{ background: "var(--ch-panel-2)", borderColor: "var(--ch-border)" }}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{event.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm leading-4 text-slate-500">{event.summary || "Resposta sem resumo salvo."}</p>
                  </div>
                  <span className={cn(
                    "shrink-0 rounded-lg px-2 py-1 text-sm font-semibold",
                    event.reviewFlags.length ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700",
                  )}>
                    {formatCloneScore(event.humanizationScore ?? event.score)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-sm text-slate-500">
                  <span>{formatDate(event.createdAt)}</span>
                  <span>{event.outboundMessages} msg</span>
                  <span>{event.outboundModes.join(", ") || "texto"}</span>
                  <span>{event.linkCount} links</span>
                  {event.usedSharedCompanyContext ? <span>memoria empresa</span> : null}
                  {event.cloneProfileEnabled ? <span>DNA ativo</span> : null}
                </div>
                {event.humanizationMetrics.length ? (
                  <div className="mt-3 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
                    {event.humanizationMetrics.map((metric) => (
                      <div
                        key={`${event.id}-${metric.key}`}
                        className="rounded-xl border px-2 py-1.5"
                        style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface)" }}
                        title={metric.reason}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-600">{metric.label}</span>
                          <span className={cn("text-sm font-semibold", getHumanizationMetricTextColor(metric.status))}>
                            {formatCloneScore(metric.score)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blue-100">
                          <span
                            className={cn("block h-full rounded-full", getHumanizationMetricBarColor(metric.status))}
                            style={{ width: `${Math.max(0, Math.min(100, Math.round(metric.score * 100)))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
                {event.reviewFlags.length ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {event.reviewFlags.map((flag) => (
                      <span key={flag} className="rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-sm text-amber-800">
                        {formatCloneReviewFlag(flag)}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border px-3 py-6 text-center text-sm leading-5 text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
            Nenhuma metrica registrada ainda. As métricas aparecem aqui automaticamente quando houver registros reais suficientes.
          </div>
        )}
      </div>
    </BehaviorSection>
  );
}

function CloneMemoryPanel({
  memory,
  enabled,
  busy = false,
  onDiscardLesson,
  onClearLegacy,
}: {
  memory?: WhatsappCloneMemory;
  enabled: boolean;
  busy?: boolean;
  onDiscardLesson?: (lessonId: string) => void;
  onClearLegacy?: () => void;
}) {
  const data = normalizeWhatsappCloneMemory(memory ?? defaultWhatsappCloneMemory);
  const outcomes = new Map((memory?.lessons ?? []).map((lesson) => [lesson.id, lesson.outcome ?? null]));
  const lessons = data.lessons.filter((lesson) => lesson.status === "active");
  const legacy = [...data.stylePatterns, ...data.phrasePatterns, ...data.salesPatterns, ...data.correctionNotes, ...data.avoidPatterns];
  const hasLegacy = Boolean(data.summary || legacy.length);

  return (
    <BehaviorSection
      title="Aprendizados do agente"
      description="Cada aprendizado mostra o que o agente aprendeu, em qual conversa, por quê e o que aconteceu depois. Descarte o que não fizer sentido. Conversas de leads resetados (testes) são esquecidas."
    >
      <div className="grid gap-3">
        <div className="grid gap-2 md:grid-cols-3">
          <InfoTile label="Modo" value={enabled ? "Aprendendo" : "Pausado"} />
          <InfoTile label="Aprendizados em uso" value={String(lessons.length)} />
          <InfoTile label="Último" value={lessons[0]?.at ? formatDate(lessons[0].at) : data.updatedAt ? formatDate(data.updatedAt) : "Ainda não"} />
        </div>

        {lessons.length ? (
          <div className="grid gap-2">
            {lessons.map((lesson) => {
              const outcome = outcomes.get(lesson.id);
              return (
                <div key={lesson.id} className="grid gap-1.5 rounded-xl border px-3 py-2.5 text-sm" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel-2)" }}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-semibold text-slate-800">
                      <span className="mr-2 rounded-md bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700">{cloneLessonKindLabels[lesson.kind]}</span>
                      {lesson.text}
                    </p>
                    {onDiscardLesson ? (
                      <button type="button" disabled={busy} onClick={() => onDiscardLesson(lesson.id)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-60">Descartar</button>
                    ) : null}
                  </div>
                  <p className="text-xs leading-5 text-slate-600"><span className="font-semibold text-slate-700">Onde:</span> {cloneLessonTriggerLabels[lesson.trigger]}{lesson.leadLabel ? ` com ${lesson.leadLabel}` : ""}, em {formatDate(lesson.at)}{lesson.seen > 1 ? ` · visto em ${lesson.seen} conversas` : ""}{lesson.excerpt ? <> · cliente: “{lesson.excerpt}”</> : null}</p>
                  {lesson.why ? <p className="text-xs leading-5 text-slate-600"><span className="font-semibold text-slate-700">Por quê:</span> {lesson.why}</p> : null}
                  <p className="text-xs leading-5 text-slate-600">
                    <span className="font-semibold text-slate-700">Resultado:</span>{" "}
                    {outcome?.bought ? <span className="text-emerald-700">o cliente comprou depois{outcome.total ? ` (${outcome.total})` : ""}.</span>
                      : outcome ? "esse cliente ainda não comprou."
                        : "o agente já usa essa regra nas próximas conversas."}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border px-3 py-6 text-center text-sm leading-5 text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
            {enabled ? "Nenhum aprendizado novo ainda. O agente registra quando um cliente aponta um erro, quando uma conversa vira venda ou quando um jeito de falar funciona muito bem." : "Ligue “Aprender com as conversas” para o agente registrar aprendizados."}
          </div>
        )}

        {hasLegacy ? (
          <details className="rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
            <summary className="cursor-pointer text-slate-600">Aprendizados antigos, sem origem registrada ({legacy.length})</summary>
            <div className="mt-2 grid gap-2">
              {data.summary ? <p className="text-xs leading-5 text-slate-600">{data.summary}</p> : null}
              <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-slate-600">
                {legacy.map((value, index) => <li key={`${index}-${value}`}>{value}</li>)}
              </ul>
              {onClearLegacy ? (
                <div>
                  <button type="button" disabled={busy} onClick={onClearLegacy} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-60">Apagar aprendizados antigos</button>
                </div>
              ) : null}
            </div>
          </details>
        ) : null}
      </div>
    </BehaviorSection>
  );
}

function KnowledgeFilesPanel({ files, knowledgeUploading, onUploadFile }: {
  files: KnowledgeFile[];
  knowledgeUploading: boolean;
  onUploadFile: (file: File | null) => Promise<string | null>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadLock = useRef(false);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  async function submitFiles(selected: File[]) {
    if (knowledgeUploading || uploadLock.current || !selected.length) return;
    if (selected.length !== 1) { setUploadError("Envie um arquivo por vez."); return; }
    const file = selected[0];
    if (!/\.(txt|md|csv|json|pdf|doc|docx)$/i.test(file.name)) { setUploadError("Use TXT, Markdown, CSV, JSON, PDF, DOC ou DOCX."); return; }
    if (!file.size || file.size > 12 * 1024 * 1024) { setUploadError("Envie um arquivo não vazio de até 12 MB."); return; }
    uploadLock.current = true;
    setFileName(file.name);
    setUploadError(null);
    try { setUploadError(await onUploadFile(file)); }
    catch { setUploadError("Não foi possível enviar o arquivo. Tente novamente."); }
    finally { uploadLock.current = false; setFileName(""); }
  }
  return <div className="rounded-xl border p-3" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
    <p className="flex items-center gap-1.5 text-sm text-slate-500">
      Arquivos do seu negócio
      <InfoHint text="Anexe materiais para complementar o atendimento. Você pode usar somente arquivos ou adicionar observações no texto acima." />
    </p>
    <div className={cn("mt-3 rounded-xl border-2 border-dashed transition", dragging ? "border-indigo-500 bg-indigo-50" : "border-slate-200")}
      aria-label="Área de upload de arquivos"
      onDragEnter={(event) => { event.preventDefault(); if (!knowledgeUploading) { dragDepth.current++; setDragging(true); } }}
      onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = knowledgeUploading ? "none" : "copy"; }}
      onDragLeave={(event) => { event.preventDefault(); if (--dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); } }}
      onDrop={(event) => { event.preventDefault(); dragDepth.current = 0; setDragging(false); void submitFiles(Array.from(event.dataTransfer.files)); }}>
      <input ref={inputRef} type="file" className="hidden" aria-label="Arquivo do negócio"
        accept=".txt,.md,.csv,.json,.pdf,.doc,.docx" disabled={knowledgeUploading}
        onChange={(event) => { const selected = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = ""; void submitFiles(selected); }} />
      <button type="button" disabled={knowledgeUploading} aria-busy={knowledgeUploading}
        onClick={() => inputRef.current?.click()} className="flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-xl px-4 py-5 text-center disabled:cursor-wait">
        {knowledgeUploading ? <Loader2 className="size-6 animate-spin text-indigo-600" /> : <FileText className="size-6 text-indigo-500" />}
        <span className="text-sm font-semibold">{knowledgeUploading ? "Enviando arquivo…" : dragging ? "Solte o arquivo aqui" : "Arraste e solte seu arquivo aqui"}</span>
        {knowledgeUploading ? <span className="max-w-full truncate text-xs text-slate-500">{fileName}</span> : <>
          <span className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">Selecionar arquivo</span>
          <span className="text-sm text-slate-500">TXT, Markdown, CSV, JSON, PDF, DOC ou DOCX · Até 12 MB · Um arquivo por vez</span>
        </>}
      </button>
    </div>
    {uploadError ? <p role="alert" className="mt-2 text-xs text-rose-700">{uploadError}</p> : null}
    {files.length ? <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto pr-1">
      {files.map(file => <div key={file.id} className="rounded-xl border px-3 py-2" style={{ background: "var(--ch-surface)", borderColor: "var(--ch-border)" }}>
        <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{file.title}</p>
        <p className="mt-1 text-sm text-slate-500">{formatBytes(file.size)} / {formatDate(file.createdAt)}</p>
      </div>)}
    </div> : null}
  </div>;
}

function NoAgentState() {
  return (
    <div className="grid min-h-[260px] place-items-center rounded-xl border p-4 text-center sm:min-h-[430px] sm:p-6" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <div className="max-w-sm">
        <div
          className="mx-auto grid h-14 w-14 place-items-center rounded-2xl"
          style={{ background: "rgba(var(--ch-ai-rgb),0.10)", color: "var(--ch-ai)" }}
        >
          <Bot className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-[16px] font-semibold" style={{ color: "var(--ch-text)" }}>Nenhum agente cadastrado</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Crie um agente e escolha o atendimento que ele vai assumir.
        </p>
        <Link
          className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition hover:brightness-110 sm:w-auto"
          href="/dashboard/whatsapp"
          style={{ background: "#1d4ed8" }}
        >
          <Wand2 className="h-4 w-4" />
          Criar agente
        </Link>
      </div>
    </div>
  );
}

type SectionGroupValue = {
  active: string | null;
  register: (title: string, label: string, marker: HTMLElement, icon?: LucideIcon, tone?: IconTone) => () => void;
};
// Seções dentro de um SectionGroup viram opções de um submenu horizontal: uma aparece por vez.
const SectionGroupContext = createContext<SectionGroupValue | null>(null);
// Seções dentro de uma opção já aberta aparecem abertas, sem sanfona.
const SectionFlatContext = createContext(false);

function SectionGroup({ label, children }: { label: string; children: ReactNode }) {
  const [items, setItems] = useState<Array<{ title: string; label: string; marker: HTMLElement; icon?: LucideIcon; tone?: IconTone }>>([]);
  const [active, setActive] = useState<string | null>(null);
  const register = useCallback((title: string, tabLabel: string, marker: HTMLElement, icon?: LucideIcon, tone?: IconTone) => {
    setItems((current) => [...current.filter((item) => item.marker !== marker && item.title !== title), { title, label: tabLabel, marker, icon, tone }]
      // Mantém a ordem em que as seções aparecem na tela.
      .sort((a, b) => (a.marker.compareDocumentPosition(b.marker) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)));
    return () => setItems((current) => current.filter((item) => item.marker !== marker));
  }, []);
  const current = items.some((item) => item.title === active) ? active : items[0]?.title ?? null;
  const value = useMemo(() => ({ active: current, register }), [current, register]);
  return (
    <SectionGroupContext.Provider value={value}>
      <div className="grid min-w-0 content-start gap-4">
        <PanelTabs variant="sub" label={label} value={current ?? ""} onChange={setActive} items={items.map((item) => ({ id: item.title, label: item.label, icon: item.icon, iconColor: item.tone ? iconTones[item.tone].color : undefined }))} />
        {children}
      </div>
    </SectionGroupContext.Provider>
  );
}

function BehaviorSection({
  title,
  tabLabel,
  description,
  icon,
  tone,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  /** Ícone e cor da opção no submenu. */
  icon?: LucideIcon;
  tone?: IconTone;
  /** Nome curto no submenu, quando a seção está num SectionGroup. */
  tabLabel?: string;
  description?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const group = useContext(SectionGroupContext);
  const flat = useContext(SectionFlatContext);
  const marker = useRef<HTMLSpanElement>(null);
  const register = group?.register;
  const label = tabLabel ?? title;
  useLayoutEffect(() => {
    if (!register || !marker.current) return;
    return register(title, label, marker.current, icon, tone);
  }, [register, title, label, icon, tone]);

  if (group) {
    return (
      <>
        <span ref={marker} hidden />
        {group.active === title ? (
          <SectionGroupContext.Provider value={null}>
            <SectionFlatContext.Provider value>
              <div className="grid min-w-0 content-start gap-3">
                {description ? <p className="text-sm leading-5 text-slate-500">{description}</p> : null}
                {children}
              </div>
            </SectionFlatContext.Provider>
          </SectionGroupContext.Provider>
        ) : null}
      </>
    );
  }

  // Sem sanfona: fora de um submenu, a seção aparece sempre aberta.
  if (flat || !onOpenChange) {
    return (
      <section className="rounded-xl border" style={{ background: "var(--ch-panel)", borderColor: "var(--ch-border-strong)" }}>
        <h3 className="flex items-center gap-1.5 px-3 pt-3 text-sm font-semibold sm:px-4" style={{ color: "var(--ch-text)" }}>
          {title}
          {description ? <InfoHint text={description} /> : null}
        </h3>
        <div className="grid gap-3 px-3 py-3 sm:px-4">{children}</div>
      </section>
    );
  }

  return (
    <details
      className="self-start rounded-xl border [&[open]>summary>.section-closed]:hidden [&[open]>summary>.section-open]:inline"
      open={open}
      onToggle={onOpenChange ? (event) => onOpenChange(event.currentTarget.open) : undefined}
      style={{ background: "var(--ch-panel)", borderColor: "var(--ch-border-strong)" }}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 sm:px-4">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--ch-text)" }}>
          {title}
          {description ? <InfoHint text={description} /> : null}
        </span>
        <span className="section-closed text-sm text-slate-500">abrir</span>
        <span className="section-open hidden text-sm text-blue-700">fechar</span>
      </summary>
      <div className="border-t px-3 py-3 sm:px-4 sm:py-4" style={{ borderColor: "var(--ch-border)" }}>
        {children}
      </div>
    </details>
  );
}

function normalizeControlText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function resolveControlTone(label: string, description?: string): ControlTone {
  const text = normalizeControlText(`${label} ${description ?? ""}`);

  if (/(humano|intervencao|opt-out|prompt injection|bots|loops|protecao|seguranca)/.test(text)) {
    return "rose";
  }

  if (/(campanha|lote|delay|temporizacao|tempo|timing|cooldown|janela|reativar|circadiano|pausa|leitura|visualizar|min|max)/.test(text)) {
    return "amber";
  }

  if (/(audio|voz|transcrever|microfone|figurinha|sticker|emoji|reacao|vocal|espontaneo)/.test(text)) {
    return "fuchsia";
  }

  if (/(status|canal|newsletter|stories)/.test(text)) {
    return "violet";
  }

  if (/(grupo|mencionar todos|interativos|todos)/.test(text)) {
    return "emerald";
  }

  if (/(imagem|foto|video|documento|midia|arquivo|salvar)/.test(text)) {
    return "sky";
  }

  if (/(link|localizacao|captacao|crm|qualificacao|pergunta|lead|vip)/.test(text)) {
    return "emerald";
  }

  if (/(mensagem|texto|resposta|citado|conversa|dividir|lido)/.test(text)) {
    return "cyan";
  }

  if (/(agente|ia|aprendizado)/.test(text)) {
    return "violet";
  }

  return "slate";
}

const controlToneToIconTone: Record<ControlTone, IconTone> = {
  cyan: "conversa", emerald: "vendas", sky: "midia", violet: "aprendizado",
  amber: "tempo", rose: "alerta", fuchsia: "voz", slate: "neutro",
};

function resolveNumberFieldMeta(label: string, description?: string): { icon: LucideIcon; tone: ControlTone } {
  const text = normalizeControlText(`${label} ${description ?? ""}`);

  if (/(audio|voz|transcricao|transcrever)/.test(text)) return { icon: AudioLines, tone: "fuchsia" };
  if (/(foto|imagem)/.test(text)) return { icon: ImageIcon, tone: "sky" };
  if (/(video)/.test(text)) return { icon: Video, tone: "sky" };
  if (/(doc|documento)/.test(text)) return { icon: FileText, tone: "sky" };
  if (/(status|destinatario)/.test(text)) return { icon: Globe2, tone: "violet" };
  if (/(campanha|lote)/.test(text)) return { icon: Forward, tone: "amber" };
  if (/(chance|reacao|emoji)/.test(text)) return { icon: Smile, tone: "fuchsia" };
  if (/(figurinha|sticker)/.test(text)) return { icon: Sticker, tone: "fuchsia" };
  if (/(qualificado|vip|score)/.test(text)) return { icon: ShieldCheck, tone: "emerald" };
  if (/(pergunta)/.test(text)) return { icon: MessageSquare, tone: "emerald" };
  if (/(humano|cooldown|reativar)/.test(text)) return { icon: Bell, tone: "rose" };
  if (/(texto)/.test(text)) return { icon: MessageSquare, tone: "cyan" };
  if (/(botao)/.test(text)) return { icon: Send, tone: "cyan" };
  if (/(leitura|visualizar)/.test(text)) return { icon: Eye, tone: "amber" };
  if (/(delay|tempo|timing|min|max|segundo|espera)/.test(text)) return { icon: Timer, tone: "amber" };

  return { icon: Timer, tone: resolveControlTone(label, description) };
}

function ToggleSwitch({ checked, small = false }: { checked: boolean; small?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("relative shrink-0 rounded-full transition", small ? "h-4 w-7" : "h-5 w-9", checked ? "bg-blue-600" : "bg-slate-300")}>
      <span className={cn("absolute rounded-full bg-white transition", small ? "top-0.5 h-3 w-3" : "top-1 h-3 w-3", checked ? (small ? "left-3.5" : "left-5") : (small ? "left-0.5" : "left-1"))} />
    </span>
  );
}

/** Interruptor padrão do editor: azul quando ligado, cinza quando desligado. `compact` vira um chip. */
function ToggleTile({
  icon: Icon,
  tone = "neutro",
  label,
  description,
  checked,
  disabled = false,
  compact = false,
  onChange,
}: {
  icon: LucideIcon;
  /** Cor do ícone pela função; o estado fica no interruptor. */
  tone?: IconTone;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  compact?: boolean;
  onChange: () => void;
}) {
  if (compact) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onChange}
        aria-pressed={checked}
        className={cn(
          "inline-flex min-h-9 items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-55",
          checked ? "border-blue-300 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/60",
        )}
      >
        <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full transition", checked ? "" : "opacity-60")} style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span>{label}</span>
        {description ? <InfoHint text={description} /> : null}
        <ToggleSwitch checked={checked} small />
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onChange}
      aria-pressed={checked}
      className={cn(
        "flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-55",
        checked ? "border-blue-200 bg-blue-50/70" : "border-slate-200 bg-white hover:bg-slate-50",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg transition", checked ? "" : "opacity-60")} style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 text-sm font-semibold leading-4 text-slate-900">{label}</span>
        {description ? <InfoHint text={description} /> : null}
      </span>
      <ToggleSwitch checked={checked} />
    </button>
  );
}

/** Escolha única em botões lado a lado. O título fica à esquerda; as explicações vão para a dica (?). */
/** Cartão de um ajuste: ícone colorido pela função, título e o controle embaixo. */
function FieldCard({ icon: Icon, tone = "neutro", title, help, className, children }: {
  icon?: LucideIcon;
  tone?: IconTone;
  title: string;
  help?: string;
  className?: string;
  children: ReactNode;
}) {
  const color = iconTones[tone];
  return (
    <div className={cn("grid content-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3", className)}>
      <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        {Icon ? (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: color.soft, color: color.color }}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
        {title}
        {help ? <InfoHint text={help} /> : null}
      </span>
      {children}
    </div>
  );
}

function ModeSelector<T extends string>({
  title,
  help,
  icon,
  tone,
  card = false,
  className,
  value,
  options,
  onChange,
}: {
  title?: string;
  help?: string;
  icon?: LucideIcon;
  tone?: IconTone;
  /** Mostra como cartão (título em cima), para montar grades lado a lado. */
  card?: boolean;
  className?: string;
  value: T;
  options: Array<{ value: T; label: string; description: string; help?: string }>;
  onChange: (value: T) => void;
}) {
  const buttons = (
      <div role="radiogroup" aria-label={title} className={cn("flex flex-wrap", card ? "gap-1.5" : "gap-2")}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              data-connecty-contrast={active ? "dark" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border text-sm font-semibold transition",
                card ? "min-h-9 px-3" : "min-h-10 px-3.5",
                active
                  ? "connecty-dark-action border-blue-700 text-white shadow-sm"
                  : "border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700",
              )}
              style={active ? { background: "#1d4ed8" } : undefined}
            >
              {active ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
              {option.label}
              <InfoHint text={option.help ? `${option.description}. ${option.help}` : option.description} />
            </button>
          );
        })}
      </div>
  );
  if (card && title) {
    return <FieldCard icon={icon} tone={tone} title={title} help={help} className={className}>{buttons}</FieldCard>;
  }
  return (
    <div className={cn("grid gap-2", title ? "md:grid-cols-[200px_minmax(0,1fr)] md:items-center" : "", className)}>
      {title ? (
        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          {title}
          {help ? <InfoHint text={help} /> : null}
        </span>
      ) : null}
      {buttons}
    </div>
  );
}

/** Player no estilo do áudio do WhatsApp: botão redondo, ondas que enchem com o progresso e velocidade. */
function VoiceNotePlayer({ src, label }: { src: string; label: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [rate, setRate] = useState(1);
  // Ondas fixas por voz: a mesma voz sempre desenha o mesmo formato.
  const bars = useMemo(() => {
    let seed = 0;
    for (const char of src) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
    const heights: number[] = [];
    for (let index = 0; index < 32; index += 1) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      const wave = Math.sin((index / 32) * Math.PI) * 0.55 + 0.25;
      heights.push(Math.max(0.18, Math.min(1, wave + ((seed % 100) / 100 - 0.5) * 0.5)));
    }
    return heights;
  }, [src]);
  const color = iconTones.voz.color;
  const format = (value: number) => (Number.isFinite(value) && value > 0
    ? `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}` : "0:00");

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }
  function seek(event: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const box = event.currentTarget.getBoundingClientRect();
    audio.currentTime = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * audio.duration;
  }
  function cycleRate() {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  return (
    <div className="inline-flex h-11 w-full max-w-xs items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2 shadow-sm">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setProgress(0); setCurrent(0); }}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => {
          const audio = event.currentTarget;
          setCurrent(audio.currentTime);
          setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pausar ${label}` : `Ouvir ${label}`}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white transition hover:brightness-110"
        style={{ background: color }}
      >
        {playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
      </button>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Posição do áudio"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        onClick={seek}
        onKeyDown={(event) => {
          const audio = audioRef.current;
          if (!audio || !audio.duration) return;
          if (event.key === "ArrowRight") audio.currentTime = Math.min(audio.duration, audio.currentTime + 2);
          if (event.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 2);
        }}
        className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-[2px]"
      >
        {bars.map((height, index) => (
          <span
            key={index}
            className="w-[3px] shrink-0 rounded-full transition-colors"
            style={{ height: `${Math.round(height * 100)}%`, background: (index + 0.5) / bars.length <= progress ? color : "#CBD5E1" }}
          />
        ))}
      </div>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-500">{format(playing || current ? current : duration)}</span>
      <button
        type="button"
        onClick={cycleRate}
        aria-label="Velocidade do áudio"
        className="h-6 shrink-0 rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-600 hover:bg-slate-200"
      >
        {rate === 1 ? "1x" : rate === 1.5 ? "1,5x" : "2x"}
      </button>
    </div>
  );
}

/**
 * Curva de aprendizado: total acumulado de conversas que o agente analisou para aprender, dia a dia.
 * Os números vêm do registro de consumo de cada análise; nada é estimado.
 */
function LearningCurve({ history, enabled }: { history?: Array<{ day: string; count: number }>; enabled: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const days = useMemo(() => {
    // O servidor já manda os 30 dias seguidos, inclusive os sem conversa.
    const list: Array<{ day: string; count: number; total: number }> = [];
    let total = 0;
    for (const item of history ?? []) {
      total += item.count;
      list.push({ ...item, total });
    }
    return list;
  }, [history]);
  if (!history || days.length < 2) return null;
  const total = days[days.length - 1]?.total ?? 0;
  const lastWeek = days.slice(-7).reduce((sum, item) => sum + item.count, 0);
  const color = iconTones.aprendizado.color;
  const width = 600;
  const height = 140;
  const pad = { top: 10, right: 8, bottom: 22, left: 8 };
  const max = Math.max(1, total);
  const x = (index: number) => pad.left + (index / (days.length - 1)) * (width - pad.left - pad.right);
  const y = (value: number) => pad.top + (1 - value / max) * (height - pad.top - pad.bottom);
  const line = days.map((item, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(item.total).toFixed(1)}`).join(" ");
  const area = `${line} L${x(days.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const point = hover === null ? null : days[hover];
  const formatDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

  return (
    <FieldCard icon={Sparkles} tone="aprendizado" title="Curva de aprendizado" help="Cada ponto soma as conversas que o agente analisou para aprender até aquele dia. Últimos 30 dias.">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
        <p className="text-2xl font-semibold tabular-nums text-slate-900">{total.toLocaleString("pt-BR")}<span className="ml-1.5 text-sm font-normal text-slate-500">conversas analisadas em 30 dias</span></p>
        <p className="text-sm text-slate-500">{lastWeek.toLocaleString("pt-BR")} nos últimos 7 dias</p>
      </div>
      {total === 0 ? (
        <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
          {enabled ? "Ainda não há conversas analisadas neste período. A curva começa a subir com os próximos atendimentos." : "Ligue \"Aprender com as conversas\" para o agente começar a aprender com os atendimentos."}
        </p>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full" role="img" aria-label={`Curva de aprendizado: ${total} conversas analisadas em 30 dias`}
            onMouseLeave={() => setHover(null)}
            onMouseMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const ratio = (event.clientX - box.left) / box.width;
              setHover(Math.max(0, Math.min(days.length - 1, Math.round(((ratio * width) - pad.left) / (width - pad.left - pad.right) * (days.length - 1)))));
            }}>
            <defs>
              <linearGradient id="learning-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.18" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} stroke="#E2E8F0" strokeWidth="1" />
            <path d={area} fill="url(#learning-fill)" />
            <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {point && hover !== null ? (
              <>
                <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={y(0)} stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                <circle cx={x(hover)} cy={y(point.total)} r="4" fill={color} stroke="#fff" strokeWidth="2" />
              </>
            ) : null}
            <text x={pad.left} y={height - 6} fontSize="11" fill="#64748B">{formatDay(days[0].day)}</text>
            <text x={width - pad.right} y={height - 6} fontSize="11" fill="#64748B" textAnchor="end">hoje</text>
          </svg>
          {point && hover !== null ? (
            <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-md"
              style={{ left: `${Math.min(78, Math.max(0, (x(hover) / width) * 100 - 10))}%` }}>
              <p className="font-semibold text-slate-900">{formatDay(point.day)}</p>
              <p className="text-slate-600">{point.count} no dia · {point.total} no total</p>
            </div>
          ) : null}
        </div>
      )}
    </FieldCard>
  );
}

function VoiceSelector({
  behavior,
  companyId,
  defaultVoiceId,
  endpoint,
  errorMessage,
  entityIdKey,
  cloneEnabled,
  voices,
  onCloned,
  onSelect,
  onSettingsChange,
}: {
  behavior: WhatsappBehaviorConfig;
  companyId: string;
  defaultVoiceId: string | null;
  endpoint: string;
  errorMessage: string | null;
  entityIdKey: "companyId" | "sectorId";
  cloneEnabled: boolean;
  voices: AudioVoiceOption[];
  onCloned: (audio: WhatsappState["audio"], voiceId: string, notice?: Notice) => void;
  onSelect: (voice: AudioVoiceOption) => void;
  onSettingsChange: (value: WhatsappBehaviorConfig["audioStudioSettings"]) => void;
}) {
  const [voiceSearch, setVoiceSearch] = useState("");
  const [cloneOpen, setCloneOpen] = useState(false);
  const [cloneName, setCloneName] = useState("");
  const [cloneFiles, setCloneFiles] = useState<File[]>([]);
  const [cloneConsent, setCloneConsent] = useState(false);
  const [removeNoise, setRemoveNoise] = useState(true);
  const [cloneSaving, setCloneSaving] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [deletingVoiceId, setDeletingVoiceId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const selectedVoiceId = behavior.audioVoiceId || defaultVoiceId || "";
  const selectedVoice = voices.find((voice) => voice.voiceId === selectedVoiceId) ?? voices[0] ?? null;
  const selectedPreviewUrl = selectedVoice
    ? resolveVoicePreviewUrl(selectedVoice, { companyId, endpoint, entityIdKey })
    : null;
  const canClone = Boolean(companyId && cloneName.trim() && cloneFiles.length > 0 && cloneConsent && !cloneSaving);
  const economyVoice = voices.find((voice) => voice.source === "gemini") ?? null;
  const defaultVoice = defaultVoiceId ? voices.find((voice) => voice.voiceId === defaultVoiceId) ?? null : null;
  const premiumVoice = defaultVoice && defaultVoice.source !== "gemini"
    ? defaultVoice
    : voices.find((voice) => voice.source !== "gemini") ?? null;
  const activeVoiceTier = selectedVoice?.source === "gemini" ? "low_cost" : "premium";
  const visibleVoices = useMemo(() => {
    const search = normalizeVoiceSearch(voiceSearch);
    const tierVoices = voices.filter((voice) =>
      activeVoiceTier === "low_cost" ? voice.source === "gemini" : voice.source !== "gemini",
    );
    const sourceVoices = tierVoices.length > 0 ? tierVoices : voices;

    if (!search) {
      return sourceVoices;
    }

    return sourceVoices.filter((voice) => {
      const haystack = normalizeVoiceSearch([
        voice.name,
        voice.category,
        voice.status,
        voice.source,
        voice.language,
        voice.accent,
        voice.gender,
        voice.useCase,
        voice.isDefault ? "padrao" : "",
      ].filter(Boolean).join(" "));

      return haystack.includes(search);
    });
  }, [activeVoiceTier, voiceSearch, voices]);

  async function submitVoiceClone() {
    if (!canClone) {
      return;
    }

    setCloneSaving(true);
    setCloneError(null);

    try {
      const payload = new FormData();
      payload.set(entityIdKey, companyId);
      payload.set("name", cloneName);
      payload.set("consentAccepted", String(cloneConsent));
      payload.set("removeBackgroundNoise", String(removeNoise));

      for (const file of cloneFiles) {
        payload.append("files", file);
      }

      const response = await fetch(endpoint, {
        method: "POST",
        body: payload,
      });
      const data = (await response.json().catch(() => null)) as VoiceCloneResponse | null;

      if (!response.ok || !data?.audio || !data.voice?.voiceId) {
        throw new Error(data?.error ?? "Não foi possível clonar a voz.");
      }

      onCloned(data.audio, data.voice.voiceId, data.notice);
      setCloneOpen(false);
      setCloneName("");
      setCloneFiles([]);
      setCloneConsent(false);
      setRemoveNoise(true);
    } catch (error) {
      setCloneError(error instanceof Error ? error.message : "Erro inesperado ao clonar voz.");
    } finally {
      setCloneSaving(false);
    }
  }

  async function deleteVoice(voiceId: string) {
    setDeletingVoiceId(voiceId);

    try {
      const response = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [entityIdKey]: companyId, voiceId }),
      });
      const data = (await response.json().catch(() => null)) as { audio?: WhatsappState["audio"]; notice?: Notice; error?: string } | null;

      if (!response.ok || !data?.audio) {
        throw new Error(data?.error ?? "Não foi possível excluir a voz.");
      }

      const resetVoiceId = voiceId === selectedVoiceId ? (defaultVoiceId ?? "") : selectedVoiceId;
      onCloned(data.audio, resetVoiceId, data.notice);
    } catch (error) {
      setCloneError(error instanceof Error ? error.message : "Erro ao excluir voz.");
    } finally {
      setDeletingVoiceId(null);
      setConfirmDeleteId(null);
    }
  }

  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--ch-surface)", borderColor: "var(--ch-border)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm text-slate-500">
            Voz do agente
            <InfoHint text="A voz selecionada será usada nas respostas em áudio do agente." />
          </p>
          <p className="mt-1 text-sm font-semibold" style={{ color: "var(--ch-text)" }}>
            {selectedVoice ? formatVoiceName(selectedVoice.name) : "Nenhuma voz disponível"}
          </p>
        </div>
        {selectedPreviewUrl && selectedVoice ? <VoiceNotePlayer key={selectedPreviewUrl} src={selectedPreviewUrl} label={`a voz ${formatVoiceName(selectedVoice.name)}`} /> : null}
      </div>

      {selectedVoice?.source === "customer" ? (
        <div className={cn(
          "mt-3 rounded-xl border px-3 py-2 text-sm leading-5",
          selectedVoice.status === "verification_required"
            ? "border-amber-200 bg-amber-50 text-amber-800"
            : "border-emerald-200 bg-emerald-50 text-emerald-700",
        )}>
          {selectedVoice.status === "verification_required"
            ? `Sua voz "${selectedVoice.name}" foi clonada mas está pendente de verificação. Enquanto isso, o agente usara a voz padrão.`
            : `Sua voz "${selectedVoice.name}" está clonada e ativa. O agente vai usar esta voz nas respostas em áudio.`}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-800">
          {errorMessage}
        </div>
      ) : null}

      <div role="radiogroup" aria-label="Tipo de áudio" className="mt-3 grid gap-2 md:grid-cols-2">
        <VoiceProviderButton
          active={activeVoiceTier === "low_cost"}
          disabled={!economyVoice}
          detail={economyVoice ? "Menor consumo de créditos por áudio" : "Configure a voz de baixo custo no cofre"}
          label="Áudio baixo custo"
          onClick={() => economyVoice && onSelect(economyVoice)}
        />
        <VoiceProviderButton
          active={activeVoiceTier === "premium"}
          disabled={!premiumVoice}
          detail={premiumVoice ? "Mais qualidade ou voz clonada" : "Configure a voz premium no cofre"}
          label="Áudio premium"
          onClick={() => premiumVoice && onSelect(premiumVoice)}
        />
      </div>

      {activeVoiceTier === "premium" && <AgentVoiceControls cloned={selectedVoice?.source === "customer"} key={`${companyId}:${selectedVoiceId}`} value={behavior.audioStudioSettings} onChange={onSettingsChange} voiceId={selectedVoiceId} endpoint={endpoint} scopeId={companyId} scopeKey={entityIdKey} />}

      {cloneEnabled && activeVoiceTier === "premium" ? (
      <div className="mt-3">
        <BehaviorSection title="Clonar minha voz premium"
          description="Cria uma voz própria a partir de áudios enviados com consentimento. A voz entra no grupo Áudio premium."
          open={cloneOpen} onOpenChange={setCloneOpen}>
          <div>
            <div className="grid gap-3 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <label className="block">
                <span className="mb-1.5 block text-sm text-slate-500">Nome da voz</span>
                <input
                  value={cloneName}
                  onChange={(event) => setCloneName(event.target.value)}
                  placeholder="Minha voz comercial"
                  className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm text-slate-500">Audios de amostra</span>
                <input
                  accept="audio/*,.aac,.m4a,.mp3,.oga,.ogg,.opus,.wav,.webm"
                  className="block w-full rounded-xl border px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-indigo-700"
                  multiple
                  onChange={(event) => setCloneFiles(Array.from(event.target.files ?? []))}
                  type="file"
                />
              </label>
            </div>

            {cloneFiles.length > 0 ? (
              <div className="mt-3 grid gap-2">
                {cloneFiles.map((file) => (
                  <div
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <span className="min-w-0 truncate text-slate-600">{file.name}</span>
                    <span className="shrink-0 text-sm text-slate-500">{formatBytes(file.size)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <label className="flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                <input
                  checked={removeNoise}
                  onChange={(event) => setRemoveNoise(event.target.checked)}
                  type="checkbox"
                />
                <span className="flex items-center gap-1.5">
                  Remover ruído das amostras
                  <InfoHint text="Limpa ruídos de fundo antes de enviar as amostras para clonagem." />
                </span>
              </label>
              <label className="flex min-h-11 items-start gap-3 rounded-xl border px-3 py-2 text-sm leading-5" style={{ borderColor: "var(--ch-border)" }}>
                <input
                  checked={cloneConsent}
                  className="mt-1"
                  onChange={(event) => setCloneConsent(event.target.checked)}
                  type="checkbox"
                />
                <span className="flex items-start gap-1.5">
                  Confirmo que tenho direito e consentimento para clonar esta voz.
                  <InfoHint text="A clonagem só deve ser feita com autorização da pessoa dona da voz." />
                </span>
              </label>
            </div>

            {cloneError ? (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm leading-5 text-rose-700">
                {cloneError}
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                disabled={!canClone}
                onClick={submitVoiceClone}
                style={{ background: "#1d4ed8" }}
              >
                {cloneSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Criar voz
              </button>
              <button
                type="button"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-blue-100 bg-white px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 sm:w-auto"
                onClick={() => {
                  setCloneOpen(false);
                  setCloneError(null);
                }}
              >
                <X className="h-4 w-4" />
                Cancelar
              </button>
            </div>
          </div>
        </BehaviorSection>
      </div>
      ) : null}

      {voices.length > 0 ? (
        <>
          <label className="mt-3 block">
            <span className="mb-1.5 block text-sm text-slate-500">Buscar voz</span>
            <input
              value={voiceSearch}
              onChange={(event) => setVoiceSearch(event.target.value)}
              placeholder="Nome, categoria ou tipo de voz"
              className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </label>

          <div className="mt-3 max-h-[380px] overflow-y-auto rounded-xl border" style={{ borderColor: "var(--ch-border)" }}>
            <div className="divide-y" style={{ borderColor: "var(--ch-border)" }}>
            {visibleVoices.map((voice) => {
              const active = voice.voiceId === selectedVoiceId;

              return (
                <div key={voice.voiceId} className={cn("flex items-center", active ? "bg-blue-50" : "bg-white")}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(voice)}
                  className={cn(
                    "grid min-h-12 min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-3 px-3 py-2 text-left transition",
                    active ? "bg-blue-50" : "bg-white hover:bg-blue-50",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Volume2 className={cn("h-3.5 w-3.5 shrink-0", active ? "text-indigo-700" : "text-slate-500")} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{formatVoiceName(voice.name)}</span>
                      <span className="mt-0.5 block truncate text-sm text-slate-500">
                        {formatVoiceDetails(voice)}
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {voice.source === "customer" ? (
                      <span className={cn(
                        "rounded-lg px-2 py-1 text-sm",
                        voice.status === "verification_required"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-emerald-50 text-emerald-700",
                      )}>
                        {voice.status === "verification_required" ? "pendente" : "pronta"}
                      </span>
                    ) : null}
                    {active ? <span className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2 py-1 text-sm font-semibold text-white"><CheckCircle2 className="h-3.5 w-3.5" />Escolhida</span> : null}
                  </span>
                </button>
                  <span className="flex shrink-0 items-center pr-3">
                    {(voice.source === "customer" || (voice.category === "cloned" && !voice.isDefault)) ? (
                      confirmDeleteId === voice.voiceId ? (
                        <span className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
                          <button
                            type="button"
                            className="rounded-xl bg-rose-50 px-2 py-1 text-sm text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            disabled={deletingVoiceId === voice.voiceId}
                            onClick={(event) => { event.stopPropagation(); deleteVoice(voice.voiceId); }}
                          >
                            {deletingVoiceId === voice.voiceId ? <Loader2 className="inline h-3 w-3 animate-spin" /> : "sim"}
                          </button>
                          <button
                            type="button"
                            className="connecty-dark-chip rounded-xl border px-2 py-1 text-sm hover:brightness-110"
                            onClick={(event) => { event.stopPropagation(); setConfirmDeleteId(null); }}
                          >
                            não
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="rounded-xl p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          title="Excluir voz"
                          onClick={(event) => { event.stopPropagation(); setConfirmDeleteId(voice.voiceId); }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    ) : null}
                  </span>
                </div>
              );
            })}
            </div>
          </div>

          {visibleVoices.length === 0 ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-800">
              Nenhuma voz encontrada neste grupo.
            </div>
          ) : null}

        </>
      ) : (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-800">
          {errorMessage ?? "Nenhuma voz disponível."}
        </div>
      )}
    </div>
  );
}

function VoiceProviderButton({
  active,
  detail,
  disabled,
  label,
  onClick,
}: {
  active: boolean;
  detail: string;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      data-connecty-contrast={active ? "dark" : undefined}
      className={cn(
        "flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
        active ? "connecty-dark-action border-blue-700 text-white shadow-sm" : "border-slate-300 bg-white hover:border-blue-300 hover:bg-blue-50",
      )}
      style={active ? { background: "#1d4ed8" } : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", active ? "border-white bg-white" : "border-slate-400")}>
        {active ? <span className="size-2.5 rounded-full bg-blue-700" /> : null}
      </span>
      <span className="min-w-0">
        <span className={cn("block text-sm font-semibold", active ? "text-white" : "text-slate-900")}>{label}</span>
        <span className={cn("mt-0.5 block text-sm leading-4", active ? "text-white/85" : "text-slate-500")}>{detail}</span>
      </span>
    </button>
  );
}

function DraftNumberInput({ value, min, max, onChange, ...props }: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
} & Omit<React.ComponentProps<"input">, "value" | "min" | "max" | "onChange">) {
  const [draft, setDraft] = useState<string | null>(null);
  const bounded = (text: string) => Math.min(max, Math.max(min, Math.round(Number(text))));
  return <input {...props} type="number" min={min} max={max} step={1}
    value={draft ?? value}
    onFocus={() => setDraft(String(value))}
    onChange={(event) => {
      const text = event.target.value;
      setDraft(text);
      if (text.trim() && Number.isFinite(Number(text))) onChange(bounded(text));
    }}
    onBlur={() => {
      if (draft?.trim() && Number.isFinite(Number(draft))) onChange(bounded(draft));
      setDraft(null);
    }}
  />;
}

function NumberField({
  label,
  description,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  description?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const nextValue = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));
  const fieldMeta = resolveNumberFieldMeta(label, description);
  const FieldIcon = fieldMeta.icon;
  const fieldColor = iconTones[controlToneToIconTone[fieldMeta.tone]];
  const stepClass = "h-8 rounded-lg border border-slate-200 bg-white text-blue-700 transition hover:bg-blue-50";

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-2 py-2">
      <span className="flex items-center gap-1.5 text-sm font-semibold leading-4 text-slate-900">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md" style={{ background: fieldColor.soft, color: fieldColor.color }}><FieldIcon className="h-3.5 w-3.5" /></span>
        <span className="min-w-0 truncate">{label}</span>
        {description ? <InfoHint text={description} /> : null}
      </span>
      <div className="mt-2 grid grid-cols-[32px_1fr_32px] items-center gap-1">
        <button type="button" aria-label={`Diminuir ${label}`} className={stepClass} onClick={() => nextValue(-1)}>-</button>
        <DraftNumberInput
          value={value}
          onChange={onChange}
          aria-label={label}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-center text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          type="number"
          min={min}
          max={max}
        />
        <button type="button" aria-label={`Aumentar ${label}`} className={stepClass} onClick={() => nextValue(1)}>+</button>
      </div>
    </div>
  );
}



function TextAreaField({
  label,
  description,
  value,
  minHeight = "88px",
  placeholder,
  onChange,
}: {
  label: string;
  description?: string;
  value: string;
  minHeight?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-sm text-slate-500">
        {label}
        {description ? <InfoHint text={description} /> : null}
      </span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-y rounded-xl border px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
        placeholder={placeholder}
        style={{ minHeight }}
      />
    </label>
  );
}

function LeadQualificationEditor({
  config,
  entityLabel,
  onAddQuestion,
  onChange,
  onQuestionChange,
  onRemoveQuestion,
  verifications,
}: {
  config: LeadQualificationConfig;
  entityLabel: string;
  verifications: AgentVerificationsState;
  onAddQuestion: () => void;
  onChange: (value: Partial<LeadQualificationConfig>) => void;
  onQuestionChange: (id: string, value: Partial<LeadQualificationQuestion>) => void;
  onRemoveQuestion: (id: string) => void;
}) {
  // Render the draft as entered. Normalization belongs to validation/persistence.
  const normalized = config;
  const entity = entityLabel.toLowerCase();

  return (
    <div className="grid content-start gap-4">
      <BehaviorSection
        title="Playbook comercial"
        icon={Target}
        tone="vendas"
        description={`As perguntas seguem a atividade escolhida e podem ser editadas para o atendimento ${entity === "empresa" ? "desta empresa" : `deste ${entity}`}.`}
      >
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            <ToggleTile
              compact
              icon={ShieldCheck}
              tone="vendas"
              label="Qualificação ativa"
              description="Quando ligado, o agente usa as perguntas da atividade escolhida, com os ajustes salvos aqui, para qualificar o lead e alimentar o CRM."
              checked={normalized.enabled}
              onChange={() => onChange({ enabled: !normalized.enabled })}
            />
            <ToggleTile
              compact
              icon={MessageSquare}
              tone="conversa"
              label="Uma pergunta por vez"
              description="Mantém a conversa natural e evita parecer formulário."
              checked={normalized.askOneQuestionAtATime}
              onChange={() => onChange({ askOneQuestionAtATime: !normalized.askOneQuestionAtATime })}
            />
          </div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-end">
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-500">Produto ou oferta</span>
              <input
                className="h-10 w-full rounded-xl border px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                value={normalized.productName}
                onChange={(event) => onChange({ productName: event.target.value })}
                placeholder="Ex.: mentoria, imóvel, software, procedimento, curso"
              />
            </label>
            <div className="grid gap-2 sm:grid-cols-3">
              <NumberField label="Qualificado" description="Pontuação mínima para virar lead qualificado." value={normalized.qualifyThreshold} min={20} max={100} onChange={(value) => onChange({ qualifyThreshold: value })} />
              <NumberField label="VIP" description="Pontuação mínima para prioridade máxima." value={normalized.vipThreshold} min={30} max={100} onChange={(value) => onChange({ vipThreshold: value })} />
              <NumberField label="Perguntas" description="Quantidade máxima de perguntas de qualificação na conversa." value={normalized.maxQuestionsPerConversation} min={1} max={16} onChange={(value) => onChange({ maxQuestionsPerConversation: value })} />
            </div>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-500">Objetivo comercial</span>
            <textarea
              className="min-h-20 w-full resize-y rounded-xl border px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              value={normalized.commercialObjective}
              onChange={(event) => onChange({ commercialObjective: event.target.value })}
              placeholder="Explique o que faz um lead estar pronto para comprar."
            />
          </label>
        </div>
      </BehaviorSection>

      <BehaviorSection
        title="Perguntas do CRM"
        icon={ListChecks}
        tone="conversa"
        description="Todas as perguntas listadas entram no atendimento, inclusive objeções. Cada resposta soma pontos; marque Desqualifica para zerar o lead com aquela resposta. Resposta não esclarecida fica pendente."
      >
        <div className="grid gap-2">
          {normalized.questions.map((question, index) => (
            <div
              key={question.id}
              className="rounded-xl border px-3 py-2.5"
              style={{ background: "var(--ch-surface)", borderColor: "var(--ch-border)" }}
            >
              <div className="grid gap-2 xl:grid-cols-[170px_minmax(0,1fr)_auto_36px] xl:items-end">
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-blue-700">Pergunta {index + 1} · Nome</span>
                  <input
                    className="h-9 w-full rounded-xl border px-2.5 text-sm font-semibold outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    value={question.label}
                    onChange={(event) => onQuestionChange(question.id, { label: event.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm text-slate-500">Pergunta ao lead</span>
                  <input
                    className="h-9 w-full rounded-xl border px-2.5 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    value={question.question}
                    onChange={(event) => onQuestionChange(question.id, { question: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  aria-pressed={question.required}
                  className={cn(
                    "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border px-2.5 text-sm font-semibold transition",
                    question.required ? "border-blue-300 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-600",
                  )}
                  onClick={() => onQuestionChange(question.id, { required: !question.required })}
                  title="Marca se esta pergunta é essencial para qualificar o lead."
                >
                  Obrigatória
                  <ToggleSwitch checked={question.required} small />
                </button>
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-xl border border-rose-200 bg-white text-rose-700 transition hover:bg-rose-50"
                  onClick={() => onRemoveQuestion(question.id)}
                  title="Excluir pergunta"
                  aria-label={`Excluir pergunta ${index + 1}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <QualificationAnswersEditor question={question} index={index} onChange={onQuestionChange} />
              <QuestionVerificationPicker verifications={verifications} question={question} questionIndex={index} questions={normalized.questions} />
            </div>
          ))}

          <button
            type="button"
            className="inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
            onClick={onAddQuestion}
            disabled={normalized.questions.length >= 16}
          >
            <Plus className="h-4 w-4" />
            Nova pergunta
          </button>
          <p className="text-xs text-slate-500">Em qualquer pergunta você pode ligar uma verificação (CPF, CNPJ, CEP e outras). O valor sai do saldo de consultas quando o agente faz a verificação.</p>
          <UnlinkedVerifications verifications={verifications} questions={normalized.questions} />
        </div>
      </BehaviorSection>

      {/* Sinais de baixa qualificação e regras de próximo passo saíram da tela: a marca Desqualifica nas respostas
          e o "Quando chamar humano" do prompt cobrem o mesmo. Os valores já salvos continuam sendo lidos. */}
    </div>
  );
}

function QualificationAnswersEditor({ question, index, onChange }: {
  question: LeadQualificationQuestion; index: number;
  onChange: (id: string, value: Partial<LeadQualificationQuestion>) => void;
}) {
  const options = question.options ?? [];
  const update = (id: string, patch: Partial<NonNullable<LeadQualificationQuestion["options"]>[number]>) =>
    onChange(question.id, { options: options.map(option => option.id === id ? { ...option, ...patch } : option) });
  return <div className="mt-2 border-t pt-2" style={{ borderColor: "var(--ch-border)" }}>
    {!options.length ? <p role="status" className="mb-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Adicione respostas para pontuar esta pergunta.</p> : (
      <div className="hidden grid-cols-[minmax(0,1fr)_80px_130px_32px] gap-2 px-1 pb-1 text-xs text-slate-500 sm:grid">
        <span>Respostas possíveis</span><span>Pontos</span>
        <span className="flex items-center gap-1">Desqualifica<InfoHint text="Marque somente se esta resposta deve desqualificar o lead, independentemente dos pontos das outras respostas. Para indicar apenas menor interesse, deixe desmarcado e atribua menos pontos. Exemplo: ‘Apenas pesquisando’ pode receber menos pontos sem eliminar o lead." /></span>
        <span />
      </div>
    )}
    <div className="grid gap-1.5">
      {options.map((option, answerIndex) => <div key={option.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_80px_130px_32px]">
        <input aria-label={`Resposta ${answerIndex + 1} da pergunta ${index + 1}`} className="h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500" value={option.label}
          onChange={event => update(option.id, { label: event.target.value })} placeholder="Ex.: Sim, já utilizei" />
        <DraftNumberInput aria-label={`Pontos da resposta ${answerIndex + 1} da pergunta ${index + 1}`} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50"
          type="number" min={0} max={100} disabled={option.disqualifies} value={option.points} onChange={points => update(option.id, { points })} />
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-blue-600" checked={option.disqualifies}
          aria-label={`Desqualifica na resposta ${answerIndex + 1} da pergunta ${index + 1}`}
          onChange={event => update(option.id, { disqualifies: event.target.checked })} /><span className="sm:hidden">Desqualifica</span><span className="hidden sm:inline">Sim</span></label>
        <button type="button" aria-label={`Excluir resposta ${answerIndex + 1} da pergunta ${index + 1}`} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
          onClick={() => onChange(question.id, { options: options.filter(item => item.id !== option.id) })}><X className="size-4" /></button>
      </div>)}
    </div>
    <button type="button" disabled={options.length >= 12} className="mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"
      aria-label={`Adicionar resposta à pergunta ${index + 1}`}
      onClick={() => onChange(question.id, { options: [...options, { id: `answer_${crypto.randomUUID().replaceAll("-", "")}`, label: "", points: 0, disqualifies: false }] })}>
      <Plus className="size-3.5" />Adicionar resposta
    </button>
  </div>;
}



/** Os grupos já separam baixo custo e premium; o nome não precisa repetir isso. */
function formatVoiceName(name: string) {
  return name.replace(/^\s*(baixo custo|premium)\s*[-–:]\s*/i, "") || name;
}

function formatVoiceDetails(voice: AudioVoiceOption) {
  const category = voice.source === "customer" ? "voz própria" : /baixo custo|premium/i.test(voice.category ?? "") ? null : voice.category;
  return [category, voice.language, voice.accent, voice.gender, voice.useCase].filter(Boolean).join(" / ") || "voz padrão";
}

function resolveVoicePreviewUrl(
  voice: AudioVoiceOption,
  input: {
    companyId: string;
    endpoint: string;
    entityIdKey: "companyId" | "sectorId";
  },
) {
  if (voice.previewUrl) {
    return voice.previewUrl;
  }

  if (voice.source !== "gemini" || !input.companyId) {
    return null;
  }

  const params = new URLSearchParams({
    [input.entityIdKey]: input.companyId,
    voiceId: voice.voiceId,
  });

  return `${input.endpoint}/preview?${params.toString()}`;
}

function formatBytes(bytes: number | null | undefined) {
  if (!bytes || bytes <= 0) return "tamanho pendente";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function normalizeVoiceSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}



function normalizeConnectPhoneInput(value: string) {
  return value.replace(/\D/g, "");
}

function formatPairCode(value: string) {
  const compact = value.replace(/\s+/g, "");
  const parts = compact.match(/.{1,4}/g);
  return parts ? parts.join(" ") : value;
}

function CompactConnectionCard({
  instance,
  qrCode,
  pairCode,
  connectMode,
  connectPhone,
  running,
  migrationCopying,
  enabled,
  disabledReason,
  onConnect,
  onCopyMigrationCredential,
  onConnectModeChange,
  onConnectPhoneChange,
  onDisconnect,
  onRefresh,
  onReset,
}: {
  instance: WhatsappState["instance"];
  qrCode: string | null;
  pairCode: string | null;
  connectMode: ConnectionMode;
  connectPhone: string;
  running: string | null;
  migrationCopying: MigrationCredentialKind | null;
  enabled: boolean;
  disabledReason?: string;
  onConnect: () => void;
  onCopyMigrationCredential: (kind: MigrationCredentialKind) => void;
  onConnectModeChange: (mode: ConnectionMode) => void;
  onConnectPhoneChange: (phone: string) => void;
  onDisconnect: () => void;
  onRefresh: () => void;
  onReset: () => void;
}) {
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const autoOpenedQrAttemptRef = useRef<string | null>(null);
  const [passkeyModalOpen, setPasskeyModalOpen] = useState(false);
  const [migrationModalOpen, setMigrationModalOpen] = useState(false);
  const [pairCodeCopied, setPairCodeCopied] = useState(false);
  const notifiedPasskeyAttemptRef = useRef<string | null>(null);
  const status = instance?.status ?? "draft";
  const meta = getStatusMeta(status);
  const Icon = meta.icon;
  const profileImageUrl = instance?.profileImageUrl ?? null;
  const whatsappLabel = instance?.displayName ?? formatPhone(instance?.phoneNumber);
  const latestConnectionAttempt = instance?.connectionDiagnostics?.latestAttempt ?? null;
  const [cardView, setCardView] = useState<"status" | "diagnostico">("status");
  const connectionAttemptFinished = Boolean(latestConnectionAttempt && latestConnectionAttempt.finalStatus !== "pending");
  const passkeyBlockedAttempt = latestConnectionAttempt?.finalStatus === "passkey_blocked" ? latestConnectionAttempt : null;
  const phoneModeSelected = connectMode === "phone";
  const visibleQrCode = phoneModeSelected || status === "connected" || connectionAttemptFinished ? null : qrCode;
  const visiblePairCode = !phoneModeSelected || status === "connected" || connectionAttemptFinished ? null : pairCode;
  const connectPhoneDigits = normalizeConnectPhoneInput(connectPhone);
  const connectionActionDisabled = !enabled || Boolean(running) || (phoneModeSelected && connectPhoneDigits.length < 10);
  const resetActionDisabled = !enabled || Boolean(running) || !instance || (phoneModeSelected && connectPhoneDigits.length < 10);
  const connectionActionIcon = phoneModeSelected ? Smartphone : QrCode;
  const connectionActionLabel = phoneModeSelected
    ? visiblePairCode ? "Gerar novo código" : "Gerar código"
    : instance ? "Gerar novo QR" : "Gerar QR";
  const connectionActionDescription = phoneModeSelected
    ? "Gera um código de pareamento para conectar pelo número informado."
    : "Abre um QR Code para conectar ou reconectar o número pelo WhatsApp.";
  const connectionHelperText = latestConnectionAttempt?.finalStatus === "passkey_blocked"
    ? PASSKEY_CONNECTION_HELP_TEXT
    : !enabled
      ? disabledReason
      : visiblePairCode
        ? "Digite este código no WhatsApp do celular principal do cliente. Não há campo no ConnectyHub para inserir o código."
        : visibleQrCode
          ? "Escaneie o QR Code pelo WhatsApp para concluir."
          : phoneModeSelected
            ? "No celular: WhatsApp > Aparelhos conectados > Conectar aparelho > Conectar com número de telefone."
            : meta.description;
  const qrModeActiveStyle = {
    background: "rgba(var(--ch-whatsapp-rgb),0.12)",
    color: "var(--ch-whatsapp-deep)",
  };
  const phoneModeActiveStyle = {
    background: "rgba(var(--ch-brand-primary-rgb),0.10)",
    color: "var(--ch-brand-primary)",
  };

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (!visibleQrCode) {
        autoOpenedQrAttemptRef.current = null;
        setQrModalOpen(false);
        return;
      }
      const attemptKey = `${instance?.id ?? "new"}:${latestConnectionAttempt?.id ?? "pending"}`;
      // Open when a QR arrives, including delayed polling responses. Refreshing
      // the same attempt must not reopen a dialog the user deliberately closed.
      if (autoOpenedQrAttemptRef.current !== attemptKey) {
        autoOpenedQrAttemptRef.current = attemptKey;
        setQrModalOpen(true);
      }
    });
    return () => { cancelled = true; };
  }, [instance?.id, latestConnectionAttempt?.id, visibleQrCode]);

  useEffect(() => {
    if (!passkeyBlockedAttempt) {
      return;
    }

    if (notifiedPasskeyAttemptRef.current === passkeyBlockedAttempt.id) {
      return;
    }

    notifiedPasskeyAttemptRef.current = passkeyBlockedAttempt.id;
    setPasskeyModalOpen(true);
  }, [passkeyBlockedAttempt]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setPairCodeCopied(false);
    });

    return () => {
      cancelled = true;
    };
  }, [visiblePairCode]);

  async function copyVisiblePairCode() {
    if (!visiblePairCode) {
      return;
    }

    try {
      await navigator.clipboard.writeText(visiblePairCode);
      setPairCodeCopied(true);
    } catch {
      setPairCodeCopied(false);
    }
  }

  return (
    <div
      className="rounded-xl border p-4"
      style={{ background: "var(--ch-panel)", borderColor: "var(--ch-border-strong)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm text-slate-500">
            Conexão WhatsApp
            <InfoHint text={enabled ? "Gera o QR Code para conectar o número e mostra o status atual da instância." : disabledReason ?? "Conexão indisponível neste ambiente."} />
          </p>
          <p className="mt-1 text-base font-semibold" style={{ color: "var(--ch-text)" }}>
            {meta.title}
          </p>
        </div>
        <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", meta.bg, meta.text)}>
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-3 grid items-start gap-4 md:grid-cols-[160px_minmax(0,1fr)] lg:grid-cols-[180px_minmax(0,1fr)_300px]">
      <div
        className="grid min-h-[160px] place-items-center rounded-xl p-3 text-center md:self-stretch"
        style={{ background: "var(--ch-panel-2)", border: "1px solid var(--ch-border)" }}
      >
        {!enabled ? (
          <div>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/10 text-amber-700">
              <PlugZap className="h-6 w-6" />
            </div>
            <p className="mt-2 text-sm leading-4 text-slate-500">
              Instância dedicada pendente
            </p>
          </div>
        ) : visiblePairCode ? (
          <div className="grid place-items-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-sky-500/10 text-sky-700">
              <KeyRound className="h-6 w-6" />
            </div>
            <p className="mt-2 text-sm leading-4 text-sky-700">
              Código de pareamento
            </p>
            <div className="mt-2 inline-flex max-w-full items-center overflow-hidden rounded-xl border border-sky-200 bg-sky-50 text-sky-800">
              <p className="px-3 py-2 text-[18px] font-semibold leading-none">
                {formatPairCode(visiblePairCode)}
              </p>
              <button
                aria-label="Copiar código de pareamento"
                className="grid min-h-10 w-10 shrink-0 place-items-center border-l border-sky-200 text-sky-700 transition hover:bg-sky-100"
                onClick={copyVisiblePairCode}
                title="Copiar código"
                type="button"
              >
                {pairCodeCopied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-2 max-w-[220px] text-sm leading-4 text-slate-500">
              O cliente digita este código no WhatsApp do celular principal.
            </p>
          </div>
        ) : visibleQrCode ? (
          <button className="group cursor-pointer border-0 bg-transparent p-0" onClick={() => setQrModalOpen(true)} title="Clique para abrir o QR Code" type="button">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-700">
              <QrCode className="h-6 w-6" />
            </div>
            <p className="mt-2 text-sm leading-4 text-emerald-700">
              QR Code pronto — clique para ampliar novamente
            </p>
          </button>
        ) : profileImageUrl ? (
          <div className="grid place-items-center">
            <WhatsappAvatar alt={`Foto do WhatsApp ${whatsappLabel}`} fallback={whatsappLabel} imageUrl={profileImageUrl} size="xl" />
          </div>
        ) : (
          <div>
            <div
              className="mx-auto grid h-12 w-12 place-items-center rounded-2xl"
              style={{ background: "rgba(var(--ch-whatsapp-rgb),0.10)", color: "var(--ch-whatsapp-deep)" }}
            >
              <QrCode className="h-6 w-6" />
            </div>
            <p className="mt-2 text-sm leading-4 text-slate-500">
              {phoneModeSelected ? "Código aparece aqui" : "QR aparece aqui"}
            </p>
          </div>
        )}
      </div>

      <div className="min-w-0">
      {latestConnectionAttempt ? (
        <div role="tablist" aria-label="Detalhes da conexão" className="mb-2 flex gap-4 border-b border-slate-200">
          {([["status", "Situação"], ["diagnostico", "Diagnóstico"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={cardView === id} onClick={() => setCardView(id)} className={cn("-mb-px border-b-2 pb-2 text-sm font-medium transition", cardView === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800")}>{label}</button>
          ))}
        </div>
      ) : null}
      {latestConnectionAttempt && cardView === "diagnostico" ? <ConnectionDiagnosticsPanel attempt={latestConnectionAttempt} /> : <>
      <div className="grid gap-2 sm:grid-cols-2">
        <StatusInfoTile connected={status === "connected"} />
        <InfoTile label="Numero" value={formatPhone(instance?.phoneNumber)} />
        <div className="sm:col-span-2"><InfoTile label="Leitura" value={formatDate(instance?.lastSyncedAt)} /></div>
      </div>

      <p className="mt-2 text-sm leading-5 text-slate-500">
        {connectionHelperText}
      </p>

      </>}
      </div>

      <div className="min-w-0 space-y-3 md:col-span-2 lg:col-span-1">
      <div className="grid gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-xl p-1" style={{ background: "var(--ch-panel-2)", border: "1px solid var(--ch-border)" }}>
          <button
            className={cn(
              "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
              connectMode === "qr" ? "shadow-sm" : "text-slate-500 hover:bg-blue-50 hover:text-slate-700",
            )}
            disabled={!enabled || Boolean(running)}
            onClick={() => onConnectModeChange("qr")}
            style={connectMode === "qr" ? qrModeActiveStyle : undefined}
            type="button"
          >
            <QrCode className="h-3.5 w-3.5" />
            QR Code
          </button>
          <button
            className={cn(
              "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
              connectMode === "phone" ? "shadow-sm" : "text-slate-500 hover:bg-blue-50 hover:text-slate-700",
            )}
            disabled={!enabled || Boolean(running)}
            onClick={() => onConnectModeChange("phone")}
            style={connectMode === "phone" ? phoneModeActiveStyle : undefined}
            type="button"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Codigo
          </button>
        </div>

        {phoneModeSelected ? (
          <div className="grid gap-2">
            <label className="grid gap-1">
              <span className="flex items-center gap-1.5 text-sm text-slate-500">
                Telefone com DDI
                <InfoHint text="Use somente numeros, incluindo pais e DDD. Exemplo: 5511999999999." />
              </span>
              <input
                className="min-h-10 rounded-xl border bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-400/70"
                inputMode="tel"
                onChange={(event) => onConnectPhoneChange(event.target.value)}
                placeholder="5511999999999"
                style={{ borderColor: "var(--ch-border)" }}
                type="tel"
                value={connectPhone}
              />
            </label>
          </div>
        ) : null}
      </div>

      <div className="grid gap-2">
        <ActionButton
          icon={connectionActionIcon}
          label={connectionActionLabel}
          description={connectionActionDescription}
          disabled={connectionActionDisabled}
          loading={running === "connect"}
          tone="whatsapp"
          onClick={onConnect}
        />
        <div className="grid grid-cols-3 gap-2 [&>button]:min-h-9">
          <SecondaryAction
            icon={RefreshCcw}
            label="Status"
            compact
            description="Atualiza conexão, número, leitura e foto do WhatsApp."
            disabled={!enabled || Boolean(running) || !instance}
            loading={running === "refresh_status"}
            onClick={onRefresh}
          />
          <SecondaryAction
            icon={Repeat}
            label="Reset"
            compact
            description="Limpa a sessão travada e gera um novo QR ou código sem apagar agente, prompt, arquivos ou comportamento."
            disabled={resetActionDisabled}
            loading={running === "reset_connection"}
            onClick={onReset}
          />
          <SecondaryAction
            icon={Power}
            label="Remover"
            compact
            description="Exclui a conexão para permitir uma nova sem duplicar cobrança."
            disabled={!enabled || Boolean(running) || !instance}
            loading={running === "disconnect"}
            tone="danger"
            onClick={onDisconnect}
          />
        </div>
      </div>
      </div>
      </div>

      {qrModalOpen && visibleQrCode && !connectionAttemptFinished && (
        <DialogFrame onClose={() => setQrModalOpen(false)} aria-label="QR Code ampliado"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              aria-label="Fechar QR Code"
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-700"
              onClick={() => setQrModalOpen(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="mb-3 px-6 text-center text-sm font-semibold text-slate-700">
              Escaneie o QR Code pelo WhatsApp
            </p>
            <Image
              alt="QR Code ampliado"
              className="h-auto w-full rounded-xl"
              height={400}
              src={visibleQrCode}
              unoptimized
              width={400}
            />
            <p className="mt-3 text-center text-xs text-slate-500">
              Abra o WhatsApp &gt; Dispositivos conectados &gt; Conectar dispositivo
            </p>
          </div>
        </DialogFrame>
      )}

      {passkeyModalOpen && passkeyBlockedAttempt && (
        <DialogFrame onClose={() => setPasskeyModalOpen(false)} aria-label="Aviso de conexão"
          aria-labelledby="passkey-blocked-title"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={() => setPasskeyModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border p-5 text-left shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            style={{ background: "var(--ch-surface)", borderColor: "rgba(var(--ch-warning-rgb),0.26)" }}
          >
            <button
              aria-label="Fechar aviso"
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
              onClick={() => setPasskeyModalOpen(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
              <KeyRound className="h-6 w-6" />
            </div>

            <h3 id="passkey-blocked-title" className="mt-4 pr-8 text-lg font-semibold" style={{ color: "var(--ch-text)" }}>
              Verificação extra solicitada
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {PASSKEY_CONNECTION_HELP_TEXT}
            </p>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Você pode tentar resetar a conexão e gerar um novo QR Code. {PASSKEY_CONNECTION_ASSISTED_TEXT}
            </p>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              {!resetActionDisabled ? (
                <button
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 text-sm font-semibold text-amber-700 transition hover:bg-amber-100"
                  onClick={() => {
                    setPasskeyModalOpen(false);
                    onReset();
                  }}
                  type="button"
                >
                  <Repeat className="h-4 w-4" />
                  Tentar reset
                </button>
              ) : null}
              <button
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                onClick={() => {
                  setPasskeyModalOpen(false);
                  setMigrationModalOpen(true);
                }}
                type="button"
              >
                <KeyRound className="h-4 w-4" />
                Migração assistida
              </button>
              <button
                className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
                onClick={() => setPasskeyModalOpen(false)}
                type="button"
              >
                Entendi
              </button>
            </div>
          </div>
        </DialogFrame>
      )}

      {migrationModalOpen && passkeyBlockedAttempt && (
        <DialogFrame onClose={() => setMigrationModalOpen(false)} aria-label="Migração assistida"
          aria-labelledby="passkey-migration-title"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={() => setMigrationModalOpen(false)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 text-left shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            style={{ background: "var(--ch-surface)", borderColor: "rgba(var(--ch-brand-primary-rgb),0.22)" }}
          >
            <button
              aria-label="Fechar migração assistida"
              className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
              onClick={() => setMigrationModalOpen(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>

            <div
              className="grid h-12 w-12 place-items-center rounded-2xl"
              style={{ background: "rgba(var(--ch-ai-rgb),0.10)", color: "var(--ch-ai)" }}
            >
              <KeyRound className="h-6 w-6" />
            </div>

            <h3 id="passkey-migration-title" className="mt-4 pr-8 text-lg font-semibold" style={{ color: "var(--ch-text)" }}>
              Migração assistida
            </h3>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Conecte esta conta no WhatsApp Web oficial, conclua a verificação por chave de acesso e use a extensão para migrar a sessão autenticada.
            </p>

            <div className="mt-4 grid gap-2 text-sm leading-5 text-slate-500">
              <p>1. Instale a extensão Session Migration Connector.</p>
              <p>2. Entre no WhatsApp Web oficial e conclua a verificação pelo celular.</p>
              <p>3. Na extensão, use os botões abaixo para copiar a Server URL e o Instance Token.</p>
              <p>4. Clique em Migrar sessão e volte aqui para atualizar o status.</p>
            </div>

            <a
              className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
              href={PASSKEY_MIGRATION_EXTENSION_URL}
              rel="noreferrer"
              target="_blank"
            >
              <Link2 className="h-4 w-4" />
              Abrir extensão
            </a>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <MigrationCopyButton
                description="URL do servidor"
                disabled={Boolean(migrationCopying)}
                label="Copiar Server URL"
                loading={migrationCopying === "serverUrl"}
                onClick={() => onCopyMigrationCredential("serverUrl")}
              />
              <MigrationCopyButton
                description="Token sensível desta instância"
                disabled={Boolean(migrationCopying)}
                label="Copiar Instance Token"
                loading={migrationCopying === "instanceToken"}
                onClick={() => onCopyMigrationCredential("instanceToken")}
              />
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-800">
              O token permite migrar esta sessão do WhatsApp. Use apenas na extensão indicada e não compartilhe com terceiros.
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                onClick={() => {
                  setMigrationModalOpen(false);
                  onRefresh();
                }}
                type="button"
              >
                <RefreshCcw className="h-4 w-4" />
                Atualizar status
              </button>
              <button
                className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
                onClick={() => setMigrationModalOpen(false)}
                type="button"
              >
                Entendi
              </button>
            </div>
          </div>
        </DialogFrame>
      )}
    </div>
  );
}

function MigrationCopyButton({
  description,
  disabled,
  label,
  loading,
  onClick,
}: {
  description: string;
  disabled: boolean;
  label: string;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="grid min-h-20 gap-1 rounded-xl border border-blue-100 bg-white px-3 py-3 text-left transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> : <Copy className="h-4 w-4 text-blue-600" />}
        {label}
      </span>
      <span className="text-sm leading-4 text-slate-500">{description}</span>
    </button>
  );
}

function ConnectionDiagnosticsPanel({ attempt }: { attempt: ConnectionAttemptDiagnostic }) {
  const tone = getConnectionDiagnosticTone(attempt.finalStatus);
  const latestEvents = attempt.events.slice(-4).reverse();
  const reason = attempt.lastDisconnectReason ?? attempt.finalReason;
  const readableReason = attempt.finalStatus === "passkey_blocked" && reason ? PASSKEY_CONNECTION_REASON_TEXT : reason;

  return (
    <div className="mt-3 rounded-xl border p-3" style={{ background: "var(--ch-panel-2)", borderColor: "var(--ch-border)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">Diagnostico</p>
          <p className={cn("mt-1 text-sm font-semibold leading-4", tone.text)}>
            {formatConnectionFinalStatus(attempt.finalStatus, attempt.mode)}
          </p>
        </div>
        <span className={cn("rounded-full px-2 py-1 text-sm font-semibold", tone.badge)}>
          {attempt.mode === "phone" ? "codigo" : "qr"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <ConnectionDiagnosticCounter label="QR" value={attempt.qrReceivedCount} />
        <ConnectionDiagnosticCounter label="Codigo" value={attempt.pairCodeReceivedCount} />
        <ConnectionDiagnosticCounter label="Polls" value={attempt.statusPollCount} />
      </div>

      {readableReason ? (
        <p className="mt-3 break-words rounded-xl bg-white px-2 py-2 text-sm leading-4 text-slate-500">
          {readableReason}
        </p>
      ) : null}

      {attempt.finalStatus === "passkey_blocked" ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-300/10 px-2 py-2">
          <p className="text-sm text-amber-700">Conexão assistida recomendada</p>
          <p className="mt-1 text-sm leading-4 text-amber-800">
            {PASSKEY_CONNECTION_ASSISTED_TEXT} A validacao deve ser concluida no WhatsApp Web oficial antes de migrar a sessao autenticada.
          </p>
        </div>
      ) : null}

      {attempt.scanDetected !== null ? (
        <p className="mt-2 text-sm leading-4 text-slate-500">
          {attempt.mode === "phone"
            ? attempt.scanDetected ? "Pareamento por código detectado" : "Pareamento por código não confirmado"
            : attempt.scanDetected ? "Leitura do QR detectada" : "Leitura do QR não confirmada"}
        </p>
      ) : null}

      {latestEvents.length > 0 ? (
        <div className="mt-3 grid gap-1.5">
          {latestEvents.map((event) => (
            <div key={`${event.type}-${event.at}`} className="flex items-center justify-between gap-2 text-sm leading-4">
              <span className="truncate text-slate-500">{formatConnectionEventType(event.type)}</span>
              <span className="shrink-0 text-slate-600">{formatConnectionEventTime(event.at)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ConnectionDiagnosticCounter({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white px-2 py-1.5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{value.toLocaleString("pt-BR")}</p>
    </div>
  );
}

function StatusInfoTile({ connected }: { connected: boolean }) {
  return (
    <div className="min-w-0 rounded-xl px-3 py-2" style={{ background: "var(--ch-panel-2)", border: "1px solid var(--ch-border)" }}>
      <p className="text-sm text-slate-500">Status</p>
      <p
        className={cn(
          "mt-1 inline-flex items-center gap-2 break-words text-sm font-semibold leading-4",
          connected ? "text-emerald-700" : "text-rose-700",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_12px_currentColor]",
            connected ? "bg-emerald-400" : "bg-rose-400",
          )}
        />
        {connected ? "conectado" : "não conectado"}
      </p>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl px-3 py-2" style={{ background: "var(--ch-panel-2)", border: "1px solid var(--ch-border)" }}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold leading-4" style={{ color: "var(--ch-text)" }}>{value}</p>
    </div>
  );
}

function ActionButton({
  icon: Icon,
  label,
  description,
  loading,
  disabled,
  compact = false,
  tone = "default",
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  description?: string;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  tone?: "default" | "whatsapp" | "ai";
  onClick: () => void;
}) {
  const actionTheme = tone === "whatsapp"
    ? {
        background: "#1d4ed8",
        boxShadow: "0 10px 24px rgba(29,78,216,0.18)",
      }
    : tone === "ai"
      ? {
          background: "#1d4ed8",
          boxShadow: "0 10px 24px rgba(29,78,216,0.18)",
        }
      : {
          background: "#1d4ed8",
          boxShadow: "0 10px 24px rgba(29,78,216,0.18)",
        };

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      data-connecty-contrast="dark"
      className={cn("connecty-dark-action inline-flex min-h-10 items-center justify-center rounded-xl font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70", compact ? "gap-1 px-2 text-xs" : "w-full gap-2 px-4 text-sm sm:w-auto")}
      style={actionTheme}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      <span className="inline-flex items-center gap-1.5">
        {label}
        {description ? <InfoHint text={description} /> : null}
      </span>
    </button>
  );
}

function SecondaryAction({
  icon: Icon,
  label,
  description,
  loading,
  disabled,
  compact = false,
  tone = "default",
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  description?: string;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  tone?: "default" | "danger";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className={cn(
        "inline-flex w-full items-center justify-center rounded-xl border font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        compact ? "min-h-7 min-w-0 gap-1 px-1 text-xs" : "min-h-9 gap-2 px-3 text-sm sm:w-auto",
        tone === "danger" ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100" : "border-blue-100 bg-white text-blue-700 hover:border-blue-200 hover:bg-blue-50",
      )}
    >
      {loading ? <Loader2 className={cn("shrink-0 animate-spin", compact ? "h-3 w-3" : "h-3.5 w-3.5")} /> : <Icon className={cn("shrink-0", compact ? "h-3 w-3" : "h-3.5 w-3.5")} />}
      <span className="inline-flex items-center gap-1.5">
        {label}
        {description ? <InfoHint text={description} /> : null}
      </span>
    </button>
  );
}

function getStatusMeta(status: WhatsappStatus): {
  icon: LucideIcon;
  label: string;
  title: string;
  description: string;
  bg: string;
  text: string;
} {
  if (status === "connected") {
    return {
      icon: Smartphone,
      label: "conectado",
      title: "WhatsApp conectado",
      description: "O número está pronto para enviar testes e receber conversas.",
      bg: "bg-emerald-400/10",
      text: "text-emerald-700",
    };
  }

  if (status === "qr_pending") {
    return {
      icon: QrCode,
      label: "qr pendente",
      title: "Aguardando leitura",
      description: "Finalize a conexão lendo o QR Code pelo WhatsApp.",
      bg: "bg-amber-400/10",
      text: "text-amber-700",
    };
  }

  if (status === "blocked" || status === "error") {
    return {
      icon: Power,
      label: "erro",
      title: "Conexão com erro",
      description: "Tente reconectar o número ou acione o suporte da plataforma.",
      bg: "bg-rose-400/10",
      text: "text-rose-700",
    };
  }

  return {
    icon: PlugZap,
    label: "não conectado",
    title: "Nenhum WhatsApp ativo",
    description: "Inicie a conexão para parear o número.",
    bg: "bg-cyan-400/10",
    text: "text-blue-700",
  };
}

function formatPhone(value: string | null | undefined) {
  if (!value) {
    return "Não informado";
  }

  return value;
}

function getInitials(value: string) {
  const parts = value
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return "WA";
  }

  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "Pendente";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Pendente";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatConnectionFinalStatus(status: ConnectionFinalStatus, mode?: ConnectionMode) {
  const labels: Record<ConnectionFinalStatus, string> = {
    pending: "Tentativa em andamento",
    success: "Conexão concluída",
    passkey_blocked: "Verificação extra solicitada",
    qr_timeout: mode === "phone" ? "Código expirou antes de conectar" : "QR expirou antes de conectar",
    disconnected: "Desconectou durante a tentativa",
    provider_error: "Erro na conexão",
    reset: "Sessão resetada",
    unknown: "Resultado desconhecido",
  };

  return labels[status];
}

function formatConnectionEventType(type: ConnectionEventType) {
  const labels: Record<ConnectionEventType, string> = {
    connect_requested: "inicio solicitado",
    connect_response: "resposta recebida",
    qr_received: "qr recebido",
    qr_updated: "qr atualizado",
    pair_code_received: "código recebido",
    pair_code_updated: "código atualizado",
    status_poll: "status consultado",
    status_connected: "conexão confirmada",
    status_disconnected: "desconexao informada",
    passkey_blocked: "chave de acesso",
    timeout: "timeout do qr",
    provider_error: "erro na conexão",
    reset_requested: "reset solicitado",
  };

  return labels[type];
}

function formatConnectionEventTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "--:--";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function getConnectionDiagnosticTone(status: ConnectionFinalStatus) {
  if (status === "success") {
    return {
      text: "text-emerald-700",
      badge: "bg-emerald-50 text-emerald-700",
    };
  }

  if (status === "passkey_blocked" || status === "qr_timeout") {
    return {
      text: "text-amber-700",
      badge: "bg-amber-50 text-amber-700",
    };
  }

  if (status === "provider_error" || status === "disconnected") {
    return {
      text: "text-rose-700",
      badge: "bg-rose-50 text-rose-700",
    };
  }

  return {
    text: "text-blue-700",
    badge: "bg-blue-50 text-blue-700",
  };
}

function emptyCloneRealTestSummary(): CloneRealTestSummary {
  return {
    total: 0,
    averageScore: null,
    lastScore: null,
    reviewCount: 0,
    lastEventAt: null,
    events: [],
  };
}

function formatCloneScore(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "--";
  }

  return `${Math.round(value * 100)}%`;
}

function formatCloneReviewFlag(value: string) {
  if (value === "identity_disclosure_risk") {
    return "identidade";
  }

  if (value === "promised_link_without_link") {
    return "link prometido";
  }

  if (value === "link_request_without_link") {
    return "link ausente";
  }

  if (value === "generic_bot_phrase") {
    return "frase generica";
  }

  if (value === "incomplete_response") {
    return "incompleta";
  }

  if (value === "literal_newline_bug") {
    return "quebra texto";
  }

  if (value === "repeated_pattern") {
    return "repeticao";
  }

  if (value === "missed_human_handoff") {
    return "humano";
  }

  if (value === "weak_clone_style_source") {
    return "estilo fraco";
  }

  return value.replace(/_/g, " ");
}

function getHumanizationMetricTextColor(status: CloneHumanizationMetric["status"]) {
  if (status === "good") return "text-emerald-700";
  if (status === "warning") return "text-amber-700";
  return "text-rose-700";
}

function getHumanizationMetricBarColor(status: CloneHumanizationMetric["status"]) {
  if (status === "good") return "bg-emerald-400";
  if (status === "warning") return "bg-amber-400";
  return "bg-rose-400";
}

const defaultSectors = ["Atendimento", "Vendas", "Suporte", "Financeiro"];

/** Sectors already used by the company's agents, followed by the usual ones. */
function companySectors(agents: ClientWhatsappAgent[], companyId: string) {
  const used = agents.filter((agent) => agent.companyId === companyId).map((agent) => agent.sectorName.trim()).filter(Boolean);
  return [...new Set([...used, ...defaultSectors])];
}

/** Choose one of the company's sectors or create a new one, instead of typing over a free field. */
function SectorPicker({ sectors, value, onChange }: { sectors: string[]; value: string; onChange: (value: string) => void }) {
  const known = sectors.some((sector) => sector.toLowerCase() === value.trim().toLowerCase());
  const [creating, setCreating] = useState(!known && value.trim().length > 0);
  const [draft, setDraft] = useState("");
  const options = known || !value.trim() ? sectors : [value, ...sectors];
  return (
    <div className="block">
      <span className="mb-1.5 flex items-center justify-between text-sm text-slate-500">
        Setor
        {!creating ? <button type="button" onClick={() => { setCreating(true); setDraft(""); }} className="inline-flex items-center gap-1 text-[13px] font-semibold text-blue-700 hover:underline"><Plus className="size-3.5" aria-hidden="true" />Criar novo setor</button> : null}
      </span>
      {creating ? (
        <div className="flex gap-2">
          <input autoFocus value={draft} maxLength={60} onChange={(event) => setDraft(event.target.value)} placeholder="Nome do novo setor, ex.: Financeiro"
            onKeyDown={(event) => { if (event.key === "Enter" && draft.trim()) { event.preventDefault(); onChange(draft.trim()); setCreating(false); } }}
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
          <button type="button" disabled={!draft.trim()} onClick={() => { onChange(draft.trim()); setCreating(false); }}
            className="h-11 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white disabled:opacity-50">Criar</button>
          <button type="button" onClick={() => setCreating(false)} className="h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-600">Cancelar</button>
        </div>
      ) : (
        <select value={value} onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20">
          {!value.trim() ? <option value="">Escolha o setor</option> : null}
          {options.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
        </select>
      )}
    </div>
  );
}
