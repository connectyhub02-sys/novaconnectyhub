import Link from "next/link";
import { hasConversionTrackingId } from "@/lib/traffic/tracking-readiness";
import { GoogleAdsDiagnostics } from "./google-ads-diagnostics";
import { GoogleTagPanel } from "./google-tag-panel";
import {
  AlertTriangle,
  Bell,
  BrainCircuit,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  ExternalLink,
  Eye,
  LineChart,
  Megaphone,
  MousePointerClick,
  Plus,
  Save,
  Search,
  Target,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { StatusTone, Tone } from "@/lib/connectyhub-os-data";
import type {
  AdminTrafficOverview,
  TrafficCampaign,
  TrafficProviderStatus,
  TrafficProviderSummary,
  TrafficSeriesPoint,
} from "@/lib/traffic/admin-traffic";
import {
  buildTrafficManagerPlan,
  type TrafficManagerStatus,
} from "@/lib/traffic/traffic-ai-manager";
import { cn } from "@/lib/utils";
import { AdsDashboardSyncButton } from "./ads-dashboard-sync-button";
import { AreaChartPanel, BarChartPanel } from "./charts";
import { ConnectyShell } from "./connecty-shell";
import { GoogleReviewTestButton, MetaReviewTestButton } from "./meta-review-test-button";
import { DataTable, NeonBadge, PageHeader, Panel, StatusBadge, toneClass } from "./panel-primitives";
import { TrafficAiManagerPanel } from "./traffic-ai-manager-panel";
import { MetaPixelPanel } from "./meta-pixel-panel";
import { MetaAdsLeadsPanel } from "./meta-ads-leads-panel";
import { EmptyState as UiEmptyState, FirstSteps, StatCard, uiCard, uiPrimaryButton } from "./ui-kit";

export type AdsDashboardPlatform = "meta" | "google";

type ConnectionGuidance = {
  detail: string;
  items: string[];
  title: string;
  tone: Tone;
};

const platformConfig = {
  meta: {
    activeHref: "/admin/trafego/meta-ads",
    eyebrow: "Tráfego IA / Meta",
    title: "Meta Ads",
    description: "Campanhas, pixel, leads e alcance orgânico da Meta.",
    platformName: "Meta" as const,
    tone: "violet" as const,
    color: "#e879f9",
    trackingEyebrow: "Meta Ads",
    trackingTitle: "Rastreamento Meta",
    trackingDescription: "Pixel e conta de anuncios usados para acompanhar campanhas de Facebook e Instagram.",
    leadsLabel: "Leads (Meta)",
    cpaLabel: "CPA (Meta)",
    sourceTerms: ["meta", "facebook", "instagram"],
  },
  google: {
    activeHref: "/admin/trafego/google-ads",
    eyebrow: "Tráfego IA / Google",
    title: "Google Ads",
    description: "Campanhas, tags, conversões e alcance orgânico no Google.",
    platformName: "Google" as const,
    tone: "cyan" as const,
    color: "#60a5fa",
    trackingEyebrow: "Google Ads",
    trackingTitle: "Rastreamento Google",
    trackingDescription: "Identificadores salvos para campanhas e conversões. A coleta depende da instalação da tag e dos eventos no site.",
    leadsLabel: "Leads (Google)",
    cpaLabel: "CPA (Google)",
    sourceTerms: ["google", "oauth", "search console"],
  },
} as const;

export function AdminAdsPlatformDashboard({
  activeHref,
  credentialHref = "/admin/maintenance#credenciais-do-sistema",
  credentialPrimaryLabel = "Abrir conexões",
  credentialSecondaryLabel = "Salvar na manutencao",
  credentialSecondaryHref,
  accountPicker,
  isPlatformAdmin = true,
  organizationId,
  overview,
  platform,
  shellMode = "admin",
  userAvatarUrl,
  userLabel = "CEO_HUMAN_ADM",
  workspaceName,
}: {
  activeHref?: string;
  credentialHref?: string;
  credentialPrimaryLabel?: string;
  credentialSecondaryLabel?: string;
  credentialSecondaryHref?: string;
  /** Rendered above the dashboard, e.g. the Google Ads account picker. */
  accountPicker?: ReactNode;
  isPlatformAdmin?: boolean;
  organizationId?: string | null;
  overview: AdminTrafficOverview;
  platform: AdsDashboardPlatform;
  shellMode?: "admin" | "client";
  userAvatarUrl?: string | null;
  userLabel?: string;
  workspaceName?: string;
}) {
  const config = platformConfig[platform];
  const paidProvider = getPaidProvider(overview, platform);
  const organicProvider = getOrganicProvider(overview, platform);
  const campaigns = overview.campaigns
    .filter((campaign) => campaign.platform === config.platformName)
    .sort((left, right) => right.spend - left.spend);
  const paidSeries = getPaidSeries(overview, platform);
  const trackingFields = getTrackingFields(overview, platform);
  const trackingConfigured = hasConversionTrackingId(overview.tracking, platform);
  const internalLeads = platform === "meta" ? overview.leadAttribution.meta : overview.leadAttribution.google;
  const latestLeadAt = platform === "meta"
    ? overview.leadAttribution.latestReceivedAt.meta
    : overview.leadAttribution.latestReceivedAt.google;
  const ctr = paidProvider.ctr;
  const cpa = ratio(paidProvider.spend, paidProvider.conversions);
  const risk = resolveRisk(paidProvider, trackingConfigured);
  const platformWarnings = filterPlatformWarnings(overview.warnings, platform);
  const trackingStatus = resolveTrackingStatus(paidProvider, trackingConfigured);
  const trafficManagerPlan = buildTrafficManagerPlan(overview, platform);
  const connectionGuidance = buildConnectionGuidance({
    isClient: shellMode === "client",
    organicProvider,
    paidProvider,
    platform,
    trackingConfigured,
    warnings: platformWarnings,
  });

  if (shellMode === "client") {
    const setupReason = paidProvider.setupReason ?? (paidProvider.status === "offline" && !campaigns.length && !paidProvider.spend ? "connect" : undefined);
    const leads = paidProvider.conversions || internalLeads;
    return (
      <ConnectyShell
        activeHref={activeHref ?? config.activeHref}
        mode="client"
        isPlatformAdmin={isPlatformAdmin}
        userAvatarUrl={userAvatarUrl}
        userLabel={userLabel}
        workspaceName={workspaceName}
      >
        <PageHeader
          eyebrow="Anúncios e resultados"
          title={config.title}
          description={platform === "google" ? "Quanto você investe no Google e o que volta em clientes." : "Anúncios no Instagram e Facebook, e os clientes que eles trazem."}
          actions={setupReason ? undefined : (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <AdsDashboardSyncButton organizationId={organizationId} provider={platform} />
              <a href="#gestor-ia" className={uiPrimaryButton}><BrainCircuit className="h-4 w-4" />Analisar com IA</a>
            </div>
          )}
        />
        <div className="space-y-5">
          {accountPicker}
          {platform === "google" && organizationId && setupReason !== "connect" ? <GoogleAdsDiagnostics companyId={organizationId} /> : null}
          {setupReason ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
              <UiEmptyState
                icon={Megaphone}
                tone="blue"
                title={setupReason === "connect" ? `Conecte sua conta do ${config.title}` : "Escolha a conta de anúncios"}
                description={setupReason === "connect"
                  ? "Veja gasto, cliques e clientes de cada campanha, e peça à IA sugestões para investir melhor."
                  : "Sua conta Google já está conectada. Falta escolher qual conta de anúncios acompanhar."}
                action={{ label: setupReason === "connect" ? `Conectar ${platform === "google" ? "Google" : "Facebook"}` : "Escolher conta", href: credentialHref }}
              />
              <FirstSteps
                steps={[
                  { title: `Conectar o ${platform === "google" ? "Google" : "Facebook"}`, description: "Em Conexões", done: setupReason !== "connect", action: { label: "Conectar", href: credentialHref } },
                  { title: "Escolher a conta de anúncios", done: false, action: { label: "Escolher", href: credentialHref } },
                  { title: "Medir pedidos da loja", description: "Opcional: tag de conversão", done: trackingConfigured },
                ]}
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard icon={CircleDollarSign} tone="teal" label="Investido" value={formatMoney(paidProvider.spend)} hint={overview.range.label} />
                <StatCard icon={MousePointerClick} tone="blue" label="Cliques" value={formatNumber(paidProvider.clicks)} hint={paidProvider.impressions ? `CTR ${formatPercent(ctr)}` : undefined} />
                <StatCard icon={Users} tone="indigo" label="Clientes (leads)" value={formatNumber(leads)} hint={latestLeadAt ? `último em ${formatDateTime(latestLeadAt)}` : undefined} />
                <StatCard icon={Target} tone="amber" label="Custo por cliente" value={leads ? formatMoney(ratio(paidProvider.spend, leads)) : "—"} hint="investido ÷ leads" />
              </div>
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.62fr)]">
                <AreaChartPanel title="Cliques por dia" eyebrow={config.title} value={formatNumber(paidProvider.clicks)} data={ensureSeries(paidSeries)} color="#2563EB" filters={["30D"]} />
                <BarChartPanel title="Investimento por campanha" eyebrow="período" data={campaignSpendSeries(campaigns)} color="#2563EB" filters={["30D"]} />
              </div>
              <div id="gestor-ia" className={cn(uiCard, "p-5")}>
                <p className="mb-4 text-base font-semibold text-slate-900">O que a IA sugere</p>
                <TrafficAiManagerPanel organizationId={organizationId} plan={trafficManagerPlan} platform={platform} tone={config.tone} />
              </div>
              <div className={cn(uiCard, "overflow-hidden")}>
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                  <p className="text-base font-semibold text-slate-900">Campanhas</p>
                  <span className="text-sm text-slate-500">{campaigns.length} no período</span>
                </div>
                {campaigns.length ? (
                  <div className="px-2 pb-2"><DataTable columns={["Campanha", "Situação", "Investido", "Cliques", "CTR", "Leads", "CPC"]} rows={campaigns.map((campaign) => campaignRow(campaign))} /></div>
                ) : (
                  <p className="border-t border-slate-100 px-5 py-8 text-center text-sm text-slate-500">Nenhuma campanha com atividade neste período.</p>
                )}
              </div>
            </>
          )}
          {platform === "google" && organizationId ? <GoogleTagPanel companyId={organizationId} /> : null}
          {platform === "meta" ? <><MetaPixelPanel companyId={organizationId ?? undefined} /><MetaAdsLeadsPanel /></> : null}
          {platformWarnings.length && !setupReason ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {platformWarnings.map((warning) => <p key={warning} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{warning}</p>)}
            </div>
          ) : null}
        </div>
      </ConnectyShell>
    );
  }

  return (
    <ConnectyShell
      activeHref={activeHref ?? config.activeHref}
      mode={shellMode}
      isPlatformAdmin={isPlatformAdmin}
      userAvatarUrl={userAvatarUrl}
      userLabel={userLabel}
      workspaceName={workspaceName}
    >
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.description}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <AdsDashboardSyncButton organizationId={organizationId} provider={platform} />
            {platform === "meta" ? <MetaReviewTestButton /> : <GoogleReviewTestButton />}
            <ToolbarButton href="#gestor-ia" icon={BrainCircuit} label="Analisar com IA" tone="violet" />
            {platform === "google" ? <ToolbarButton href="https://ads.google.com/" icon={Plus} label="Criar no Google Ads" tone="amber" /> : <ToolbarButton icon={Plus} label="Nova campanha" tone="amber" disabled />}
          </div>
        }
      />

      {platform === "meta" && <><MetaPixelPanel companyId={undefined} /><MetaAdsLeadsPanel /></>}
      {accountPicker}
      {platform === "google" && organizationId && <GoogleAdsDiagnostics companyId={organizationId}/>}
      <Panel
        title={config.trackingTitle}
        eyebrow={config.trackingEyebrow}
        action={<StatusBadge status={statusToTone(trackingStatus)} label={trackingStatusLabel(trackingStatus, trackingConfigured)} />}
        tone={config.tone}
      >
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_220px]">
          <div className="min-w-0">
            <div className="flex items-start gap-3">
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", toneClass(config.tone).bg)}>
                <LineChart className={cn("h-5 w-5", toneClass(config.tone).text)} />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-slate-900">{config.trackingTitle}</p>
                <p className="mt-1 text-sm leading-5 text-slate-500">{config.trackingDescription}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {trackingFields.map((field) => (
                <TrackingField key={field.label} label={field.label} value={field.value} />
              ))}
            </div>
          </div>

          <div className="grid content-between gap-3 rounded-xl p-3" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
            <div>
              <p className="text-sm text-slate-500">Última atualizacao</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{formatDateTime(overview.generatedAt)}</p>
              <p className="mt-2 text-sm leading-4 text-slate-500">{paidProvider.detail}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton href={credentialHref} icon={ExternalLink} label={credentialPrimaryLabel} tone={config.tone} />
              <LinkButton href={credentialSecondaryHref ?? credentialHref} icon={Save} label={credentialSecondaryLabel} tone="cyan" />
            </div>
          </div>
        </div>
      </Panel>

      {connectionGuidance ? (
        <ConnectionGuidanceCard
          guidance={connectionGuidance}
          href={credentialHref}
          secondaryHref={credentialSecondaryHref ?? credentialHref}
          primaryLabel={credentialPrimaryLabel}
          secondaryLabel={credentialSecondaryLabel}
          tone={config.tone}
        />
      ) : null}

      <div className="my-4 grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
        <NoticeCard
          icon={Clock3}
          label={trafficManagerPlan.assessment ? "Próxima etapa" : "Próxima análise diária"}
          value={trafficManagerPlan.assessment ? trafficManagerPlan.statusLabel : "Hoje 23:00"}
          detail={`Janela atual: ${overview.range.label}`}
          tone="amber"
        />
        <NoticeCard
          icon={Bell}
          label="Último lead recebido"
          value={latestLeadAt ? formatDateTime(latestLeadAt) : "Nenhum lead recente"}
          detail={`${formatNumber(internalLeads)} lead(s) atribuido(s) no banco`}
          tone="green"
        />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-9">
        <TrafficStat icon={CircleDollarSign} label="Gasto total" value={formatMoney(paidProvider.spend)} detail={overview.range.label} tone="green" />
        <TrafficStat icon={Eye} label="Impressoes" value={formatNumber(paidProvider.impressions)} detail="anuncios pagos" tone="violet" />
        <TrafficStat icon={Users} label={platform === "google" ? "Impressões orgânicas" : "Alcance"} value={formatNumber(platform === "google" ? organicProvider.impressions : Math.max(paidProvider.impressions, organicProvider.impressions))} detail={platform === "google" ? "Google Search Console" : "pago + leitura orgânica"} tone="cyan" />
        <TrafficStat icon={MousePointerClick} label="Cliques" value={formatNumber(paidProvider.clicks)} detail="tráfego pago" tone="amber" />
        <TrafficStat icon={LineChart} label="CTR médio" value={formatPercent(ctr)} detail="cliques / impressoes" tone="amber" />
        <TrafficStat icon={Plus} label="Leads reais (DB)" value={formatNumber(internalLeads)} detail="capturados internamente" tone="green" />
        <TrafficStat icon={CheckCircle2} label={config.leadsLabel} value={formatNumber(paidProvider.conversions)} detail="reportado pela plataforma" tone="violet" />
        <TrafficStat icon={Target} label={config.cpaLabel} value={paidProvider.conversions ? formatMoney(cpa) : "--"} detail="gasto / leads" tone="rose" />
        <TrafficStat icon={Search} label="CPM médio" value={paidProvider.cpm ? formatMoney(paidProvider.cpm) : "--"} detail="custo por mil" tone="cyan" />
      </div>

      <div className="mb-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel
          title="Relatório executivo"
          eyebrow="Gestor de Tráfego Pago IA"
          action={<NeonBadge tone={trafficManagerPlan.assessment ? "cyan" : risk.tone}>{trafficManagerPlan.assessment ? trafficManagerPlan.statusLabel : risk.label}</NeonBadge>}
          tone={risk.tone}
        >
          <div className="grid gap-3 md:grid-cols-3">
            <ExecutiveCard
              label={trafficManagerPlan.assessment ? "Análise" : "Score"}
              value={trafficManagerPlan.assessment === "waiting_data" ? "Sem atividade" : trafficManagerPlan.assessment ? "Aguardando conexão" : paidProvider.status === "online" ? String(scoreProvider(paidProvider, trackingConfigured)) : "--"}
              text={trafficManagerPlan.assessment === "waiting_data" ? "A conta respondeu, mas não há atividade de anúncios no período para calcular desempenho." : trafficManagerPlan.assessment ? "Conclua a conexão ou seleção da conta anunciante." : paidProvider.status === "online" ? "Conta respondendo e pronta para análise diária." : "Aguardando leitura válida da plataforma."}
              tone={risk.tone}
            />
            <ExecutiveCard
              label="Campanhas"
              value={formatNumber(campaigns.length)}
              text={campaigns.length ? "Campanhas ordenadas por investimento no período." : "Sem campanhas retornadas nesta janela."}
              tone={config.tone}
            />
            <ExecutiveCard
              label={trafficManagerPlan.assessment === "waiting_data" ? "Conversões" : trafficManagerPlan.assessment ? "Preparação" : "Risco"}
              value={trafficManagerPlan.assessment === "waiting_data" ? trackingConfigured ? "ID informado" : "Configuração pendente" : trafficManagerPlan.assessment ? trafficManagerPlan.statusLabel : risk.label}
              text={trafficManagerPlan.assessment === "waiting_data" ? trackingConfigured ? "Valide a tag e os eventos no site para confirmar a coleta." : "Configure a tag e os eventos para medir leads e vendas. A leitura dos anúncios já está disponível." : trafficManagerPlan.assessment ? trafficManagerPlan.summary : risk.detail}
              tone={risk.tone}
            />
          </div>
        </Panel>

        <Panel title="Status das fontes" eyebrow="credenciais / leitura" tone={config.tone}>
          <div className="grid gap-2">
            <SourceStatusRow provider={paidProvider} />
            <SourceStatusRow provider={organicProvider} />
          </div>
        </Panel>
      </div>

      <Panel
        id="gestor-ia"
        className="mb-4"
        title="Gestor IA"
        eyebrow="tráfego pago / recomendacoes / créditos"
        action={<NeonBadge tone={trafficManagerPlan.assessment ? "cyan" : trafficManagerStatusTone(trafficManagerPlan.status)}>{trafficManagerPlan.assessment ? trafficManagerPlan.statusLabel : `${trafficManagerPlan.score}/100`}</NeonBadge>}
        tone={trafficManagerStatusTone(trafficManagerPlan.status)}
      >
        <TrafficAiManagerPanel
          organizationId={organizationId}
          plan={trafficManagerPlan}
          platform={platform}
          tone={config.tone}
        />
      </Panel>

      <div className="mb-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.62fr)]">
        <AreaChartPanel
          title="Cliques por dia"
          eyebrow={config.title}
          value={formatNumber(paidProvider.clicks)}
          data={ensureSeries(paidSeries)}
          color={config.color}
          filters={["30D"]}
        />
        <BarChartPanel
          title="Distribuicao de gasto"
          eyebrow="por campanha"
          data={campaignSpendSeries(campaigns)}
          color={config.color}
          filters={["30D"]}
        />
      </div>

      <Panel
        title="Campanhas"
        eyebrow="campanha / gasto / clique / conversao"
        action={<NeonBadge tone={config.tone}>{campaigns.length} campanha(s)</NeonBadge>}
        tone={config.tone}
      >
        {campaigns.length ? (
          <DataTable
            columns={["Campanha", "Status", "Gasto", "Cliques", "CTR", "Leads", "CPC"]}
            rows={campaigns.map((campaign) => campaignRow(campaign))}
          />
        ) : (
          <EmptyState
            icon={Megaphone}
            title={`Sem campanhas ${config.platformName} no período`}
            text="Quando a API retornar dados, as campanhas aparecem aqui com gasto, cliques, CTR, leads e CPC."
          />
        )}
      </Panel>

      {platformWarnings.length ? (
        <Panel className="mt-4" title="Avisos de leitura" eyebrow="permissões / escopos / contas" tone="amber">
          <div className="grid gap-2">
            {platformWarnings.map((warning) => (
              <div
                key={warning}
                className="flex items-start gap-3 rounded-xl px-3 py-3 text-sm leading-5 text-amber-100"
                style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.22)" }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{warning}</span>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
    </ConnectyShell>
  );
}

function TrackingField({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0 rounded-xl p-3" style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)" }}>
      <p className="truncate text-sm tracking-[0.16em] text-slate-500">{label}</p>
      <p className="mt-2 truncate text-sm font-semibold text-slate-900">{value ?? "Não configurado"}</p>
    </div>
  );
}

