"use client";
import {googleTools,googlePath} from "@/lib/voice-pilot/locations";
import {GoogleContactsIcon} from "@/components/brand/google-pilot";
import { ActivitySelect } from "@/components/connectyhub-os/activity-select";
import type { AgentPromptTemplateId } from "@/lib/whatsapp/agent-prompt-templates";
import { PlanLimitDialog } from "./plan-limit-dialog";
import { CompanySetupPrompt } from "./company-setup-prompt";
import { CompanyScopeBar } from "./company-scope-bar";
import {consultationMoney} from '@/lib/intelligence/money';
import { clientPresentationPath } from "@/lib/ui/operation-routes";
import { panelTheme, panelGroupToneForHref, toneTint } from "@/lib/ui/panel-theme";
import { clientSectionLabel, operationNavigation, groupPanelNavigation, matchesMenuSearch, panelContextLinks, panelDockHrefs, sidebarActiveHref, sidebarNavigation } from "@/lib/ui/panel-navigation";
import { AttendanceChannelIconMark } from "./attendance-channel-icon";
import { CompanySwitcher } from "./company-switcher";
import { isOwnOperation, operationsHome } from "@/lib/ui/admin-areas";
import { metaWorkspaceItems } from "@/lib/meta/workspace-navigation";
import { socialNavigation } from "@/lib/social/policy";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { isClientBillingRecoveryPage } from "@/lib/billing/recovery-paths";
import { GoogleSignupMeasurement } from "@/components/tracking/google-signup-measurement";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  BrainCircuit,
  Building2,
  Camera,
  CalendarDays,
  ChevronDown,
  CheckCircle2,
  CircleDollarSign,
  Coins,
  CreditCard,
  GitBranch,
  Globe2,
  LogOut,
  Loader2,
  LayoutGrid,
  LayoutTemplate,
  Megaphone,
  MessageCircle,
  PhoneCall,
  PlugZap,
  Search,
  Sparkles,
  Server,
  ShieldCheck,
  Star,
  ShoppingBag,
  SlidersHorizontal,
  UserCheck,
  Users,
  Wand2,
  Wrench,
  X,
  Zap,
  AudioLines,
  BadgeCheck,
  BadgePercent,
  CalendarRange,
  ClipboardList,
  CodeXml,
  BookOpen,
  FileSearch,
  Globe,
  Handshake,
  Images,
  LayoutDashboard,
  MousePointerClick,
  Receipt,
  Share2,
  Store,
  TrendingUp,
  Link2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConnectyLogo } from "@/components/brand/connecty-logo";
import { MetaLogo } from "@/components/brand/meta-logo";
import {
  clearAdminImpersonationReturn,
  readAdminImpersonationReturn,
  type AdminImpersonationReturn,
} from "@/lib/admin-impersonation";
import { formatBrazilPhoneInput, formatCnpjInput, formatCpfInput, normalizeBrazilPhoneForApi } from "@/lib/account/input-format";
import {
  isMetaComingSoonClientHref,
  metaFeatureComingSoonMessage,
  metaFeatureComingSoonTitle,
} from "@/lib/meta/launch-status";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  tone?: AccentTone;
  badge?: string;
  badgeTone?: "green" | "amber" | "rose";
  comingSoon?: boolean;
};

type NavSection = {
  label: string;
  items: NavItem[];
};

type AccentTone = "red" | "teal" | "emerald" | "sky" | "blue" | "violet" | "amber" | "rose" | "fuchsia" | "slate";

type NotificationTone = "green" | "cyan" | "amber" | "rose" | "zinc";

export type ConnectyShellNotification = {
  id: string;
  title: string;
  description: string;
  meta?: string | null;
  occurredAt?: string | null;
  tone?: NotificationTone;
};

type BillingAccessClientStatus = {
  state: "trial_active" | "trial_low_credits" | "trial_no_credits" | "trial_expired" | "paid_active" | "paid_no_credits" | "paid_expired" | "inactive";
  canUseBillableFeatures: boolean;
  balanceCredits: number;
  reservedCredits?: number;
  availableCredits?: number;
  /** Plain-language balance: replies the credits cover at the recent average. */
  estimatedReplies?: number | null;
  trialDaysRemaining: number | null;
  includedCredits: number;
  usedCredits: number;
  bannerTone: "green" | "amber" | "rose" | "cyan";
  bannerTitle: string;
  bannerDescription: string;
  ctaLabel: string;
  ctaHref: string;
};

type AccountCompletionAccountType = "person" | "company";

type AccountCompletionClientStatus = {
  isComplete: boolean;
  missingFields: string[];
  fullName: string | null;
  email: string | null;
  phone: string | null;
  phoneNormalized: string | null;
  phoneVerified: boolean;
  phoneWhatsappExists: boolean | null;
  cpfPreview: string | null;
  documentType: "cpf" | "cnpj" | null;
  accountType: AccountCompletionAccountType | null;
  companyName: string | null;
  signupCompletedAt: string | null;
  isPlatformAdmin: boolean;
};

type WhatsappCheckState = {
  state: "idle" | "incomplete" | "checking" | "valid" | "not_found" | "error";
  phoneNormalized: string | null;
  message: string | null;
};

type ConnectyShellNotificationsContextValue = {
  setNotificationGroup: (source: string, notifications: ConnectyShellNotification[]) => void;
  clearNotificationGroup: (source: string) => void;
};

const ConnectyShellNotificationsContext = createContext<ConnectyShellNotificationsContextValue | null>(null);

export function useConnectyShellNotifications() {
  return useContext(ConnectyShellNotificationsContext);
}

// ─── Navigation ───────────────────────────────────────────────────────────────

const adminSections: NavSection[] = [
  {
    label: "Operação",
    items: [
      { label: "Dashboard",   href: "/admin",              icon: BarChart3, tone: "blue" },
      { label: "Estúdio de criativos", href: "/admin/criativos", icon: Camera, tone: "violet" },
      { label: "Conexões", href: "/admin/conexoes", icon: PlugZap, tone: "teal" },
      { label: "Agentes WhatsApp", href: "/admin/whatsapp/agentes", icon: Bot, tone: "teal" },
      { label: "WhatsApp Business", href: "/admin/whatsapp-business", icon: BadgeCheck, tone: "teal" },
      { label: "Instagram e Facebook", href: "/admin/meta/social", icon: Camera, tone: "fuchsia" },

      { label: "WhatsApp Interno", href: "/admin/whatsapp/atendimento", icon: MessageCircle, tone: "emerald" },
      { label: "Inteligencia",href: "/admin/inteligencia", icon: BrainCircuit, tone: "violet" },
      { label: "Criativos IA", href: "/admin/conteudo",     icon: Globe2, tone: "sky" },
      { label: "Setores",     href: "/admin/setores",      icon: GitBranch, tone: "teal" },
      { label: "CEO IA",      href: "/admin/ceo",          icon: Wand2, tone: "fuchsia" },
      { label: "Aprovações",  href: "/admin/aprovacoes",   icon: ShieldCheck, tone: "amber" },
    ],
  },
  {
    label: "Redes sociais",
    items: socialNavigation("admin").filter(item => item.key !== "contas").map(item => ({ label: item.label, href: item.href, icon: item.key === "calendario" ? CalendarDays : item.key === "whatsapp" ? MessageCircle : Globe2, tone: item.key === "whatsapp" ? "emerald" : "blue" })),
  },
  {
    label: "Meta e tráfego",
    items: [
      { label: "Meta Ads",    href: "/admin/trafego/meta-ads",   icon: Megaphone, tone: "fuchsia" },
      { label: "Meta e WhatsApp oficial", href: "/admin/meta", icon: MessageCircle, tone: "teal" },
      { label: "Google Ads",  href: "/admin/trafego/google-ads", icon: Search, tone: "blue" },
      { label: "Central Google", href: "/admin/google", icon: Search, tone: "blue" },
      { label: "Analytics do site", href: "/admin/analytics", icon: BarChart3, tone: "blue" },
      { label: "Busca orgânica", href: "/admin/seo", icon: Search, tone: "blue" },
      { label: "Presença nas IAs", href: "/admin/presenca-ias", icon: Sparkles, tone: "violet" },
      { label: "Visao Geral", href: "/admin/trafego",            icon: BarChart3, tone: "sky" },
    ],
  },
  {
    label: "Clientes",
    items: [
      { label: "Clientes",          href: "/admin/clientes",          icon: Users, tone: "sky" },
      { label: "Planos",            href: "/admin/planos",            icon: Coins, tone: "amber" },
      { label: "Contratos personalizados", href: "/admin/contratos", icon: Coins, tone: "amber" },
      { label: "Reuniões de projetos", href: "/admin/reunioes", icon: CalendarDays, tone: "emerald" },
      { label: "Campanhas comerciais", href: "/admin/campanhas-comerciais", icon: Coins, tone: "emerald" },
      { label: "Produtos CH",       href: "/admin/produtos-connectyhub", icon: ShoppingBag, tone: "amber" },
      { label: "Compliance Produtos", href: "/admin/compliance-produtos", icon: ShieldCheck, tone: "rose" },
      { label: "WhatsApp Clientes", href: "/admin/clientes/whatsapp", icon: MessageCircle, tone: "teal" },
      { label: "Integracoes",       href: "/admin/clientes/integracoes", icon: PlugZap, tone: "teal" },
    ],
  },
  {
    label: "Desenvolvimento",
    items: [
      { label: "Max interno", href: "/admin/max", icon: Bot, tone: "violet" },
      { label: "Projetos e chaves", href: "/admin/desenvolvedores", icon: CodeXml, tone: "blue" },
      { label: "Documentação interna", href: "/admin/documentacao", icon: BookOpen, tone: "teal" },
      { label: "API WhatsApp",      href: "/admin/api-whatsapp",      icon: PlugZap, tone: "emerald" },
      { label: "API oficial Meta", href: "/admin/api-oficial", icon: ShieldCheck, tone: "blue" },
      { label: "API de IA",         href: "/admin/api-ia",            icon: PlugZap, tone: "emerald" },
      { label: "API de Consultas", href: "/admin/api-consultas", icon: FileSearch, tone: "teal" },
      { label: "API de Voz e Áudio",                   href: "/admin/voz",               icon: Megaphone, tone: "violet" },
    ],
  },
  {
    label: "Sistema",
    items: [
      { label: "Infraestrutura", href: "/admin/infrastructure", icon: GitBranch, tone: "blue" },
      { label: "Manutenção",    href: "/admin/maintenance",  icon: Wrench, tone: "rose" },
      { label: "Segurança",     href: "/admin/seguranca",    icon: ShieldCheck, tone: "rose" },
      { label: "Financeiro",    href: "/admin/financeiro",   icon: CircleDollarSign, tone: "amber" },
      { label: "Configurações", href: "/admin/configuracoes",icon: SlidersHorizontal, tone: "blue" },
    ],
  },
];

const restrictedClientSections: NavSection[] = [{ label: "Sua conta", items: [
  { label: "Consultas e Pesquisa", href: "/dashboard/consultas", icon: PlugZap, tone: "blue" },
  { label: "Minha Conta", href: "/dashboard/minha-conta", icon: CreditCard, tone: "blue" },
  { label: "Meus projetos", href: "/dashboard/infraestrutura", icon: Server, tone: "teal" },
  { label: "Minhas compras", href: "/dashboard/meus-produtos", icon: ShoppingBag, tone: "sky" },
  { label: "Pagamento do plano", href: "/dashboard/planos", icon: Coins, tone: "amber" },
]}];