function ToolbarButton({
  disabled = false,
  href,
  icon: Icon,
  label,
  tone = "cyan",
}: {
  disabled?: boolean;
  href?: string;
  icon: LucideIcon;
  label: string;
  tone?: Tone;
}) {
  const t = toneClass(tone);
  const className = cn(
    "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-55",
    t.border,
    t.bg,
    t.text,
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={className}>
        <Icon className="h-4 w-4" />
        <span>{label}</span>
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      className={className}
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </button>
  );
}

function LinkButton({ href, icon: Icon, label, tone }: { href: string; icon: LucideIcon; label: string; tone: Tone }) {
  const t = toneClass(tone);

  return (
    <Link
      href={href}
      prefetch={href.startsWith("/api/") ? false : undefined}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-sm", t.border, t.bg, t.text)}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </Link>
  );
}

function ConnectionGuidanceCard({
  guidance,
  href,
  primaryLabel,
  secondaryLabel,
  secondaryHref,
  tone,
}: {
  guidance: ConnectionGuidance;
  href: string;
  primaryLabel: string;
  secondaryLabel: string;
  secondaryHref: string;
  tone: Tone;
}) {
  const t = toneClass(guidance.tone);

  return (
    <div className="my-4 rounded-2xl p-4" style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)" }}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", t.bg)}>
            {guidance.tone === "cyan" ? <CheckCircle2 className={cn("h-5 w-5", t.text)} /> : <AlertTriangle className={cn("h-5 w-5", t.text)} />}
          </span>
          <div className="min-w-0">
            <p className={cn("text-sm tracking-[0.16em]", t.text)}>status da conexão</p>
            <h2 className="mt-1 text-[15px] font-semibold text-slate-900">{guidance.title}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-5 text-slate-500">{guidance.detail}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <LinkButton href={href} icon={ExternalLink} label={primaryLabel} tone={tone} />
          <LinkButton href={secondaryHref} icon={Save} label={secondaryLabel} tone="cyan" />
        </div>
      </div>

      <div className="mt-4 grid gap-2 md:grid-cols-3">
        {guidance.items.map((item) => (
          <div key={item} className="rounded-xl px-3 py-2 text-sm leading-4 text-slate-600" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function NoticeCard({
  detail,
  icon: Icon,
  label,
  tone,
  value,
}: {
  detail: string;
  icon: LucideIcon;
  label: string;
  tone: Tone;
  value: string;
}) {
  const t = toneClass(tone);

  return (
    <div className="min-w-0 rounded-2xl p-4" style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)" }}>
      <div className="flex items-center gap-3">
        <Icon className={cn("h-4 w-4 shrink-0", t.text)} />
        <p className="truncate text-sm tracking-[0.14em] text-slate-500">{label}</p>
      </div>
      <p className="mt-2 truncate text-[15px] font-semibold text-slate-900">{value}</p>
      <p className="mt-1 truncate text-sm text-slate-500">{detail}</p>
    </div>
  );
}

function TrafficStat({
  detail,
  icon: Icon,
  label,
  tone,
  value,
}: {
  detail: string;
  icon: LucideIcon;
  label: string;
  tone: Tone;
  value: string;
}) {
  const t = toneClass(tone);

  return (
    <div className="min-w-0 rounded-2xl p-3" style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)" }}>
      <div className="flex min-w-0 items-start justify-between gap-2">
        <Icon className={cn("h-4 w-4 shrink-0", t.text)} />
        <span className={cn("h-2 w-2 shrink-0 rounded-full", t.dot)} />
      </div>
      <p className="mt-4 truncate text-sm tracking-[0.12em] text-slate-500">{label}</p>
      <p className={cn("mt-2 truncate text-[19px] font-semibold leading-none", t.text)}>{value}</p>
      <p className="mt-2 truncate text-sm text-slate-500">{detail}</p>
    </div>
  );
}

function ExecutiveCard({ label, text, tone, value }: { label: string; text: string; tone: Tone; value: string }) {
  const t = toneClass(tone);

  return (
    <div className="min-w-0 rounded-xl p-3" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
      <p className="text-sm tracking-[0.16em] text-slate-500">{label}</p>
      <p className={cn("mt-2 truncate text-[20px] font-semibold", t.text)}>{value}</p>
      <p className="mt-2 text-sm leading-4 text-slate-500">{text}</p>
    </div>
  );
}

function SourceStatusRow({ provider }: { provider: TrafficProviderSummary }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{provider.name}</p>
          <p className="mt-1 text-sm leading-4 text-slate-500">{provider.detail}</p>
        </div>
        <StatusBadge status={provider.setupReason ? "idle" : statusToTone(provider.status)} label={provider.setupReason === "manager_account" ? "Conectado · escolher anunciante" : provider.setupReason ? "Concluir configuração" : statusLabel(provider.status)} />
      </div>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  text,
  title,
}: {
  icon: LucideIcon;
  text: string;
  title: string;
}) {
  return (
    <div className="rounded-xl border border-dashed px-4 py-8 text-center" style={{ borderColor: "var(--ch-border)" }}>
      <Icon className="mx-auto h-6 w-6 text-slate-500" />
      <p className="mt-3 text-sm font-semibold text-slate-900">{title}</p>
      <p className="mx-auto mt-1 max-w-xl text-sm leading-5 text-slate-500">{text}</p>
    </div>
  );
}

function getPaidProvider(overview: AdminTrafficOverview, platform: AdsDashboardPlatform) {
  const platformName = platformConfig[platform].platformName;
  return overview.paidProviders.find((provider) => provider.platform === platformName) ?? emptyProvider(platform, "paid");
}

function getOrganicProvider(overview: AdminTrafficOverview, platform: AdsDashboardPlatform) {
  const platformName = platformConfig[platform].platformName;
  return overview.organicProviders.find((provider) => provider.platform === platformName) ?? emptyProvider(platform, "organic");
}

function emptyProvider(platform: AdsDashboardPlatform, kind: "paid" | "organic"): TrafficProviderSummary {
  const config = platformConfig[platform];
  return {
    id: `${platform}-${kind}`,
    name: `${config.platformName} ${kind === "paid" ? "Ads" : "orgânico"}`,
    platform: config.platformName,
    kind,
    status: "warning",
    spend: 0,
    impressions: 0,
    clicks: 0,
    conversions: 0,
    engagements: 0,
    ctr: 0,
    cpc: 0,
    cpm: 0,
    averagePosition: null,
    detail: "Fonte aguardando configuração.",
  };
}

function getPaidSeries(overview: AdminTrafficOverview, platform: AdsDashboardPlatform) {
  return platform === "meta" ? overview.platformSeries.metaPaidClicks : overview.platformSeries.googlePaidClicks;
}