const clientSections: NavSection[] = [
  {
    label: "Vendas",
    items: [
      { label: "Dashboard",    href: "/dashboard",                icon: BarChart3, tone: "blue" },
      { label: "Minha Empresa",href: "/dashboard/empresa",        icon: Building2, tone: "sky" },
      { label: "Estúdio de criativos", href: "/dashboard/criativos", icon: Camera, tone: "violet" },
      { label: "Agentes",      href: "/dashboard/whatsapp",       icon: Bot, tone: "violet" },
      { label: "Atendimento",  href: "/dashboard/atendimento",    icon: MessageCircle, tone: "blue" },
      { label: "WhatsApp Business", href: "/dashboard/whatsapp-business", icon: BadgeCheck, tone: "teal" },
      { label: "Ligações",     href: "/dashboard/ligacoes",       icon: PhoneCall, tone: "emerald" },
      { label: "Agenda",       href: "/dashboard/agenda",         icon: CalendarDays, tone: "emerald" },
    ],
  },
  {
    label: "Redes sociais",
    // Connected accounts live in Conexões; this group only keeps publishing areas.
    items: [...socialNavigation("client").filter(item => item.key !== "contas").map<NavItem>(item => ({ label: item.label, href: item.href, icon: item.key === "calendario" ? CalendarDays : item.key === "whatsapp" ? MessageCircle : item.key === "contas" ? PlugZap : Globe2, tone: item.key === "whatsapp" ? "emerald" : "blue" }))],
  },
  {
    label: "Meta",
    // The old Central Meta home now opens Conexões, so it is not listed.
    items: metaWorkspaceItems.filter(item => item.key !== "overview" && item.key !== "atendimento").map(item => ({ label: item.label, href: item.href, icon: item.key === "ads" ? Megaphone : item.key === "chat" ? MessageCircle : Globe2, tone: "blue" })),
  },
  {
    label: "Crescimento",
    items: [
      { label: "Google Ads", href: "/dashboard/trafego/google-ads", icon: Search, tone: "blue" },
      { label: "Central Google", href: "/dashboard/google", icon: Search, tone: "blue" },
      { label: "Google Analytics", href: "/dashboard/analytics", icon: BarChart3, tone: "blue" },
      { label: "Busca orgânica", href: "/dashboard/seo", icon: Search, tone: "blue" },
      { label: "Catálogo de Vendas", href: "/dashboard/links",         icon: ShoppingBag, tone: "sky" },
      { label: "Página da loja",  href: "/dashboard/loja",            icon: LayoutTemplate, tone: "sky" },
      { label: "Campanhas e benefícios", href: "/dashboard/campanhas-comerciais", icon: Coins, tone: "emerald" },
      { label: "Automações",      href: "/dashboard/automacoes",       icon: Zap, tone: "violet" },
      { label: "Produtos ConnectyHub", href: "/dashboard/produtos-connectyhub", icon: Store, tone: "blue" },
      { label: "Produtos",        href: "/dashboard/produtos",         icon: ShoppingBag, tone: "amber" },
      { label: "Contas conectadas", href: "/dashboard/integracoes",      icon: Link2, tone: "teal" },
      { label: "Minha infraestrutura", href: "/dashboard/infraestrutura", icon: Server, tone: "teal" },
      { label: "Estúdio de Voz e Áudio AI",              href: "/dashboard/voz",              icon: Megaphone, tone: "violet" },
      { label: "Consultas e Pesquisa",                   href: "/dashboard/consultas",        icon: PlugZap, tone: "emerald" },
      { label: "Saldo e créditos", href: "/dashboard/creditos", icon: Coins, tone: "amber" },
      { label: "Planos",           href: "/dashboard/planos",           icon: Coins, tone: "amber" },
      { label: "Minhas compras", href: "/dashboard/meus-produtos", icon: ShoppingBag, tone: "blue" },
      { label: "Minha Conta",      href: "/dashboard/minha-conta",      icon: CreditCard, tone: "blue" },
    ],
  },
];

// ─── Shell ────────────────────────────────────────────────────────────────────

type ConnectyShellProps = {
  mode: "admin" | "client";
  children: ReactNode;
  isPlatformAdmin?: boolean;
  workspaceName?: string;
  userLabel?: string;
  activeHref?: string;
  userAvatarUrl?: string | null;
  initialNotifications?: ConnectyShellNotification[];
};

export function ConnectyShell(props: ConnectyShellProps) {
  const parentShell = useContext(ConnectyShellNotificationsContext);

  if (parentShell) {
    return (
      <NestedConnectyShell
        initialNotifications={props.initialNotifications}
        parentShell={parentShell}
      >
        {props.children}
      </NestedConnectyShell>
    );
  }

  return <ConnectyShellRoot {...props} />;
}

function NestedConnectyShell({
  children,
  initialNotifications = [],
  parentShell,
}: {
  children: ReactNode;
  initialNotifications?: ConnectyShellNotification[];
  parentShell: ConnectyShellNotificationsContextValue;
}) {
  const sourceId = useId();

  useEffect(() => {
    const source = `nested-shell:${sourceId}`;

    if (initialNotifications.length === 0) {
      parentShell.clearNotificationGroup(source);
      return;
    }

    parentShell.setNotificationGroup(source, initialNotifications);

    return () => parentShell.clearNotificationGroup(source);
  }, [initialNotifications, parentShell, sourceId]);

  return <>{children}</>;
}