function getTrackingFields(overview: AdminTrafficOverview, platform: AdsDashboardPlatform) {
  if (platform === "meta") {
    return [
      { label: "Meta Pixel ID", value: overview.tracking.metaPixelId },
      { label: "Ad Account ID", value: overview.tracking.metaAdAccountId },
      { label: "Instagram Business ID", value: overview.tracking.instagramBusinessId },
      { label: "Facebook Page ID", value: overview.tracking.facebookPageId },
    ];
  }

  return [
    { label: "Google Ads Conversion ID", value: overview.tracking.googleAdsConversionId },
    { label: "GA4 Measurement ID", value: overview.tracking.googleAnalyticsMeasurementId },
    { label: "Google Ads Customer ID", value: overview.tracking.googleAdsCustomerId },
    { label: "Search Console Site", value: overview.tracking.googleSearchConsoleSiteUrl },
  ];
}

function resolveTrackingStatus(provider: TrafficProviderSummary, trackingConfigured: boolean): TrafficProviderStatus {
  if (provider.status === "offline") return "offline";
  if (provider.status === "online" && trackingConfigured) return "online";
  return "warning";
}

function trackingStatusLabel(status: TrafficProviderStatus, trackingConfigured: boolean) {
  if (status === "offline") return "erro";
  if (status === "online") return "ID informado";
  return trackingConfigured ? "parcial" : "conversão pendente";
}

function buildConnectionGuidance({
  isClient,
  organicProvider,
  paidProvider,
  platform,
  trackingConfigured,
  warnings,
}: {
  isClient: boolean;
  organicProvider: TrafficProviderSummary;
  paidProvider: TrafficProviderSummary;
  platform: AdsDashboardPlatform;
  trackingConfigured: boolean;
  warnings: string[];
}): ConnectionGuidance | null {
  if (platform === "google" && paidProvider.setupReason === "manager_account") return {
    title: "Google conectado · configuração de anúncios em andamento",
    detail: "A conta administradora foi autorizada corretamente. Para ler campanhas, conclua ou selecione a conta anunciante na Central Google.",
    items: ["Login Google autorizado", "Selecionar a conta anunciante da empresa", "Preparar a medição de conversões"], tone: "cyan",
  };
  if (platform === "google" && paidProvider.status === "online" && !paidProvider.setupReason) return {
    title: "Google Ads conectado · leitura disponível",
    detail: `${paidProvider.detail} ${trackingConfigured ? "O identificador de conversão está informado; ainda é necessário validar a coleta no site." : "A medição de leads e vendas ainda precisa da tag e dos eventos de conversão. Isso não impede a leitura dos anúncios."}`,
    items: [
      "Conta anunciante respondendo",
      trackingConfigured ? "Conversões: validar coleta no site" : "Conversões: configuração pendente",
      organicProvider.status === "online" ? "Busca orgânica: leitura disponível" : `Busca orgânica: ${organicProvider.detail}`,
      ...warnings.filter(warning => warning !== paidProvider.detail && warning !== organicProvider.detail),
    ], tone: "cyan",
  };
  if (paidProvider.status === "online" && trackingConfigured && warnings.length === 0) {
    return null;
  }

  const config = platformConfig[platform];
  const tone: Tone = paidProvider.status === "offline" ? "rose" : "amber";
  const platformLabel = config.platformName;
  const requiredAccount = platform === "meta" ? "conta de anuncios Meta" : "conta Google Ads";
  const paidBlocked = paidProvider.status !== "online" || !trackingConfigured;
  const optionalOrganic = platform === "meta"
    ? "Instagram Business ou página Facebook para tráfego orgânico"
    : "Search Console ou GA4 para leitura orgânica";
  const detail = warnings[0] ?? paidProvider.detail;

  return {
    title: isClient
      ? paidBlocked
        ? `${platformLabel} ainda não esta pronto para os mostradores`
        : `${platformLabel} com leitura parcial nos mostradores`
      : paidBlocked
        ? platform === "google" ? `${platformLabel} ainda não esta pronto para os mostradores` : `Credenciais ${platformLabel} precisam de revisão`
        : `${platformLabel} com aviso de leitura parcial`,
    detail: isClient
      ? paidBlocked
        ? `Abra Conexões, conecte ${platformLabel} e selecione a ${requiredAccount}. ${detail}`
        : `A leitura paga esta ativa, mas existe um aviso complementar. ${detail}`
      : paidBlocked
        // Admin Google now connects through OAuth, not maintenance credentials.
        ? platform === "google" ? `Revise a conta anunciante e a configuração de conversões abaixo. ${detail}` : `Abra Conexões e revise a conta de anúncios e o Pixel da operação própria. ${detail}`
        : `A leitura paga esta ativa, mas existe um aviso complementar. ${detail}`,
    items: [
      paidProvider.status === "online"
        ? `Leitura paga ${platformLabel} respondendo`
        : paidProvider.detail,
      trackingConfigured
        ? "Identificador de conversão informado; valide a coleta no site"
        : platform === "google" ? "Configure a tag Google Ads e os eventos de conversão" : "Configure o Meta Pixel e os eventos de conversão",
      organicProvider.status === "online"
        ? "Leitura orgânica respondendo"
        : `Opcional: ${optionalOrganic}`,
    ],
    tone,
  };
}