function ConnectyShellRoot({
  mode,
  children,
  isPlatformAdmin = false,
  workspaceName,
  userLabel,
  activeHref,
  userAvatarUrl,
  initialNotifications = [],
}: ConnectyShellProps) {
  const pathname  = usePathname();
  const active    = activeHref ?? pathname ?? "/";
  const [publishingService,setPublishingService]=useState(false);
  const [hasProjects, setHasProjects] = useState(false);
  const [consultationCredits, setConsultationCredits] = useState<number | null>(null);
  const [billingAccess, setBillingAccess] = useState<BillingAccessClientStatus | null>(null);
  const [workspaceRequired, setWorkspaceRequired] = useState(false);
  const [serviceUpgrade, setServiceUpgrade] = useState(false);
  // Só restringe depois de saber a situação do plano; enquanto carrega, mostra o menu normal (evita o menu "pular").
  const restricted = !isPlatformAdmin && Boolean(billingAccess) && ["paid_expired", "trial_expired", "inactive"].includes(billingAccess!.state);
  const accountSections = workspaceRequired
    ? [{ label: "Sua conta", items: [{ label: "Criar empresa", href: "/dashboard/empresa", icon: Building2 }, ...restrictedClientSections[0].items] }]
    : restrictedClientSections;
  const clientVisibleSections = clientSections.map(section => ({ ...section, items: section.items.filter(item => hasProjects || item.href !== "/dashboard/infraestrutura") }));
  const sections = mode === "admin"
    ? operationNavigation(clientSections, adminSections)
    : groupPanelNavigation(workspaceRequired ? accountSections : clientVisibleSections, "client")
      .map(section => ({ ...section, label: clientSectionLabel(section.label) }));
  const activeItem = resolveActiveItem(sections, active);
  // Restricted (expired) accounts keep their few account links visible.
  const sidebarSections = restricted ? sections : sidebarNavigation(sections, mode);
  const sidebarActive = resolveActiveItem(sidebarSections, sidebarActiveHref(active, mode));
  const activeTone: AccentTone = activeItem?.tone ?? "blue";
  const name      = mode === "admin" ? "ConnectyHub" : (workspaceName ?? "Minha empresa");
  const role      = mode === "admin" ? "Administrador da plataforma" : (userLabel && !userLabel.startsWith("workspace") ? userLabel : "Sua conta");
  const switchTo  = "/admin";
  const switchLbl = "Ir para a administração";
  const canSwitch = mode === "client" && isPlatformAdmin;
  const pageLabel = activeItem?.label ?? "Dashboard";
  const mobileDockItems = getMobileDockItems(sections, mode, active);
  const contextNavigation = panelContextLinks(active, mode);
  // A tab is shown only when its page is in the authorized menu; "Visitantes da loja" lives under the
  // Atendimento page itself, so it follows that page's access.
  const isAllowedHref = (href: string) => sections.some(section => section.items.some(allowed => allowed.href === href));
  const contextLinks = contextNavigation?.items.filter(item => {
    const href = item.href.split("#")[0];
    return isAllowedHref(href) || (item.icon === "visitors" && isAllowedHref(href.replace(/\/visitantes$/, "")));
  }) ?? [];
  const showContacts=googleTools.contacts[mode]===pathname;
  const logoTone  = "blue";
  const isAccountPage = active === "/dashboard/minha-conta" || active.startsWith("/dashboard/minha-conta/");
  const isAttendancePage = active === "/dashboard/atendimento" || active === "/admin/whatsapp/atendimento";
  const isBillingRecoveryPage = (publishingService && /^\/dashboard\/redes-sociais(?:\/(?:publicacoes|calendario|biblioteca|contas))?$/.test(active)) || isClientBillingRecoveryPage(active) || (workspaceRequired && active === "/dashboard/empresa");
  const [avatarUrl, setAvatarUrl] = useState(userAvatarUrl ?? null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(current => !current);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    function updateKeyboard() {
      document.documentElement.dataset.mobileKeyboard = viewport && viewport.height < window.innerHeight - 150 ? "open" : "closed";
    }
    viewport?.addEventListener("resize", updateKeyboard);
    updateKeyboard();
    return () => { viewport?.removeEventListener("resize", updateKeyboard); delete document.documentElement.dataset.mobileKeyboard; };
  }, []);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [comingSoonItem, setComingSoonItem] = useState<NavItem | null>(null);
  const [notificationGroups, setNotificationGroups] = useState<Record<string, ConnectyShellNotification[]>>({});

  const [accountCompletion, setAccountCompletion] = useState<AccountCompletionClientStatus | null>(null);
  const [accountCompletionChecked, setAccountCompletionChecked] = useState(mode !== "client" || isPlatformAdmin);
  const [, setAccountCompletionDismissed] = useState(false);
  const [trialReminderState, setTrialReminderState] = useState<{ key: string | null; dismissed: boolean | null }>({
    key: null,
    dismissed: null,
  });

  useEffect(() => {
    function handleAvatarUpdated(event: Event) {
      const detail = (event as CustomEvent<{ avatarUrl?: string | null }>).detail;

      if (detail?.avatarUrl) {
        setAvatarUrl(detail.avatarUrl);
      }
    }

    window.addEventListener("connectyhub:avatar-updated", handleAvatarUpdated);

    return () => window.removeEventListener("connectyhub:avatar-updated", handleAvatarUpdated);
  }, []);

  const accountCompletionPending = mode === "client" && !isPlatformAdmin && accountCompletion?.isComplete === false;
  const accountCompletionGateActive = mode === "client" && !isPlatformAdmin && (!accountCompletionChecked || accountCompletionPending);
  const trialReminderStatus = billingAccess
    && billingAccess.balanceCredits > 0
    && (billingAccess.state === "trial_active" || billingAccess.state === "trial_low_credits")
    ? billingAccess
    : null;
  const trialReminderMilestone = trialReminderStatus
    ? Math.floor(Math.max(trialReminderStatus.usedCredits, 0) / 100) * 100
    : 0;
  const trialReminderStorageKey = useMemo(() => {
    if (mode !== "client" || !accountCompletion?.isComplete || !accountCompletion.signupCompletedAt) {
      return null;
    }

    const identity = accountCompletion.email ?? accountCompletion.phoneNormalized ?? accountCompletion.phone ?? "client";

    return `connectyhub:trial-bonus-reminder:${identity}:${accountCompletion.signupCompletedAt}:${trialReminderMilestone}`;
  }, [
    accountCompletion?.email,
    accountCompletion?.isComplete,
    accountCompletion?.phone,
    accountCompletion?.phoneNormalized,
    accountCompletion?.signupCompletedAt,
    mode,
    trialReminderMilestone,
  ]);
  const trialReminderReady = trialReminderState.key === trialReminderStorageKey && trialReminderState.dismissed === false;
  const showTrialReminder = mode === "client"
    && !accountCompletionPending
    && accountCompletion?.isComplete === true
    && trialReminderReady
    && trialReminderStatus !== null;
  const showAttendanceBillingHeader = mode === "client"
    && isAttendancePage
    && !accountCompletionGateActive
    && billingAccess !== null
    && billingAccess.state !== "paid_active";

  const setNotificationGroup = useCallback((source: string, notifications: ConnectyShellNotification[]) => {
    setNotificationGroups((current) => {
      const next = { ...current };

      if (notifications.length === 0) {
        delete next[source];
      } else {
        next[source] = notifications;
      }

      return next;
    });
  }, []);

  const clearNotificationGroup = useCallback((source: string) => {
    setNotificationGroups((current) => {
      if (!current[source]) {
        return current;
      }

      const next = { ...current };
      delete next[source];
      return next;
    });
  }, []);

  const shellNotificationContext = useMemo(
    () => ({ setNotificationGroup, clearNotificationGroup }),
    [clearNotificationGroup, setNotificationGroup],
  );
  const notifications = useMemo(
    () => [
      ...initialNotifications,
      ...Object.values(notificationGroups).flat(),
    ].sort((left, right) => dateTime(right.occurredAt) - dateTime(left.occurredAt)),
    [initialNotifications, notificationGroups],
  );
  const notificationCount = notifications.length;

  useEffect(() => {
    if (mode !== "client" || isPlatformAdmin) {
      return;
    }

    let cancelled = false;
    let leaving = false;

    async function loadBillingAccess() {
      try {
        const response = await fetch("/api/dashboard/billing/status", { cache: "no-store" });
        const data = (await response.json().catch(() => null)) as { consultationCredits?:number|null; hasProjects?: boolean; publishingService?:boolean; billingAccess?: BillingAccessClientStatus; workspaceRequired?: boolean; platformAdmin?: boolean } | null;

        // A client screen left open after "Voltar ao admin": the session is the owner's again.
        // Reloading sends it to the admin panel; the wait lets a return already under way finish.
        if (response.ok && data?.platformAdmin) {
          if (!cancelled && !leaving) {
            leaving = true;
            setBillingAccess(null);
            window.setTimeout(() => window.location.reload(), 3_000);
          }
          return;
        }

        if (!cancelled && response.ok && data?.billingAccess) {
          setBillingAccess(data.billingAccess);
          setPublishingService(data.publishingService===true);
          setHasProjects(data.hasProjects === true);
          setConsultationCredits(typeof data.consultationCredits === "number" ? data.consultationCredits : null);
          setWorkspaceRequired(data.workspaceRequired === true);
        } else if (!cancelled) {
          setBillingAccess(null); setConsultationCredits(null);
          setWorkspaceRequired(false);
        }
      } catch {
        if (!cancelled) {
          setBillingAccess(null); setConsultationCredits(null);
        }
      }
    }

    void loadBillingAccess();
    const intervalId = window.setInterval(loadBillingAccess, 15_000);

    function refreshOnFocus() {
      void loadBillingAccess();
    }

    function refreshOnVisibility() {
      if (document.visibilityState === "visible") {
        void loadBillingAccess();
      }
    }

    function refreshOnBillingEvent() {
      void loadBillingAccess();
    }

    function syncBillingStatus(event: Event) {
      const detail = event instanceof CustomEvent ? event.detail : null;

      if (detail && typeof detail === "object" && typeof detail.state === "string") {
        setBillingAccess(detail as BillingAccessClientStatus);
      }
    }

    window.addEventListener("focus", refreshOnFocus);
    window.addEventListener("connectyhub:billing-refresh", refreshOnBillingEvent);
    window.addEventListener("connectyhub:billing-status", syncBillingStatus);
    document.addEventListener("visibilitychange", refreshOnVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshOnFocus);
      window.removeEventListener("connectyhub:billing-refresh", refreshOnBillingEvent);
      window.removeEventListener("connectyhub:billing-status", syncBillingStatus);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
    };
  }, [isPlatformAdmin, mode]);

  useEffect(() => {
    if (mode !== "client" || isPlatformAdmin) {
      return;
    }

    let cancelled = false;

    async function loadAccountCompletion() {
      try {
        const response = await fetch("/api/account/completion", { cache: "no-store" });
        const data = (await response.json().catch(() => null)) as {
          accountCompletion?: AccountCompletionClientStatus;
        } | null;

        if (!cancelled && response.ok && data?.accountCompletion) {
          setAccountCompletion(data.accountCompletion);
          setAccountCompletionDismissed(data.accountCompletion.isComplete);
        }
      } catch {
        if (!cancelled) {
          setAccountCompletion(null);
        }
      } finally {
        if (!cancelled) {
          setAccountCompletionChecked(true);
        }
      }
    }

    void loadAccountCompletion();

    return () => {
      cancelled = true;
    };
  }, [isPlatformAdmin, mode]);

  useEffect(() => {
    if (mode !== "client" || isPlatformAdmin) {
      return;
    }

    const originalFetch = window.fetch.bind(window);

    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const response = await originalFetch(...args);

      if (response.status === 402 || response.status === 428) {
        const data = (await response.clone().json().catch(() => null)) as {
          accountCompletion?: AccountCompletionClientStatus;
          billingAccess?: BillingAccessClientStatus;
        } | null;

        if (response.status === 428 && data?.accountCompletion) {
          setAccountCompletion(data.accountCompletion);
          setAccountCompletionChecked(true);
          setAccountCompletionDismissed(false);
        }

        if (data?.billingAccess) {
          setBillingAccess(data.billingAccess);
        }
      }

      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, [isPlatformAdmin, mode]);

  useEffect(() => {
    if (mode !== "client" || !trialReminderStorageKey) {
      return;
    }

    const timer = window.setTimeout(() => {
      let dismissed = false;

      try {
        dismissed = window.localStorage.getItem(trialReminderStorageKey) === "1";
      } catch {
        dismissed = false;
      }

      setTrialReminderState({ key: trialReminderStorageKey, dismissed });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [mode, trialReminderStorageKey]);

  const handleTrialReminderClose = useCallback(() => {
    if (trialReminderStorageKey) {
      try {
        window.localStorage.setItem(trialReminderStorageKey, "1");
      } catch {
        // Ignore local storage failures; the modal can be dismissed for this session.
      }
    }

    setTrialReminderState({ key: trialReminderStorageKey, dismissed: true });
  }, [trialReminderStorageKey]);

  const handleComingSoonClick = useCallback((item: NavItem) => {
    setComingSoonItem(item);
    setMobileMenuOpen(false);
  }, [setComingSoonItem, setMobileMenuOpen]);

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.currentTarget.value = "";

    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.set("avatar", file);
    setAvatarUploading(true);
    setAvatarError(null);

    try {
      const response = await fetch("/api/account/avatar", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => null)) as { avatarUrl?: string; error?: string } | null;

      if (!response.ok || !data?.avatarUrl) {
        throw new Error(data?.error ?? "Nao foi possivel trocar a foto.");
      }

      setAvatarUrl(data.avatarUrl);
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "Erro ao trocar foto.");
    } finally {
      setAvatarUploading(false);
    }
  }

  const shellTheme = panelTheme;
  const accountDropdownStyle = {
    ...shellTheme,
    background: "linear-gradient(180deg, rgba(255,255,255,0.99) 0%, rgba(250,250,250,0.98) 100%)",
    border: "1px solid var(--ch-border-strong)",
    boxShadow: "0 28px 90px rgba(15,23,42,0.16)",
    color: "var(--ch-text)",
    maxWidth: "340px",
    minWidth: "280px",
    width: "calc(100vw - 40px)",
  } as CSSProperties;

  return (
    <ConnectyShellNotificationsContext.Provider value={shellNotificationContext}>
      {mode === "client" && !isPlatformAdmin && accountCompletion?.isComplete && accountCompletion.signupCompletedAt && <GoogleSignupMeasurement key={accountCompletion.signupCompletedAt} completedAt={accountCompletion.signupCompletedAt} />}
      <div
        onClickCapture={(event) => {
          if (mode !== "client" || !restricted || !billingAccess) return;
          const link = (event.target as HTMLElement).closest('a');
          const href = link?.getAttribute('href') ?? '';
          if (publishingService && /^\/dashboard\/redes-sociais(?:\/(?:publicacoes|calendario|biblioteca|contas))?$/.test(href.split('?')[0])) return;
          if (href.startsWith('/dashboard') && !isClientBillingRecoveryPage(href.split('?')[0])) {
            event.preventDefault(); event.stopPropagation(); setServiceUpgrade(true);
          }
        }}
        className="connecty-shell flex min-h-svh"
        data-connecty-accent={activeTone}
        data-connecty-mode={mode}
        data-attendance-page={isAttendancePage || undefined}
        data-connecty-shell-root="true"
        style={shellTheme}
      >
      {/* ── Sidebar ── */}
      <aside
        className="sticky top-0 hidden h-svh w-[248px] shrink-0 flex-col lg:flex"
        data-connecty-shell-sidebar="true"
        style={{ background: "var(--ch-sidebar-bg, var(--ch-surface))", borderRight: "1px solid var(--ch-sidebar-border, var(--ch-border))" }}
      >
        {/* Brand: symbol plus the name set in the interface typeface. */}
        <div className="flex h-14 shrink-0 items-center px-4">
          <Link href={mode === "admin" ? "/admin" : "/dashboard"} className="ch-brand" aria-label="ConnectyHub, início">
            <span className="ch-brand-mark" aria-hidden="true">
              <ConnectyLogo className="ch-brand-mark-light h-[22px] w-[22px]" imageClassName="connecty-shell-logo-image" tone="blue" type="mark" alt="" />
              <ConnectyLogo className="ch-brand-mark-dark h-[22px] w-[22px]" tone="white" type="mark" alt="" />
            </span>
            <span className="ch-brand-name">ConnectyHub</span>
            {mode === "admin" ? <span className="ch-brand-tag">Admin</span> : null}
          </Link>
        </div>

        {/* Empresa em que o painel trabalha: vem antes de tudo, porque tudo aponta para ela. */}
        {isPlatformAdmin && !restricted ? <div className="shrink-0 px-3 pb-2"><CompanySwitcher operation fallbackName={workspaceName} /></div>
          : mode === "client" && !workspaceRequired && !restricted ? <div className="shrink-0 px-3 pb-2"><CompanySwitcher fallbackName={workspaceName} /></div> : null}

        <nav aria-label="Navegação principal" className="ch-sidebar-nav flex-1 overflow-y-auto px-3 pb-4 pt-1">
          {sidebarSections.map((section) => (
            <div key={section.label} className="ch-sidebar-section">
              {section.label === "Administração da plataforma" ? <p className="ch-sidebar-heading mt-4 border-t border-current/20 pt-4 font-semibold">{section.label}</p> : section.label !== "Início" ? <p className="ch-sidebar-heading">{section.label}</p> : mode === "admin" ? <p className="ch-sidebar-heading font-semibold">Nossa operação</p> : null}
              <div className="grid gap-px">
                {section.items.map((item) => (
                  <SidebarLink
                    key={item.href}
                    item={item}
                    isActive={item.href === sidebarActive?.href}
                    onComingSoonClick={handleComingSoonClick}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Identity */}
        <div className="p-3" style={{ borderTop: "1px solid var(--ch-sidebar-border, var(--ch-border))" }}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="ch-sidebar-identity flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition outline-none">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-[11px] font-bold"
                  style={{ background: `rgba(var(--ch-accent-rgb),0.15)`, color: "var(--ch-accent)" }}
                >
                  <AccountAvatar avatarUrl={avatarUrl} logoTone={logoTone} mode={mode} name={name} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="ch-sidebar-identity-name truncate">{name}</div>
                  <div className="ch-sidebar-identity-role truncate">{role}</div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={14}
              className="z-[9999] rounded-2xl p-2 shadow-2xl"
              style={accountDropdownStyle}
            >
              <DropdownMenuLabel
                className="rounded-xl px-3 py-3 text-xs"
                style={{ background: "rgba(var(--ch-accent-rgb),0.08)", color: "var(--ch-text)" }}
              >
                Conta
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="my-2" style={{ background: "var(--ch-border)" }} />
              {(
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 text-[13px]">
                  <Link
                    href={mode === "admin" ? "/admin/operacao/minha-conta" : "/dashboard/minha-conta"}
                    className="mb-1 flex h-11 w-full items-center rounded-xl px-3 font-semibold"
                    style={{ background: "rgba(255,255,255,0.72)", color: "var(--ch-text)", border: "1px solid var(--ch-border)" }}
                  >
                    <CreditCard className="mr-2 h-3.5 w-3.5" />
                    Minha conta
                  </Link>
                </DropdownMenuItem>
              )}
              {mode === "client" && (
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 text-[13px]">
                  <label
                    className="flex h-11 w-full items-center rounded-xl px-3 font-semibold"
                    style={{ background: "rgba(255,255,255,0.72)", color: "var(--ch-text)", border: "1px solid var(--ch-border)" }}
                  >
                    {avatarUploading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-2 h-3.5 w-3.5" />}
                    Trocar foto
                    <input accept="image/jpeg,image/png,image/webp" className="hidden" type="file" onChange={handleAvatarUpload} />
                  </label>
                </DropdownMenuItem>
              )}
              {avatarError ? (
                <DropdownMenuLabel className="text-[11px] font-normal leading-4 text-rose-300">{avatarError}</DropdownMenuLabel>
              ) : null}
              {canSwitch && (
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 text-[13px]">
                  <Link
                    href={switchTo}
                    className="flex h-11 w-full items-center rounded-xl px-3 font-semibold"
                    style={{ background: "rgba(255,255,255,0.72)", color: "var(--ch-text)", border: "1px solid var(--ch-border)" }}
                  >
                    {switchLbl}
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                asChild
                variant="destructive"
                className="cursor-pointer rounded-xl p-0 text-[13px] font-bold"
              >
                <a
                  href="/auth/signout"
                  className="flex h-11 w-full items-center rounded-xl px-3"
                  style={{ background: "rgba(244,63,94,0.10)", border: "1px solid rgba(244,63,94,0.24)", color: "#be123c" }}
                >
                  <LogOut className="mr-2 h-3.5 w-3.5" /> Sair
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex min-w-0 flex-1 flex-col" data-connecty-shell-main="true">
        {/* Topbar */}
        <header
          className="sticky top-0 z-40 flex h-14 items-center gap-2 px-2 sm:px-4 lg:gap-3 lg:px-6"
          data-connecty-shell-topbar="true"
          style={{ background: "var(--ch-surface)", borderBottom: "1px solid var(--ch-border)" }}
        >
          {/* Mobile: compact title */}
          <Link href={mode === "admin" ? "/admin" : "/dashboard"} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center lg:hidden" aria-label="ConnectyHub, início">
            <ConnectyLogo className="h-6 w-6" imageClassName="connecty-shell-logo-image" tone={logoTone} type="mark" />
          </Link>
          <div className="min-w-0 flex-1 lg:hidden">
            <div className="truncate text-[16px] font-semibold leading-5" style={{ color: "var(--ch-text)" }}>{pageLabel}</div>
          </div>

          {/* Desktop: search and command palette */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className={cn("ch-search-trigger hidden", showAttendanceBillingHeader ? "2xl:flex" : "lg:flex")}
            aria-label="Buscar ou ir para uma área (Ctrl+K)"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 truncate text-left">Buscar ou ir para…</span>
            <kbd>Ctrl K</kbd>
          </button>

          {showAttendanceBillingHeader ? (
            <BillingHeaderSummary status={billingAccess} />
          ) : null}

          <div className={cn("flex items-center gap-1.5 sm:gap-2", showAttendanceBillingHeader ? "ml-0" : "ml-auto")}>
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={notificationsOpen}
                aria-haspopup="dialog"
                aria-label={notificationCount > 0 ? `${notificationCount} notificações` : "Notificações"}
                className="ch-icon-button relative"
                data-active={notificationsOpen || undefined}
                onClick={() => setNotificationsOpen((current) => !current)}
              >
                <Bell className="h-[18px] w-[18px]" />
                {notificationCount > 0 ? (
                  <span className="ch-count-dot">
                    {notificationCount > 9 ? "9+" : notificationCount}
                  </span>
                ) : null}
              </button>

              {notificationsOpen ? (
                <div
                  className="absolute right-0 top-10 z-[9999] w-[min(360px,calc(100vw-24px))] rounded-2xl p-3 shadow-2xl"
                  role="dialog"
                  aria-label="Notificacoes"
                  style={{
                    background: "linear-gradient(180deg, rgba(255,255,255,0.99) 0%, rgba(250,250,250,0.98) 100%)",
                    border: "1px solid var(--ch-border-strong)",
                    boxShadow: "0 28px 90px rgba(15,23,42,0.16)",
                    color: "var(--ch-text)",
                  }}
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold" style={{ color: "var(--ch-text)" }}>
                        Notificações
                      </p>
                      <p className="ch-meta">
                        {notificationCount > 0 ? `${notificationCount} alerta${notificationCount === 1 ? "" : "s"}` : "Nenhum alerta"}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Fechar notificações"
                      className="grid h-7 w-7 place-items-center rounded-lg transition"
                      onClick={() => setNotificationsOpen(false)}
                      style={{ background: "rgba(var(--ch-accent-rgb),0.08)", border: "1px solid var(--ch-border)" }}
                    >
                      <X className="h-3.5 w-3.5" style={{ color: "var(--ch-muted)" }} />
                    </button>
                  </div>

                  {notificationCount > 0 ? (
                    <div className="grid max-h-[360px] gap-2 overflow-y-auto pr-1">
                      {notifications.slice(0, 12).map((notification) => (
                        <div
                          key={notification.id}
                          className="rounded-xl p-3"
                          style={{
                            background: "rgba(255,255,255,0.72)",
                            border: `1px solid ${notificationToneBorder(notification.tone)}`,
                          }}
                        >
                          <div className="flex gap-2.5">
                            <span
                              className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                              style={{
                                background: notificationToneBackground(notification.tone),
                                color: notificationToneColor(notification.tone),
                              }}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-semibold" style={{ color: "var(--ch-text)" }}>
                                {notification.title}
                              </p>
                              <p className="mt-1 text-[11px] leading-5 text-slate-400">
                                {notification.description}
                              </p>
                              {notification.meta ? (
                                <p className="mt-2 truncate font-mono text-[11px] uppercase tracking-wider text-slate-500">
                                  {notification.meta}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl px-3 py-4 text-[12px] leading-5 text-slate-500" style={{ background: "rgba(var(--ch-accent-rgb),0.06)" }}>
                      Nenhuma notificação ativa.
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {mode === "client" ? (
              accountCompletionPending
                ? <AccountCompletionPill />
                : <div className="flex shrink-0 items-center gap-1 sm:gap-2"><CreditBalancePill status={billingAccess} /><Link href="/dashboard/consultas?tab=creditos" className="ch-credit-chip !h-auto !flex-col !gap-0 !px-2 !py-1 !text-[10px] sm:!h-9 sm:!flex-row sm:!gap-1 sm:!px-3 sm:!py-0 sm:!text-[13px]" aria-label={`Saldo de consultas: ${consultationCredits === null ? 'saldo indisponível' : consultationMoney(consultationCredits)}. Adicionar saldo de consultas`} title="Saldo de consultas, separado de IA. Clique para adicionar saldo."><Search className="hidden h-4 w-4 text-blue-600 sm:block" aria-hidden="true"/><span className="max-w-16 truncate font-semibold tabular-nums sm:max-w-none">{consultationCredits === null ? '—' : consultationMoney(consultationCredits)}</span><span className="hidden sm:inline">em consultas</span><span className="sm:hidden">Consultas</span></Link></div>
            ) : null}

            {/* Mode switch */}
            {canSwitch && (
              <Link href={switchTo} className="ch-btn ch-btn-secondary hidden !min-h-9 !px-3 !text-[13px] md:inline-flex">
                Administração
              </Link>
            )}

            {/* Avatar */}
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Abrir menu da conta"
                className="ml-1 flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-[13px] font-semibold outline-none"
                style={{
                  background: `rgba(var(--ch-accent-rgb),0.15)`,
                  color:      "var(--ch-accent)",
                }}
              >
                <AccountAvatar avatarUrl={avatarUrl} logoTone={logoTone} mode={mode} name={name} />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={14}
                className="z-[9999] rounded-2xl p-2 shadow-2xl"
                style={accountDropdownStyle}
              >
                <DropdownMenuLabel
                  className="rounded-xl px-3 py-3 text-xs"
                  style={{ background: "rgba(var(--ch-accent-rgb),0.08)" }}
                >
                  <div className="truncate text-[14px] font-bold leading-5" style={{ color: "var(--ch-text)" }}>{name}</div>
                  <div className="ch-meta truncate font-normal">{role}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-2" style={{ background: "var(--ch-border)" }} />
                {(
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 text-[13px]">
                    <Link
                      href={mode === "admin" ? "/admin/operacao/minha-conta" : "/dashboard/minha-conta"}
                      className="mb-1 flex h-11 w-full items-center rounded-xl px-3 font-semibold"
                      style={{ background: "rgba(255,255,255,0.72)", color: "var(--ch-text)", border: "1px solid var(--ch-border)" }}
                    >
                      <CreditCard className="mr-2 h-3.5 w-3.5" />
                      Minha conta
                    </Link>
                  </DropdownMenuItem>
                )}
                {mode === "client" && (
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 text-[13px]">
                    <label
                      className="flex h-11 w-full items-center rounded-xl px-3 font-semibold"
                      style={{ background: "rgba(255,255,255,0.72)", color: "var(--ch-text)", border: "1px solid var(--ch-border)" }}
                    >
                      {avatarUploading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-2 h-3.5 w-3.5" />}
                      Trocar foto
                      <input accept="image/jpeg,image/png,image/webp" className="hidden" type="file" onChange={handleAvatarUpload} />
                    </label>
                  </DropdownMenuItem>
                )}
                {avatarError ? (
                  <DropdownMenuLabel className="text-[11px] font-normal leading-4 text-rose-300">{avatarError}</DropdownMenuLabel>
                ) : null}
                {canSwitch && (
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl p-0 text-[13px]">
                    <Link
                      href={switchTo}
                      className="flex h-11 w-full items-center rounded-xl px-3 font-semibold"
                      style={{ background: "rgba(255,255,255,0.72)", color: "var(--ch-text)", border: "1px solid var(--ch-border)" }}
                    >
                      {switchLbl}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  asChild
                  variant="destructive"
                  className="cursor-pointer rounded-xl p-0 text-[13px] font-bold"
                >
                  <a
                    href="/auth/signout"
                    className="flex h-11 w-full items-center rounded-xl px-3"
                    style={{ background: "rgba(244,63,94,0.10)", border: "1px solid rgba(244,63,94,0.24)", color: "#be123c" }}
                  >
                    <LogOut className="mr-2 h-3.5 w-3.5" />Sair
                  </a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {paletteOpen ? (
          <CommandPalette
            active={active}
            sections={sections}
            onClose={() => setPaletteOpen(false)}
            onComingSoonClick={(item) => { setPaletteOpen(false); handleComingSoonClick(item); }}
          />
        ) : null}

        {mobileMenuOpen ? (
          <MobileAppMenu
            restricted={Boolean(restricted)}
            storageKey={`connectyhub.navigation.v1:${mode}:${userLabel ?? workspaceName ?? "local"}`}
            active={active}
            activeItem={activeItem}
            logoTone={logoTone}
            mode={mode}
            name={name}
            pageLabel={pageLabel}
            role={role}
            sections={sections}
            onComingSoonClick={handleComingSoonClick}
            onClose={() => setMobileMenuOpen(false)}
          />
        ) : null}

        {!mobileMenuOpen ? (
          <MobileDock
            active={active}
            items={mobileDockItems}
            mode={mode}
            onComingSoonClick={handleComingSoonClick}
            onMenuClick={() => setMobileMenuOpen(true)}
          />
        ) : null}

        {/* Content */}
        <main className={cn("flex-1", active === "/dashboard/chat-meta" || active === "/admin/meta" ? "overflow-visible" : "overflow-auto")} data-connecty-shell-scroll="true">
          {mode === "client" ? <AdminImpersonationBanner /> : null}
          {mode === "client" && !accountCompletionGateActive && !isAccountPage && !isAttendancePage && !isBillingRecoveryPage ? <BillingStatusBanner status={billingAccess} /> : null}
          <div
            className={cn(
              "connecty-shell-content mx-auto w-full px-4 lg:px-8",
              (isAttendancePage || active === "/dashboard/chat-meta" || active === "/admin/meta") ? "max-w-none lg:px-4 xl:px-5" : active === "/dashboard/voz" || active === "/admin/operacao/voz" ? "max-w-none" : "max-w-[1480px]",
              isAccountPage
                ? "connecty-shell-content--compact pt-3 sm:pt-3 lg:py-3"
                : "pt-5 lg:py-8",
            )}
          >
            {contextLinks.length > 1 && <nav aria-label={contextNavigation?.label} data-panel-context-nav className="ch-context-tabs">
              {showContacts && isAllowedHref(active) && <Link href={googlePath("contacts",mode==="admin")} className="ch-context-tab"><GoogleContactsIcon size={17}/>Google Contatos</Link>}
              {contextLinks.map(item => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className="ch-context-tab"><AttendanceChannelIconMark icon={item.icon} />{item.label}</Link>)}
            </nav>}
            {mode === "client" && !isPlatformAdmin && !restricted ? <CompanyScopeBar pathname={pathname} /> : null}
            {showContacts && contextLinks.length<=1 && isAllowedHref(active) && <Link href={googlePath("contacts",mode==="admin")} className="mb-2 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50"><GoogleContactsIcon size={18}/>{googleTools.contacts.title}</Link>}
            {children}
            {mode === "client" && <PlanLimitDialog />}
            {mode === "client" && !isPlatformAdmin && !restricted ? <CompanySetupPrompt /> : null}
          </div>
        </main>
      </div>
      {serviceUpgrade && <DialogFrame onClose={()=>setServiceUpgrade(false)} role="dialog" aria-modal="true" aria-label="Conhecer recursos ConnectyHub" className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/40 p-4"><div className="max-w-md space-y-4 rounded-2xl bg-white p-6 text-slate-900"><h2 className="text-xl font-semibold">Adicione mais recursos à sua conta</h2><p>Seus vídeos contratados continuam disponíveis. Conheça os planos para usar agentes, publicação nas redes e outras ferramentas.</p><Link href="/dashboard/conhecer" onClick={()=>setServiceUpgrade(false)} className="inline-block rounded-lg bg-blue-700 px-4 py-3 text-white">Conhecer os recursos</Link><button onClick={()=>setServiceUpgrade(false)} className="ml-3 p-3">Agora não</button></div></DialogFrame>}
      {mode === "client" && !accountCompletionGateActive && !isBillingRecoveryPage ? (
        <BillingAccessLockOverlay status={billingAccess} />
      ) : null}
      {mode === "client" ? (
        <AccountCompletionModal
          key={accountCompletion
            ? [
                accountCompletion.email,
                accountCompletion.phone,
                accountCompletion.cpfPreview,
                accountCompletion.accountType,
                accountCompletion.companyName,
                accountCompletion.missingFields.join("|"),
              ].join(":")
            : "account-completion-empty"}
          status={accountCompletion}
          onAvatarSynced={setAvatarUrl}
          onCompleted={(nextStatus) => {
            setAccountCompletion(nextStatus);
            setAccountCompletionChecked(true);
            setAccountCompletionDismissed(nextStatus.isComplete);
          }}
        />
      ) : null}
      {showTrialReminder && trialReminderStatus ? (
        <TrialWelcomeModal
          status={trialReminderStatus}
          milestoneCredits={trialReminderMilestone}
          onClose={handleTrialReminderClose}
        />
      ) : null}
      {comingSoonItem ? (
        <ShellComingSoonModal
          item={comingSoonItem}
          onClose={() => setComingSoonItem(null)}
        />
      ) : null}
      </div>
    </ConnectyShellNotificationsContext.Provider>
  );
}

function ShellComingSoonModal({
  item,
  onClose,
}: {
  item: NavItem;
  onClose: () => void;
}) {
  const Icon = item.href.endsWith("/api-oficial") ? MetaLogo : item.icon;

  return (
    <DialogFrame onClose={onClose}
      aria-labelledby="shell-coming-soon-title"
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex items-center justify-center px-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      role="dialog"
      tabIndex={0}
      style={{ background: "rgba(15,23,42,0.30)" }}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-cyan-300/25 p-5 text-left shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        style={{
          background: "linear-gradient(180deg, rgba(255,255,255,0.98), rgba(250,250,250,0.96))",
          color: "var(--ch-text)",
          boxShadow: "0 28px 90px rgba(15,23,42,0.16)",
        }}
      >
        <button
          aria-label="Fechar aviso"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:text-cyan-700"
          onClick={onClose}
          type="button"
          style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-700">
          <Icon className="h-6 w-6" />
        </div>

        <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-700">
          Em breve
        </p>
        <h3 id="shell-coming-soon-title" className="mt-2 pr-8 text-lg font-semibold" style={{ color: "var(--ch-text)" }}>
          {metaFeatureComingSoonTitle}
        </h3>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {metaFeatureComingSoonMessage}
        </p>
        <p className="mt-3 rounded-lg border px-3 py-2 text-xs leading-5 text-slate-500" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
          Area selecionada: {item.label}. O atendimento principal continua liberado pelo WhatsApp.
        </p>

        <button
          className="mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-white px-4 font-mono text-[11px] font-semibold uppercase text-slate-950 transition hover:bg-slate-100"
          onClick={onClose}
          type="button"
        >
          Entendi
        </button>
      </div>
    </DialogFrame>
  );
}

function CreditBalancePill({ status }: { status: BillingAccessClientStatus | null }) {
  const tone = status ? billingBannerTone(status.bannerTone) : billingBannerTone("cyan");
  const available = status ? Math.max(0, status.availableCredits ?? status.balanceCredits - (status.reservedCredits ?? 0)) : null;
  const creditLabel = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const label = available === null ? "--" : creditLabel(available);
  const explanation = status ? `Créditos de IA disponíveis: ${label}. Saldo total: ${creditLabel(status.balanceCredits)}. Reservados em chamadas: ${creditLabel(status.reservedCredits ?? 0)}.` : "Carregando saldo disponível";
  const replies = typeof status?.estimatedReplies === "number" ? status.estimatedReplies : null;
  const repliesLabel = replies === null ? null : `≈ ${replies.toLocaleString("pt-BR")} ${replies === 1 ? "resposta" : "respostas"}`;

  return (
    <Link href="/dashboard/creditos" aria-label={`${explanation} Abrir créditos e recargas`}
      className="ch-credit-chip !h-auto !flex-col !gap-0 !px-2 !py-1 !text-[10px] sm:!h-9 sm:!flex-row sm:!gap-1 sm:!px-3 sm:!py-0 sm:!text-[13px]"
      data-state={status?.canUseBillableFeatures === false ? "blocked" : undefined}
      title={`${explanation}${repliesLabel ? ` ${repliesLabel}.` : ""}`}
      style={{ color: status?.canUseBillableFeatures === false ? "var(--ch-danger)" : tone.color === "var(--ch-brand-primary)" ? "var(--ch-text)" : tone.color }}
    >
      <Coins className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" style={{ color: "var(--ch-warning)" }} />
      {status ? <span className="max-w-16 truncate font-semibold tabular-nums sm:max-w-none">{label}</span> : <span className="ch-skeleton" aria-hidden="true" />}
      <span className="hidden sm:inline" style={{ color: "var(--ch-muted)" }}>créditos de IA</span><span className="sm:hidden">IA</span>
    </Link>
  );
}

function BillingHeaderSummary({ status }: { status: BillingAccessClientStatus | null }) {
  if (!status || status.state === "paid_active") {
    return null;
  }

  const tone = billingBannerTone(status.bannerTone);
  const progressLabel = billingProgressLabel(status);
  const progress = status.includedCredits > 0
    ? Math.max(0, Math.min(100, ((status.includedCredits - status.usedCredits) / status.includedCredits) * 100))
    : 0;

  return (
    <div className="hidden min-w-0 flex-1 justify-center px-2 lg:flex">
      <div
        className="flex h-10 min-w-0 max-w-[720px] flex-1 items-center gap-2.5 rounded-xl border px-3"
        style={{
          background: `linear-gradient(135deg, ${tone.background}, rgba(var(--ch-accent-2-rgb),0.06)), rgba(255,255,255,0.82)`,
          borderColor: tone.border,
          boxShadow: "0 10px 24px rgba(15,23,42,0.05)",
        }}
      >
        <span
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
          style={{ background: tone.iconBackground, color: tone.color }}
        >
          <Coins className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-[12px] font-bold" style={{ color: "var(--ch-text)" }} title={status.bannerTitle}>
              {status.bannerTitle}
            </p>
            <span className="ch-meta hidden shrink-0 xl:inline">
              {progressLabel}
            </span>
          </div>
          {status.includedCredits > 0 ? (
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-900/10">
              <div className="h-full rounded-full" style={{ width: `${progress}%`, background: tone.color }} />
            </div>
          ) : null}
        </div>
        <Link
          href={status.ctaHref}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg px-3 text-[13px] font-semibold text-white transition hover:opacity-90"
          style={{ background: tone.color }}
        >
          {status.ctaLabel}
        </Link>
      </div>
    </div>
  );
}

function AccountCompletionPill() {
  return (
    <div
      className="ch-credit-chip !h-auto !flex-col !gap-0 !px-2 !py-1 !text-[10px] sm:!h-9 sm:!flex-row sm:!gap-1 sm:!px-3 sm:!py-0 sm:!text-[13px]"
      title="Cadastro pendente"
      style={{ color: "var(--ch-danger)", borderColor: "rgba(var(--ch-danger-rgb),0.35)", background: "var(--ch-danger-soft)" }}
    >
      <UserCheck className="h-4 w-4" />
      <span className="font-semibold">Cadastro pendente</span>
    </div>
  );
}

function AccountCompletionModal({
  status,
  onAvatarSynced,
  onCompleted,
}: {
  status: AccountCompletionClientStatus | null;
  onAvatarSynced: (avatarUrl: string) => void;
  onCompleted: (status: AccountCompletionClientStatus) => void;
}) {
  const [fullName, setFullName] = useState(status?.fullName ?? "");
  const [accountType, setAccountType] = useState<AccountCompletionAccountType>(status?.accountType === "company" ? "company" : "person");
  const [companyName, setCompanyName] = useState(status?.companyName ?? "");
  const [businessActivity, setBusinessActivity] = useState<AgentPromptTemplateId | "">("");
  const [phone, setPhone] = useState(formatBrazilPhoneInput(status?.phone ?? ""));
  const [documentValue, setDocumentValue] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"profile" | "code">("profile");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remoteWhatsappCheck, setRemoteWhatsappCheck] = useState<WhatsappCheckState | null>(null);

  const currentPhoneForVerification = normalizeBrazilPhoneForApi(phone);
  const documentType = accountType === "company" ? "cnpj" : "cpf";
  const documentLabel = accountType === "company" ? "CNPJ" : "CPF";
  const whatsappCheck = useMemo<WhatsappCheckState>(() => {
    if (!phone.trim()) {
      return {
        state: "idle",
        phoneNormalized: null,
        message: "Digite DDD + numero para validar o WhatsApp.",
      };
    }

    if (!currentPhoneForVerification) {
      const localLength = getBrazilPhoneLocalDigitCount(phone);

      return {
        state: "incomplete",
        phoneNormalized: null,
        message: localLength >= 10
          ? "Use um WhatsApp valido com DDD. Ex.: (47) 99999-9999."
          : "Complete o WhatsApp com DDD para validar.",
      };
    }

    if (status?.phoneVerified && status.phoneWhatsappExists && status.phoneNormalized === currentPhoneForVerification) {
      return {
        state: "valid",
        phoneNormalized: currentPhoneForVerification,
        message: "WhatsApp ja confirmado neste cadastro.",
      };
    }

    if (remoteWhatsappCheck?.phoneNormalized === currentPhoneForVerification) {
      return remoteWhatsappCheck;
    }

    return {
      state: "idle",
      phoneNormalized: currentPhoneForVerification,
      message: "Aguardando validacao do WhatsApp.",
    };
  }, [
    currentPhoneForVerification,
    phone,
    remoteWhatsappCheck,
    status?.phoneNormalized,
    status?.phoneVerified,
    status?.phoneWhatsappExists,
  ]);
  const whatsappValidated = whatsappCheck.state === "valid" && whatsappCheck.phoneNormalized === currentPhoneForVerification;

  useEffect(() => {
    if (!status || status.isComplete || step !== "profile" || !currentPhoneForVerification) {
      return;
    }

    if (status.phoneVerified && status.phoneWhatsappExists && status.phoneNormalized === currentPhoneForVerification) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRemoteWhatsappCheck({
        state: "checking",
        phoneNormalized: currentPhoneForVerification,
        message: "Verificando se este numero possui WhatsApp...",
      });

      try {
        const response = await fetch("/api/account/phone-verification/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: currentPhoneForVerification }),
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => null)) as {
          exists?: boolean;
          error?: string;
          phoneNormalized?: string;
        } | null;

        if (!response.ok) {
          throw new Error(data?.error ?? "Nao foi possivel validar o WhatsApp.");
        }

        if (data?.exists) {
          setRemoteWhatsappCheck({
            state: "valid",
            phoneNormalized: data.phoneNormalized ?? currentPhoneForVerification,
            message: "WhatsApp encontrado. Agora você pode enviar o código.",
          });
          return;
        }

        setRemoteWhatsappCheck({
          state: "not_found",
          phoneNormalized: currentPhoneForVerification,
          message: "Nao encontramos WhatsApp ativo neste numero.",
        });
      } catch (checkError) {
        if (checkError instanceof Error && checkError.name === "AbortError") {
          return;
        }

        setRemoteWhatsappCheck({
          state: "error",
          phoneNormalized: currentPhoneForVerification,
          message: checkError instanceof Error ? checkError.message : "Nao foi possivel validar o WhatsApp.",
        });
      }
    }, 650);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [
    currentPhoneForVerification,
    status,
    status?.isComplete,
    status?.phoneNormalized,
    status?.phoneVerified,
    status?.phoneWhatsappExists,
    step,
  ]);

  if (!status || status.isComplete) {
    return null;
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setError(null);
    setMessage(null);

    try {
      const phoneForVerification = normalizeBrazilPhoneForApi(phone);

      if (!phoneForVerification) {
        throw new Error("Informe um WhatsApp valido com DDD. Ex.: (47) 99999-9999.");
      }

      if (accountType === "company" && companyName.trim().length < 2) {
        throw new Error("Informe o nome da empresa.");
      }

      if (!businessActivity) {
        throw new Error("Escolha o ramo de atuação. A equipe de agentes é formada para ele.");
      }

      if (whatsappCheck.state !== "valid" || whatsappCheck.phoneNormalized !== phoneForVerification) {
        throw new Error("Valide um WhatsApp ativo antes de enviar o codigo.");
      }

      // This user is already authenticated. Completing a profile must not change login credentials.
      const profileResponse = await fetch("/api/account/completion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          companyName: accountType === "company" ? companyName : null,
          businessActivity,
          accountType,
          document: documentValue,
          documentType,
        }),
      });
      const profileData = (await profileResponse.json().catch(() => null)) as {
        accountCompletion?: AccountCompletionClientStatus;
        error?: string;
      } | null;

      if (!profileResponse.ok || !profileData?.accountCompletion) {
        throw new Error(profileData?.error ?? "Nao foi possivel salvar o cadastro.");
      }

      const currentPhoneNormalized = status?.phoneNormalized ?? normalizeBrazilPhoneForApi(status?.phone);

      if (profileData.accountCompletion.isComplete && currentPhoneNormalized === phoneForVerification) {
        onCompleted(profileData.accountCompletion);
        return;
      }

      const phoneResponse = await fetch("/api/account/phone-verification/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneForVerification }),
      });
      const phoneData = (await phoneResponse.json().catch(() => null)) as { error?: string } | null;

      if (!phoneResponse.ok) {
        throw new Error(phoneData?.error ?? "Nao foi possivel enviar o codigo no WhatsApp.");
      }

      setStep("code");
      setMessage("Codigo enviado no WhatsApp. Confira a conversa do numero informado.");
    } catch (profileError) {
      setError(profileError instanceof Error ? profileError.message : "Nao foi possivel completar o cadastro.");
    } finally {
      setWorking(false);
    }
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setError(null);

    try {
      const response = await fetch("/api/account/phone-verification/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => null)) as {
        accountCompletion?: AccountCompletionClientStatus;
        avatarUrl?: string | null;
        error?: string;
      } | null;

      if (!response.ok || !data?.accountCompletion) {
        throw new Error(data?.error ?? "Nao foi possivel validar o codigo.");
      }

      if (data.avatarUrl) {
        onAvatarSynced(data.avatarUrl);
      }

      onCompleted(data.accountCompletion);
      window.location.reload();
    } catch (codeError) {
      setError(codeError instanceof Error ? codeError.message : "Codigo invalido.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="ch-dialog-frame fixed inset-0 z-[10000] grid place-items-center px-3 sm:px-4">
      <div
        className="w-full max-w-[560px] rounded-2xl p-4 shadow-2xl sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-label="Complete seu cadastro"
        style={{
          background: "linear-gradient(180deg, rgba(255,255,255,0.99) 0%, rgba(250,250,250,0.98) 100%)",
          border: "1px solid rgba(244,63,94,0.26)",
          color: "var(--ch-text)",
          boxShadow: "0 34px 110px rgba(15,23,42,0.18)",
        }}
      >
        <div className="flex items-start gap-4">
          <div className="flex min-w-0 gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-400/16 text-rose-300">
              <UserCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-rose-300">
                Cadastro obrigatorio
              </p>
              <h2 className="mt-1 text-2xl font-bold leading-7" style={{ color: "var(--ch-text)" }}>Complete seu cadastro</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Confirme CPF/CNPJ e WhatsApp para liberar agentes, WhatsApp, creditos, checkout e recursos de atendimento.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <AccountCompletionBadge label="Nome" ok={!status.missingFields.includes("full_name")} />
          <AccountCompletionBadge label="Documento" ok={!status.missingFields.includes("cpf")} />
          <AccountCompletionBadge label={accountType === "company" ? "Empresa" : "Tipo"} ok={accountType !== "company" || !status.missingFields.includes("company_name")} />
          <AccountCompletionBadge label="WhatsApp" ok={!status.missingFields.includes("phone_verification")} />
        </div>

        {step === "profile" ? (
          <form className="mt-4 grid gap-3" onSubmit={handleProfileSubmit}>
            <AccountCompletionTypeControl
              value={accountType}
              onChange={(nextType) => {
                setAccountType(nextType);
                setDocumentValue("");
                setError(null);
                setMessage(null);
              }}
            />
            <AccountCompletionInput
              label={accountType === "company" ? "Nome do responsavel" : "Nome completo"}
              onChange={setFullName}
              placeholder="Seu nome completo"
              value={fullName}
            />
            {accountType === "company" ? (
              <AccountCompletionInput
                label="Nome da empresa"
                onChange={setCompanyName}
                placeholder="Razao social ou nome fantasia"
                required
                value={companyName}
              />
            ) : null}
            <div className="block">
              <span className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Ramo de atuação</span>
              <ActivitySelect value={businessActivity} onChange={setBusinessActivity} placeholder="Escolha o ramo do seu negócio" label="Ramo de atuação" />
              <span className="mt-1 block text-xs text-slate-500">Sua equipe de agentes vem formada para esse ramo.</span>
            </div>
            <AccountCompletionInput
              inputMode="tel"
              label="WhatsApp"
              maxLength={19}
              onChange={(value) => {
                setPhone(formatBrazilPhoneInput(value));
                setMessage(null);
              }}
              placeholder="(47) 99999-9999"
              type="tel"
              value={phone}
            />
            <AccountCompletionWhatsappCheck check={whatsappCheck} />
            <AccountCompletionInput
              inputMode="numeric"
              label={documentLabel}
              maxLength={accountType === "company" ? 18 : 14}
              onChange={(value) => setDocumentValue(accountType === "company" ? formatCnpjInput(value) : formatCpfInput(value))}
              placeholder={status.cpfPreview ?? (accountType === "company" ? "00.000.000/0000-00" : "000.000.000-00")}
              required={status.missingFields.includes("cpf")}
              value={documentValue}
            />
            <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 grid gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:-bottom-5 sm:-mx-5 sm:-mb-5 sm:px-5">
              <AccountCompletionFeedback error={error} message={message} />
              <button
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-400 px-4 font-mono text-[11px] font-black uppercase tracking-wide text-slate-950 transition hover:bg-rose-300 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={working || !whatsappValidated}
                type="submit"
              >
                {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {whatsappCheck.state === "checking" ? "Verificando WhatsApp" : whatsappValidated ? "Salvar e enviar codigo" : "Aguardando WhatsApp valido"}
              </button>
            </div>
          </form>
        ) : (
          <form className="mt-5 grid gap-3" onSubmit={handleCodeSubmit}>
            <AccountCompletionInput
              inputMode="numeric"
              label="Codigo recebido no WhatsApp"
              maxLength={6}
              onChange={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              value={code}
            />
            <AccountCompletionFeedback error={error} message={message} />
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <button
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-400 px-4 font-mono text-[11px] font-black uppercase tracking-wide text-slate-950 transition hover:bg-rose-300 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={working}
                type="submit"
              >
                {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                Validar WhatsApp
              </button>
              <button
                className="h-12 rounded-xl border border-cyan-300/30 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-cyan-700 transition hover:bg-cyan-300/10"
                onClick={() => setStep("profile")}
                type="button"
              >
                Editar numero
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function TrialWelcomeModal({
  status,
  milestoneCredits,
  onClose,
}: {
  status: BillingAccessClientStatus;
  milestoneCredits: number;
  onClose: () => void;
}) {
  const bonusCredits = Math.max(status.includedCredits, status.balanceCredits + status.usedCredits);
  const daysRemaining = status.trialDaysRemaining ?? 7;
  const tone = billingBannerTone("green");
  const isUsageReminder = milestoneCredits >= 100;
  const usedCredits = Math.max(status.usedCredits, milestoneCredits);
  const usagePercent = status.includedCredits > 0
    ? Math.round(Math.min(100, Math.max(0, (usedCredits / status.includedCredits) * 100)))
    : 0;
  const title = isUsageReminder
    ? `Você já usou ${formatShellCredits(usedCredits)} créditos`
    : "Bem-vindo ao seu teste gratis";
  const description = isUsageReminder
    ? `Ainda restam ${formatShellCredits(status.balanceCredits)} créditos do teste. Se você assinar antes de acabar, esse saldo entra junto com os créditos do plano.`
    : `Você recebeu ${formatShellCredits(bonusCredits)} créditos para testar a ConnectyHub por ${daysRemaining} dias. O saldo que sobrar pode acumular com o plano escolhido.`;

  return (
    <DialogFrame onClose={onClose}
      className="fixed inset-0 z-[10000] grid place-items-center px-4 py-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={isUsageReminder ? "Lembrete de creditos do teste" : "Bem-vindo ao teste gratis"}
      style={{ background: "rgba(15,23,42,0.34)" }}
    >
      <div
        className="w-full max-w-[620px] rounded-2xl p-5 shadow-2xl sm:p-6"
        style={{
          background: "linear-gradient(180deg, rgba(255,255,255,0.99) 0%, rgba(250,250,250,0.98) 100%)",
          border: "1px solid rgba(52,211,153,0.34)",
          color: "var(--ch-text)",
          boxShadow: "0 34px 120px rgba(15,23,42,0.18)",
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 gap-3">
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
              style={{ background: tone.iconBackground, color: tone.color }}
            >
              <Coins className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: tone.color }}>
                {isUsageReminder ? "Bonus em uso" : "Bonus ativado"}
              </p>
              <h2 className="mt-1 text-2xl font-bold leading-8" style={{ color: "var(--ch-text)" }}>{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar boas-vindas"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-slate-500 transition hover:text-slate-900"
            onClick={onClose}
            style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-4">
          <TrialWelcomeMetric
            label={isUsageReminder ? "creditos usados" : "bonus inicial"}
            value={formatShellCredits(isUsageReminder ? usedCredits : bonusCredits)}
          />
          <TrialWelcomeMetric label="saldo que acumula" value={formatShellCredits(status.balanceCredits)} />
          <TrialWelcomeMetric label="consumo" value={`${usagePercent}%`} />
          <TrialWelcomeMetric label="dias restantes" value={String(daysRemaining)} />
        </div>

        <div className="mt-5 rounded-2xl border border-emerald-300/24 bg-emerald-300/10 px-4 py-3 text-sm leading-6 text-emerald-700">
          Você ainda tem {formatShellCredits(status.balanceCredits)} créditos. Contratando durante o teste, esse saldo é preservado e soma aos créditos do plano escolhido.
        </div>

        <div className="mt-4 grid gap-2 text-[12px] leading-5 text-slate-600 sm:grid-cols-3">
          <TrialWelcomePoint>Teste atendimento, agentes e WhatsApp antes de assinar.</TrialWelcomePoint>
          <TrialWelcomePoint>Os créditos restantes do teste não somem se você assinar dentro dos 7 dias.</TrialWelcomePoint>
          <TrialWelcomePoint>Ao escolher Start, Pro ou Scale, os novos creditos entram junto com o saldo atual.</TrialWelcomePoint>
        </div>

        <div className="mt-6 grid gap-2 sm:grid-cols-[1fr_auto]">
          <Link
            href="/dashboard/planos"
            className="inline-flex min-h-12 items-center justify-center rounded-xl px-4 text-sm font-bold transition hover:opacity-90"
            onClick={onClose}
            style={{ background: tone.color, color: "#061015" }}
          >
            Ver planos e guardar saldo
          </Link>
          <button
            type="button"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-cyan-300/30 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-cyan-700 transition hover:bg-cyan-300/10"
            onClick={onClose}
          >
            Continuar testando
          </button>
        </div>
      </div>
    </DialogFrame>
  );
}

function TrialWelcomeMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-[16px] font-bold text-emerald-700">{value}</p>
    </div>
  );
}

function TrialWelcomePoint({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-xl border px-3 py-2.5" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <span>{children}</span>
    </div>
  );
}

function AccountCompletionWhatsappCheck({ check }: { check: WhatsappCheckState }) {
  const isValid = check.state === "valid";
  const isChecking = check.state === "checking";
  const isNeutral = check.state === "idle" || check.state === "incomplete";
  const Icon = isValid ? CheckCircle2 : isChecking ? Loader2 : AlertTriangle;

  return (
    <div className={cn(
      "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-5",
      isValid
        ? "border-emerald-300/25 bg-emerald-300/10 text-emerald-100"
        : isNeutral
          ? "border-cyan-300/20 bg-cyan-300/8 text-cyan-100"
          : "border-rose-300/30 bg-rose-300/10 text-rose-100",
    )}>
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", isChecking && "animate-spin")} />
      <span>{check.message}</span>
    </div>
  );
}

function AccountCompletionBadge({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{
      background: ok ? "rgba(5,150,105,0.10)" : "rgba(225,29,72,0.10)",
      borderColor: ok ? "rgba(5,150,105,0.24)" : "rgba(225,29,72,0.24)",
      color: ok ? "#047857" : "#be123c",
    }}>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em]">{label}</p>
      <p className="mt-0.5 text-[11px] font-semibold">{ok ? "OK" : "Pendente"}</p>
    </div>
  );
}

function AccountCompletionTypeControl({
  onChange,
  value,
}: {
  onChange: (value: AccountCompletionAccountType) => void;
  value: AccountCompletionAccountType;
}) {
  const options: Array<{ icon: LucideIcon; label: string; value: AccountCompletionAccountType }> = [
    { icon: UserCheck, label: "Pessoa fisica", value: "person" },
    { icon: Building2, label: "Empresa", value: "company" },
  ];

  return (
    <div>
      <span className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
        Tipo de cadastro
      </span>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-300 bg-slate-100 p-1">
        {options.map((option) => {
          const Icon = option.icon;
          const selected = option.value === value;

          return (
            <button
              key={option.value}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold transition",
                selected
                  ? "bg-cyan-300 text-slate-950"
                  : "text-slate-500 hover:bg-white hover:text-slate-900",
              )}
              onClick={() => onChange(option.value)}
              type="button"
            >
              <Icon className="h-4 w-4" />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AccountCompletionInput({
  inputMode,
  label,
  maxLength,
  onChange,
  placeholder,
  required = true,
  type = "text",
  value,
}: {
  inputMode?: "none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
  label: string;
  maxLength?: number;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  type?: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {label}
      </span>
      <input
        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-cyan-300/50"
        inputMode={inputMode}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
    </label>
  );
}

function getBrazilPhoneLocalDigitCount(value: string) {
  const digits = value.replace(/\D/g, "");
  const local = digits.startsWith("55") ? digits.slice(2) : digits;

  return local.length;
}

function AccountCompletionFeedback({ error, message }: { error: string | null; message: string | null }) {
  if (!error && !message) {
    return null;
  }

  return (
    <div className={cn(
      "rounded-xl border px-3 py-2 text-sm leading-6",
      error
        ? "border-rose-300/30 bg-rose-300/10 text-rose-700"
        : "border-emerald-300/25 bg-emerald-300/10 text-emerald-700",
    )}>
      {error ?? message}
    </div>
  );
}

function BillingAccessLockOverlay({ status }: { status: BillingAccessClientStatus | null }) {
  if (!status || !["paid_expired", "trial_expired", "inactive"].includes(status.state)) {
    return null;
  }

  const tone = billingBannerTone(status.bannerTone);
  const reason = lockReasonLabel(status.state);

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label={status.bannerTitle}
      style={{
        background: "rgba(15,23,42,0.34)",
        backdropFilter: "blur(14px)",
      }}
    >
      <div
        className="w-full max-w-[520px] rounded-2xl border p-5 shadow-2xl sm:p-6"
        style={{
          background: "linear-gradient(180deg, rgba(255,255,255,0.99) 0%, rgba(250,250,250,0.98) 100%)",
          borderColor: tone.border,
          color: "var(--ch-text)",
          boxShadow: "0 30px 120px rgba(15,23,42,0.18)",
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
            style={{ background: tone.iconBackground, color: tone.color }}
          >
            <Coins className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em]" style={{ color: tone.color }}>
              {reason}
            </p>
            <h2 className="mt-1 text-[20px] font-bold leading-tight">{status.bannerTitle}</h2>
            <p className="mt-2 text-[13px] leading-6 text-slate-500">{status.bannerDescription}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <LockMetric label="creditos" value={formatShellCredits(status.balanceCredits)} tone={tone.color} />
          <LockMetric label="usados" value={formatShellCredits(status.usedCredits)} tone={tone.color} />
          <LockMetric label="dias trial" value={status.trialDaysRemaining === null ? "--" : String(status.trialDaysRemaining)} tone={tone.color} />
        </div>

        <div className="mt-5 rounded-xl border px-4 py-3 text-[12px] leading-5 text-slate-500" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
          {lockSupportText(status)}
        </div>

        <div className="mt-5">
          <a
            href={status.ctaHref}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-[13px] font-bold transition hover:opacity-90"
            style={{ background: tone.color, color: "#061015" }}
          >
            {status.ctaLabel}
          </a>
        </div>
      </div>
    </div>
  );
}

function LockMetric({ label, tone, value }: { label: string; tone: string; value: string }) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-[16px] font-bold" style={{ color: tone }}>{value}</p>
    </div>
  );
}

function lockReasonLabel(state: BillingAccessClientStatus["state"]) {
  if (state === "trial_expired") return "teste de 7 dias encerrado";
  if (state === "trial_no_credits" || state === "paid_no_credits") return "creditos zerados";
  if (state === "paid_expired") return "plano vencido";
  return "acesso bloqueado";
}

function lockSupportText(status: BillingAccessClientStatus) {
  if (status.state === "trial_expired" && status.balanceCredits > 0) {
    return `Seus ${formatShellCredits(status.balanceCredits)} creditos ficaram guardados. Escolha um plano para somar esse saldo aos novos creditos e voltar a operar.`;
  }

  if (status.state === "paid_expired" && status.balanceCredits > 0) {
    return `Seus ${formatShellCredits(status.balanceCredits)} creditos continuam guardados, mas ficam congelados enquanto o plano estiver vencido.`;
  }

  if (status.state === "trial_no_credits" || status.state === "paid_no_credits") {
    return "Seus dados continuam salvos. Adicione creditos ou escolha um plano para liberar atendimentos, IA, voz, campanhas e automacoes.";
  }

  return "Seus dados continuam salvos. Para voltar a criar agentes, conectar WhatsApp, usar IA, voz, campanhas e automacoes, escolha um plano ativo.";
}

function BillingStatusBanner({ status }: { status: BillingAccessClientStatus | null }) {
  if (!status || status.state === "paid_active") {
    return null;
  }

  const tone = billingBannerTone(status.bannerTone);
  const progressLabel = billingProgressLabel(status);
  const progress = status.includedCredits > 0
    ? Math.max(0, Math.min(100, ((status.includedCredits - status.usedCredits) / status.includedCredits) * 100))
    : 0;

  return (
    <div className="mx-auto w-full max-w-[1680px] px-3 pt-4 sm:px-4 sm:pt-5 lg:px-8 lg:pt-6">
      <div
        className="flex flex-col gap-3 rounded-2xl border px-4 py-3 shadow-2xl lg:flex-row lg:items-center lg:justify-between"
        style={{
          background: `linear-gradient(135deg, ${tone.background}, rgba(var(--ch-accent-2-rgb),0.08)), var(--ch-surface)`,
          borderColor: tone.border,
          boxShadow: "0 18px 44px rgba(15,23,42,0.08)",
        }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
              style={{ background: tone.iconBackground, color: tone.color }}
            >
              <Coins className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold" style={{ color: "var(--ch-text)" }}>
                {status.bannerTitle}
              </p>
              <p className="mt-0.5 text-[11px] leading-5 text-slate-400">
                {status.bannerDescription}
              </p>
            </div>
          </div>
          {status.includedCredits > 0 ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="h-2 overflow-hidden rounded-full bg-slate-900/10">
                <div className="h-full rounded-full" style={{ width: `${progress}%`, background: tone.color }} />
              </div>
              <span className="font-mono text-[11px] uppercase tracking-wide text-slate-400">
                {progressLabel}
              </span>
            </div>
          ) : null}
        </div>

        <a
          href={status.ctaHref}
          className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-xl px-4 font-mono text-[11px] font-bold uppercase tracking-wide transition hover:opacity-90"
          style={{ background: tone.color, color: "#061015" }}
        >
          {status.ctaLabel}
        </a>
      </div>
    </div>
  );
}

function billingProgressLabel(status: BillingAccessClientStatus) {
  if (status.state.startsWith("trial")) {
    return `${formatShellCredits(status.balanceCredits)} restam / ${formatShellCredits(status.usedCredits)} usados`;
  }

  return `${formatShellCredits(status.usedCredits)} usados / ${formatShellCredits(status.includedCredits)} do ciclo`;
}

function AdminImpersonationBanner() {
  const [returnSession, setReturnSession] = useState<AdminImpersonationReturn | null>(null);
  const [returning, setReturning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setReturnSession(readAdminImpersonationReturn());
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  if (!returnSession) {
    return null;
  }

  const targetName = returnSession.targetName || returnSession.targetEmail || "este usuario";
  const adminName = returnSession.adminName || returnSession.adminEmail || "admin";

  async function handleReturnToAdmin() {
    if (!returnSession) {
      return;
    }

    setReturning(true);
    setError(null);

    try {
      const ended = await fetch("/api/auth/assisted-access/end", { method: "POST" });
      if (!ended.ok) throw new Error("Não foi possível encerrar o acesso assistido.");
      window.dispatchEvent(new Event("connectyhub:assisted-access-ended"));
      const supabase = createClient();
      const { error: restoreError } = await supabase.auth.setSession({
        access_token: returnSession.accessToken,
        refresh_token: returnSession.refreshToken,
      });

      if (restoreError) {
        throw restoreError;
      }

      clearAdminImpersonationReturn();
      window.location.replace(returnSession.returnPath || "/admin/clientes");
    } catch {
      setError("Nao foi possivel restaurar sua sessao admin. Entre novamente pelo login.");
      setReturning(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] px-3 pt-4 sm:px-4 sm:pt-5 lg:px-8 lg:pt-6">
      <div
        className="flex flex-col gap-3 rounded-2xl border px-4 py-3 shadow-2xl sm:flex-row sm:items-center sm:justify-between"
        style={{
          background:
            "linear-gradient(135deg, rgba(var(--ch-accent-rgb),0.16), rgba(251,191,36,0.10)), var(--ch-surface)",
          borderColor: "rgba(251,191,36,0.42)",
          boxShadow: "0 18px 44px rgba(15,23,42,0.08)",
        }}
      >
        <div className="min-w-0">
          <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-amber-700">
            Acesso administrativo ativo
          </div>
          <p className="mt-1 text-[13px] font-semibold" style={{ color: "var(--ch-text)" }}>
            Você está acessando o painel de <span className="text-amber-700">{targetName}</span> como{" "}
            <span className="text-cyan-700">{adminName}</span>.
          </p>
          {error ? <p className="mt-1 text-[11px] text-rose-700">{error}</p> : null}
        </div>

        <button data-max-return-admin="true"
          type="button"
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 font-mono text-[11px] font-bold uppercase tracking-wide transition disabled:cursor-not-allowed disabled:opacity-60"
          disabled={returning}
          onClick={handleReturnToAdmin}
          style={{
            background: "rgba(251,191,36,0.18)",
            borderColor: "rgba(251,191,36,0.42)",
            color: "#92400e",
          }}
        >
          {returning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowLeft className="h-3.5 w-3.5" />}
          Voltar ao Admin OS
        </button>
      </div>
    </div>
  );
}

// ─── SidebarLink ─────────────────────────────────────────────────────────────

function billingBannerTone(tone: BillingAccessClientStatus["bannerTone"]) {
  const tones = {
    green: {
      color: "var(--ch-success)",
      border: "rgba(var(--ch-success-rgb),0.34)",
      background: "rgba(var(--ch-success-rgb),0.12)",
      iconBackground: "rgba(var(--ch-success-rgb),0.14)",
    },
    amber: {
      color: "var(--ch-warning)",
      border: "rgba(var(--ch-warning-rgb),0.34)",
      background: "rgba(var(--ch-warning-rgb),0.12)",
      iconBackground: "rgba(var(--ch-warning-rgb),0.14)",
    },
    rose: {
      color: "var(--ch-danger)",
      border: "rgba(var(--ch-danger-rgb),0.34)",
      background: "rgba(var(--ch-danger-rgb),0.12)",
      iconBackground: "rgba(var(--ch-danger-rgb),0.14)",
    },
    cyan: {
      color: "var(--ch-brand-primary)",
      border: "rgba(var(--ch-brand-primary-rgb),0.30)",
      background: "rgba(var(--ch-brand-primary-rgb),0.10)",
      iconBackground: "rgba(var(--ch-brand-primary-rgb),0.12)",
    },
  } satisfies Record<BillingAccessClientStatus["bannerTone"], {
    color: string;
    border: string;
    background: string;
    iconBackground: string;
  }>;

  return tones[tone];
}

function formatShellCredits(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(Math.max(value, 0));
}

function notificationToneColor(tone: NotificationTone = "zinc") {
  const colors: Record<NotificationTone, string> = {
    green: "var(--ch-success)",
    cyan: "var(--ch-brand-primary)",
    amber: "var(--ch-warning)",
    rose: "var(--ch-danger)",
    zinc: "var(--ch-subtle)",
  };

  return colors[tone];
}

function notificationToneBackground(tone: NotificationTone = "zinc") {
  const backgrounds: Record<NotificationTone, string> = {
    green: "rgba(var(--ch-success-rgb),0.10)",
    cyan: "rgba(var(--ch-brand-primary-rgb),0.10)",
    amber: "rgba(var(--ch-warning-rgb),0.10)",
    rose: "rgba(var(--ch-danger-rgb),0.10)",
    zinc: "rgba(100,116,139,0.10)",
  };

  return backgrounds[tone];
}

function notificationToneBorder(tone: NotificationTone = "zinc") {
  const borders: Record<NotificationTone, string> = {
    green: "rgba(var(--ch-success-rgb),0.22)",
    cyan: "rgba(var(--ch-brand-primary-rgb),0.22)",
    amber: "rgba(var(--ch-warning-rgb),0.26)",
    rose: "rgba(var(--ch-danger-rgb),0.24)",
    zinc: "rgba(100,116,139,0.16)",
  };

  return borders[tone];
}

function dateTime(value: string | null | undefined) {
  if (!value) {
    return 0;
  }

  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function AccountAvatar({
  avatarUrl,
  logoTone,
  mode,
  name,
}: {
  avatarUrl: string | null;
  logoTone: "blue" | "white";
  mode: "admin" | "client";
  name: string;
}) {
  if (mode === "admin") {
    return <ConnectyLogo className="h-5 w-5" imageClassName="connecty-shell-logo-image" tone={logoTone} type="mark" />;
  }

  if (avatarUrl) {
    return (
      <span className="relative block h-full w-full">
        <Image alt={`Foto de ${name}`} className="object-cover" fill sizes="32px" src={avatarUrl} unoptimized />
      </span>
    );
  }

  return <>{name.slice(0, 2).toUpperCase()}</>;
}

/** Um ícone próprio por destino, para nenhum item do menu repetir o desenho do vizinho. */
const navIconByPath: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard, "/dashboard/empresa": Building2, "/dashboard/integracoes": Link2, "/dashboard/meus-produtos": Receipt,
  "/dashboard/creditos": Coins, "/dashboard/planos": BadgeCheck, "/dashboard/minha-conta": CreditCard,
  "/dashboard/whatsapp": Bot, "/dashboard/atendimento": MessageCircle, "/dashboard/agenda": CalendarDays,
  "/dashboard/links": ClipboardList, "/dashboard/loja": Store, "/dashboard/campanhas-comerciais": BadgePercent, "/dashboard/produtos": Handshake, "/dashboard/produtos-connectyhub": ShoppingBag,
  "/dashboard/redes-sociais/desempenho": Share2, "/dashboard/redes-sociais/publicacoes": CalendarRange, "/dashboard/redes-sociais/calendario": CalendarRange, "/dashboard/redes-sociais/biblioteca": Images,
  "/dashboard/trafego/meta-ads": Megaphone, "/dashboard/trafego/google-ads": MousePointerClick, "/dashboard/google": Globe,
  "/dashboard/analytics": BarChart3, "/dashboard/seo": Search, "/dashboard/automacoes": Zap,
  "/dashboard/infraestrutura": Server, "/dashboard/voz": AudioLines, "/dashboard/consultas": FileSearch,
};
function NavIcon({ item, className }: { item: NavItem; className?: string }) {
  if (item.href === "/admin/meta" || item.href.endsWith("/api-oficial")) return <MetaLogo className={className} aria-hidden="true" />;
  const Icon = navIconByPath[clientPresentationPath(item.href)] ?? item.icon;
  return <Icon className={className} aria-hidden="true" />;
}

function SidebarLink({
  item,
  isActive: active,
  onComingSoonClick,
}: {
  item: NavItem;
  isActive: boolean;
  onComingSoonClick: (item: NavItem) => void;
}) {
  const tone = panelGroupToneForHref(item.href);
  const comingSoon = item.comingSoon || isMetaComingSoonClientHref(item.href);
  const badge = comingSoon ? item.badge ?? "Em breve" : item.badge;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (!comingSoon) {
          return;
        }

        event.preventDefault();
        onComingSoonClick(item);
      }}
      className="ch-nav-link group"
      data-active={active || undefined}
    >
      <span className="ch-nav-icon-tile" style={{ color: tone.onDark, background: toneTint(tone.color, active ? 0.34 : 0.2) }}>
        <NavIcon item={item} className="ch-nav-icon" />
      </span>
      <span className="flex-1 truncate">{item.label}</span>
      {badge && (
        <span className="ch-nav-badge" data-tone={item.badgeTone ?? undefined}>
          {badge}
        </span>
      )}
    </Link>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function MobileAppMenu({ active, mode, sections, onComingSoonClick, onClose, storageKey, restricted = false }: {
  storageKey: string; restricted?: boolean;
  active: string; activeItem?: NavItem; logoTone: "blue" | "white"; mode: "admin" | "client";
  name: string; pageLabel: string; role: string; sections: NavSection[];
  onComingSoonClick: (item: NavItem) => void; onClose: () => void;
}) {
  const menuRef = useDialogFocus(onClose);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => {
    try { const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]"); return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string").slice(0,4) : []; } catch { return []; }
  });
  function toggleFavorite(href: string) {
    const next = favorites.includes(href) ? favorites.filter(item => item !== href) : [...favorites.slice(-3), href];
    setFavorites(next); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Session-only if storage is unavailable. */ }
  }
  const favoriteItems = sections.flatMap(section => section.items).filter(item => favorites.includes(item.href));
  const current = sidebarActiveHref(active, mode);
  const filtered = (query || restricted ? sections : sidebarNavigation(sections, mode)).map(section => ({ ...section, items: section.items.filter(item =>
    matchesMenuSearch(section.label, item, query)
  ) })).filter(section => section.items.length);
  return <>
    <div className="ch-sheet-backdrop" aria-hidden="true" onClick={onClose} />
    <div ref={menuRef} id="connecty-mobile-menu" role="dialog" aria-modal="true" aria-label={mode === "admin" ? "Todas as áreas da administração" : "Todas as áreas"} tabIndex={-1}
      data-connecty-mobile-menu="true" className="ch-sheet">
      <div className="ch-sheet-grab" aria-hidden="true" />
      <div className="ch-sheet-head">
        <h2>{mode === "admin" ? "Administração" : "Todas as áreas"}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="ch-icon-button"><X className="size-5" /></button>
      </div>
      <label className="ch-sheet-search"><Search className="size-[18px]" aria-hidden="true" /><span className="sr-only">Buscar uma área</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar uma área ou função" />
      </label>
      {mode === "client" && !restricted && !query ? <div className="px-4 pb-2"><CompanySwitcher /></div> : null}
      {!query && favoriteItems.length > 0 && <nav aria-label="Favoritos" className="ch-sheet-section"><p className="ch-sidebar-heading">Favoritos</p><div className="ch-sheet-list">{favoriteItems.map(item => <MobileMenuLink key={item.href} item={item} isActive={isActive(item.href, active)} onComingSoonClick={onComingSoonClick} onClick={onClose} />)}</div></nav>}
      <nav aria-label="Todas as funções">
        {filtered.map(section => <section key={section.label} className="ch-sheet-section">{section.label === "Administração da plataforma" ? <p className="ch-sidebar-heading mt-4 border-t border-current/20 pt-4 font-semibold">{section.label}</p> : section.label !== "Início" ? <p className="ch-sidebar-heading">{section.label}</p> : mode === "admin" ? <p className="ch-sidebar-heading font-semibold">Nossa operação</p> : null}
          <div className="ch-sheet-list">{section.items.map(item => <div key={item.href} className="flex min-w-0 items-center"><div className="min-w-0 flex-1"><MobileMenuLink item={item} isActive={isActive(item.href, query ? active : current)} onComingSoonClick={onComingSoonClick} onClick={onClose} /></div><button type="button" onClick={() => toggleFavorite(item.href)} aria-label={`${favorites.includes(item.href) ? "Remover" : "Adicionar"} ${item.label} ${favorites.includes(item.href) ? "dos" : "aos"} favoritos`} aria-pressed={favorites.includes(item.href)} className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-400"><Star className={cn("size-4", favorites.includes(item.href) && "fill-blue-600 text-blue-600")} /></button></div>)}</div>
        </section>)}
        {!filtered.length && <p role="status" className="ch-meta px-1 py-6 text-center">Nenhuma área encontrada. Tente outro termo.</p>}
      </nav>
    </div>
  </>;
}

function CommandPalette({ active, sections, onClose, onComingSoonClick }: {
  active: string;
  sections: NavSection[];
  onClose: () => void;
  onComingSoonClick: (item: NavItem) => void;
}) {
  const router = useRouter();
  const dialogRef = useDialogFocus(onClose);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const results = sections.flatMap(section => section.items
    .filter(item => matchesMenuSearch(section.label, item, query))
    .map(item => ({ item, section: section.label })));
  const selected = Math.min(cursor, Math.max(results.length - 1, 0));

  function open(item: NavItem) {
    if (item.comingSoon || isMetaComingSoonClientHref(item.href)) {
      onComingSoonClick(item);
      return;
    }
    onClose();
    router.push(item.href);
  }

  return <>
    <div className="ch-palette-backdrop" aria-hidden="true" onClick={onClose} />
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Buscar ou ir para" tabIndex={-1} className="ch-palette">
      <label className="ch-palette-input">
        <Search className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span className="sr-only">Buscar uma área</span>
        <input
          autoFocus
          type="search"
          value={query}
          placeholder="Buscar uma área, como conversas, catálogo ou créditos"
          aria-controls="ch-palette-results"
          aria-activedescendant={results[selected] ? `ch-palette-${selected}` : undefined}
          onChange={event => { setQuery(event.target.value); setCursor(0); }}
          onKeyDown={event => {
            if (event.key === "ArrowDown") { event.preventDefault(); setCursor(Math.min(selected + 1, results.length - 1)); }
            if (event.key === "ArrowUp") { event.preventDefault(); setCursor(Math.max(selected - 1, 0)); }
            if (event.key === "Enter" && results[selected]) { event.preventDefault(); open(results[selected].item); }
          }}
        />
        <kbd>Esc</kbd>
      </label>
      <ul id="ch-palette-results" role="listbox" aria-label="Resultados" className="ch-palette-results">
        {results.map(({ item, section }, index) => {
          const tone = panelGroupToneForHref(item.href);
          return <li key={item.href} id={`ch-palette-${index}`} role="option" aria-selected={index === selected}>
            <button type="button" className="ch-palette-option" data-selected={index === selected || undefined} onMouseEnter={() => setCursor(index)} onClick={() => open(item)}>
              <span className="ch-sheet-icon" style={{ background: tone.soft, color: tone.color }}><NavIcon item={item} className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span className="ch-meta shrink-0">{isActive(item.href, active) ? "Você está aqui" : section}</span>
            </button>
          </li>;
        })}
        {!results.length ? <li className="ch-meta px-4 py-8 text-center">Nada encontrado para “{query}”.</li> : null}
      </ul>
    </div>
  </>;
}

function MobileMenuLink({
  item,
  isActive: active,
  onComingSoonClick,
  onClick,
}: {
  item: NavItem;
  isActive: boolean;
  onComingSoonClick: (item: NavItem) => void;
  onClick: () => void;
}) {
  const tone = panelGroupToneForHref(item.href);
  const comingSoon = item.comingSoon || isMetaComingSoonClientHref(item.href);
  const badge = comingSoon ? item.badge ?? "Em breve" : item.badge;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (comingSoon) {
          event.preventDefault();
          onComingSoonClick(item);
          return;
        }

        onClick();
      }}
      className="ch-sheet-link"
      data-active={active || undefined}
    >
      <span className="ch-sheet-icon" style={active ? { background: tone.color, color: "#fff" } : { background: tone.soft, color: tone.color }}>
        <NavIcon item={item} className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {badge ? <span className="ch-nav-badge" data-tone={item.badgeTone ?? undefined}>{badge}</span> : null}
    </Link>
  );
}

function MobileDock({
  active,
  items,
  mode,
  onComingSoonClick,
  onMenuClick,
}: {
  active: string;
  items: NavItem[];
  mode: "admin" | "client";
  onComingSoonClick: (item: NavItem) => void;
  onMenuClick: () => void;
}) {
  return (
    <nav className="connecty-mobile-dock ch-tabbar fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="Navegação principal">
      <div className="ch-tabbar-inner">
        {items.map((item) => (
          <MobileDockLink
            key={item.href}
            active={isActive(item.href, active)}
            item={item}
            label={dockLabel(item, mode)}
            onComingSoonClick={onComingSoonClick}
          />
        ))}
        <button type="button" className="ch-tab" onClick={onMenuClick} aria-haspopup="dialog" aria-controls="connecty-mobile-menu">
          <LayoutGrid className="h-[22px] w-[22px]" aria-hidden="true" />
          <span>Mais</span>
        </button>
      </div>
    </nav>
  );
}

function MobileDockLink({
  active,
  item,
  label,
  onComingSoonClick,
}: {
  active: boolean;
  item: NavItem;
  label: string;
  onComingSoonClick: (item: NavItem) => void;
}) {
  const Icon = item.href.endsWith("/api-oficial") ? MetaLogo : item.icon;
  const comingSoon = item.comingSoon || isMetaComingSoonClientHref(item.href);

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (!comingSoon) {
          return;
        }

        event.preventDefault();
        onComingSoonClick(item);
      }}
      className="ch-tab"
    >
      <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
      <span>{comingSoon ? "Em breve" : label}</span>
    </Link>
  );
}

function getMobileDockItems(sections: NavSection[], mode: "admin" | "client", active: string) {
  const items = sections.flatMap((section) => section.items);
  const dockHrefs = mode === "admin" && isOwnOperation(active)
    ? [operationsHome, "/admin/whatsapp/atendimento", "/admin/whatsapp/agentes", "/admin/redes-sociais/desempenho"]
    : panelDockHrefs(mode);

  const preferred = dockHrefs.map(href => items.find(item => item.href === href)).filter((item): item is NavItem => Boolean(item));
  return [...preferred, ...items.filter(item => !preferred.some(entry => entry.href === item.href))].slice(0, 4);
}

function dockLabel(item: NavItem, mode: "admin" | "client") {
  if (item.href === operationsHome) return "Início";
  if (item.href === "/admin/whatsapp/agentes") return "Agentes";
  if (item.href === "/admin" || item.href === "/dashboard") {
    return "Início";
  }

  if (mode === "admin") {
    if (item.href === "/admin/whatsapp/atendimento") return "Atendimento";
    if (item.href === "/admin/clientes") return "Clientes";
    if (item.href === "/admin/leads") return "Leads";
    if (item.href === "/admin/infrastructure") return "Sistema";
  }

  if (item.href === "/dashboard/atendimento") return "Conversas";
  if (item.href === "/dashboard/whatsapp") return "Agentes";
  if (item.href === "/dashboard/links") return "Vendas";
  if (item.href === "/dashboard/minha-conta") return "Conta";

  return item.label;
}

function isActive(href: string, current: string) {
  if (href === current) return true;
  if (href !== "/admin" && href !== operationsHome && href !== "/dashboard" && current.startsWith(`${href}/`)) return true;
  return false;
}

function resolveActiveItem(sections: NavSection[], active: string) {
  return sections
    .flatMap((s) => s.items)
    .filter((item) => isActive(item.href, active))
    .sort((left, right) => right.href.length - left.href.length)[0];
}