function resolveRisk(provider: TrafficProviderSummary, trackingConfigured: boolean): { label: string; tone: Tone; detail: string } {
  if (provider.status === "offline") {
    return {
      label: "alto",
      tone: "rose",
      detail: "A plataforma não respondeu; confira credenciais, permissões e conta vinculada.",
    };
  }

  if (!trackingConfigured || provider.status === "warning") {
    return {
      label: "medio",
      tone: "amber",
      detail: "Conexão parcial ou rastreamento incompleto; a análise fica limitada.",
    };
  }

  if (provider.spend > 0 && provider.conversions === 0) {
    return {
      label: "medio",
      tone: "amber",
      detail: "Ha gasto no período sem leads reportados pela plataforma.",
    };
  }

  return {
    label: "baixo",
    tone: "green",
    detail: "Fonte conectada e sem bloqueios criticos no período.",
  };
}

function scoreProvider(provider: TrafficProviderSummary, trackingConfigured: boolean) {
  let score = trackingConfigured ? 74 : 52;

  if (provider.status === "online") score += 8;
  if (provider.clicks > 0) score += 6;
  if (provider.conversions > 0) score += 8;
  if (provider.ctr >= 2) score += 4;

  return Math.max(0, Math.min(score, 100));
}

function trafficManagerStatusTone(status: TrafficManagerStatus): Tone {
  if (status === "critical") return "rose";
  if (status === "attention") return "amber";
  if (status === "growth") return "green";
  return "cyan";
}

function filterPlatformWarnings(warnings: string[], platform: AdsDashboardPlatform) {
  const terms = platformConfig[platform].sourceTerms;
  return warnings.filter((warning) => {
    const normalized = warning.toLowerCase();
    return terms.some((term) => normalized.includes(term));
  });
}

function campaignSpendSeries(campaigns: TrafficCampaign[]): TrafficSeriesPoint[] {
  const points = campaigns.slice(0, 8).map((campaign) => ({
    label: truncateLabel(campaign.name),
    value: Math.round(campaign.spend * 100) / 100,
  }));

  if (points.length > 0) {
    return points;
  }

  return [
    { label: "Sem dados", value: 0 },
  ];
}

function campaignRow(campaign: TrafficCampaign) {
  return [
    <div key="campaign" className="min-w-0">
      <div className="truncate text-sm font-medium text-slate-900">{campaign.name}</div>
      <div className="text-sm text-slate-600">{campaign.id}</div>
    </div>,
    <span key="status" className="text-sm text-slate-500">{campaign.status}</span>,
    <span key="spend" className="text-sm text-emerald-400">{formatMoney(campaign.spend)}</span>,
    <span key="clicks" className="text-sm text-cyan-400">{formatNumber(campaign.clicks)}</span>,
    <span key="ctr" className="text-sm text-slate-600">{formatPercent(campaign.ctr)}</span>,
    <span key="conv" className="text-sm text-amber-700">{formatNumber(campaign.conversions)}</span>,
    <span key="cpc" className="text-sm text-slate-600">{formatMoney(campaign.cpc)}</span>,
  ];
}

function ensureSeries(series: TrafficSeriesPoint[]) {
  if (series.length > 0) {
    return series;
  }

  return [
    { label: "D-6", value: 0 },
    { label: "D-5", value: 0 },
    { label: "D-4", value: 0 },
    { label: "D-3", value: 0 },
    { label: "D-2", value: 0 },
    { label: "D-1", value: 0 },
    { label: "Hoje", value: 0 },
  ];
}

function statusToTone(status: TrafficProviderStatus): StatusTone {
  if (status === "online") return "online";
  if (status === "offline") return "critical";
  return "warning";
}

function statusLabel(status: TrafficProviderStatus) {
  if (status === "online") return "online";
  if (status === "offline") return "offline";
  return "pendente";
}

function ratio(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : 0;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    currency: "BRL",
    maximumFractionDigits: value >= 100 ? 0 : 2,
    style: "currency",
  }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(value);
}

function formatPercent(value: number) {
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value)}%`;
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "--";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function truncateLabel(value: string) {
  return value.length > 18 ? `${value.slice(0, 15)}...` : value;
}
