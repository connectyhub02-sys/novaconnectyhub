"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Coins,
  CreditCard,
  HardDrive,
  Layers3,
  PackagePlus,
  Plus,
  Save,
  SlidersHorizontal,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import {
  calculatePlanCreditEconomics,
  CONNECTY_CREDIT_UNIT_BRL,
  INCLUDED_CREDIT_TARGET_MARKUP,
} from "@/lib/billing/credit-economics";
import type { BillingPlan, BillingPlanCatalog, BillingPlanStatus } from "@/lib/billing/plans";
import { billingTermsLabel, readCommercialTerms, type BillingCycle, type BillingInterval } from "@/lib/billing/commercial-terms";
import { previewPlanDiscounts } from "@/lib/billing/plan-discounts";
import { CommercialPilot } from "./commercial-pilot";
import { IntelligencePlansAdmin } from './intelligence-plans-admin';
import { ConnectyShell } from "./connecty-shell";
import { NeonBadge, PageHeader, Panel, StatusBadge } from "./panel-primitives";

type PlanDraft = {
  planId: string;
  planCode: string;
  name: string;
  shortDescription: string;
  status: BillingPlanStatus;
  sortOrder: string;
  highlighted: boolean;
  monthlyPriceBrl: string;
  firstPurchaseDiscountPercent: string;
  annualDiscountPercent: string;
  billingCycle: BillingCycle;
  billingInterval: BillingInterval;
  accessDurationDays: string;
  includedCredits: string;
  overageCreditPriceBrl: string;
  autoRechargeMinCredits: string;
  overageLimitCredits: string;
  trialDays: string;
  agentLimit: string;
  whatsappInstanceLimit: string;
  userLimit: string;
  storageLimitMb: string;
  storageFileLimit: string;
  storageImageMaxMb: string;
  storageVideoMaxMb: string;
  storageFileMaxMb: string;
  moduleCodes: string[];
  customModuleCode: string;
  mercadoPagoPreapprovalPlanId: string;
};

type ActionState = {
  tone: "idle" | "success" | "error";
  message: string;
};

const DEFAULT_MODULES = [
  { code: "whatsapp_agent", label: "Agente WhatsApp" },
  { code: "sales_catalog", label: "Catalogo de vendas" },
  { code: "crm_basic", label: "CRM basico" },
  { code: "automations", label: "Automacoes" },
  { code: "voice_ai", label: "Audio e voz" },
  { code: "api_whatsapp", label: "API WhatsApp" },
  { code: "reports", label: "Relatorios" },
  { code: "team_users", label: "Usuarios da equipe" },
];

export function BillingPlansConsole({
  catalog,
  initialSection = "plans",
  userLabel = "CEO_HUMAN_ADM",
}: {
  catalog: BillingPlanCatalog;
  initialSection?: "plans" | "pilot" | "consultations";
  userLabel?: string;
}) {
  const router = useRouter();
  const [section,setSection]=useState(initialSection);
  const [plans, setPlans] = useState(catalog.plans);
  const [selectedPlanId, setSelectedPlanId] = useState(catalog.plans[0]?.id ?? "new");
  const selectedPlan = selectedPlanId === "new" ? null : plans.find((plan) => plan.id === selectedPlanId) ?? null;
  const [draft, setDraft] = useState<PlanDraft>(() => createDraft(selectedPlan));
  const [saving, setSaving] = useState(false);
  const [presetSaving, setPresetSaving] = useState(false);
  const [state, setState] = useState<ActionState>({ tone: "idle", message: "" });
  const metrics = useMemo(() => buildMetrics(plans), [plans]);
  const discountPreview = (() => {
    try { return previewPlanDiscounts(draft); } catch { return null; }
  })();
  const activeModuleOptions = useMemo(() => buildModuleOptions(plans, draft.moduleCodes), [plans, draft.moduleCodes]);
  const draftEconomics = useMemo(
    () =>
      calculatePlanCreditEconomics({
        monthlyPriceBrl: Number(draft.monthlyPriceBrl || 0),
        includedCredits: Number(draft.includedCredits || 0),
      }),
    [draft.includedCredits, draft.monthlyPriceBrl],
  );

  function selectPlan(plan: BillingPlan | null) {
    setSelectedPlanId(plan?.id ?? "new");
    setDraft(createDraft(plan));
    setState({ tone: "idle", message: "" });
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setState({ tone: "idle", message: "" });

    try {
      const response = await fetch("/api/admin/billing/plans", {
        method: draft.planId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(draft)),
      });
      const data = (await response.json().catch(() => null)) as { plan?: BillingPlan; error?: string } | null;

      if (!response.ok || !data?.plan) {
        throw new Error(data?.error ?? "Nao foi possivel salvar o plano.");
      }

      const savedPlan = data.plan;

      setPlans((current) => upsertPlan(current, savedPlan));
      setSelectedPlanId(savedPlan.id);
      setDraft(createDraft(savedPlan));
      setState({ tone: "success", message: "Plano salvo. Agora ele ja pode ser usado como base de assinatura e creditos." });
      router.refresh();
    } catch (error) {
      setState({ tone: "error", message: error instanceof Error ? error.message : "Falha ao salvar plano." });
    } finally {
      setSaving(false);
    }
  }

  async function applyCommercialPresets() {
    setPresetSaving(true);
    setState({ tone: "idle", message: "" });

    try {
      const response = await fetch("/api/admin/billing/plans/presets", { method: "POST" });
      const data = (await response.json().catch(() => null)) as { plans?: BillingPlan[]; error?: string } | null;

      if (!response.ok || !data?.plans) {
        throw new Error(data?.error ?? "Nao foi possivel aplicar os planos comerciais.");
      }

      setPlans((current) => upsertPlans(current, data.plans ?? []));

      const starterPlan = data.plans.find((plan) => plan.planCode === "starter") ?? data.plans[0] ?? null;

      if (starterPlan) {
        setSelectedPlanId(starterPlan.id);
        setDraft(createDraft(starterPlan));
      }

      setState({
        tone: "success",
        message: "Planos comerciais aplicados: Teste gratis, Start R$97, Pro R$247 e Scale R$497 com creditos inclusos.",
      });
      router.refresh();
    } catch (error) {
      setState({ tone: "error", message: error instanceof Error ? error.message : "Falha ao aplicar planos comerciais." });
    } finally {
      setPresetSaving(false);
    }
  }

  return (
    <ConnectyShell mode="admin" isPlatformAdmin userLabel={userLabel} activeHref="/admin/planos">
      <PageHeader
        eyebrow="Admin OS / Planos e cobranca"
        title="Planos da ConnectyHub"
        description="Configure pagamento único ou recorrente, período de acesso, créditos e limites dos planos ConnectyHub."
        actions={
          <div className="flex flex-wrap gap-2">
            {catalog.schemaReady && section === "plans" ? (
              <button
                type="button"
                disabled={presetSaving}
                onClick={applyCommercialPresets}
                className="inline-flex h-8 items-center justify-center gap-2 rounded-xl px-3 text-[11px] font-bold transition disabled:opacity-50"
                style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)", color: "var(--ch-text)" }}
              >
                <Coins className="h-3.5 w-3.5" />
                {presetSaving ? "Aplicando" : "Planos 97/247/497"}
              </button>
            ) : null}
            <NeonBadge tone={catalog.schemaReady ? "green" : "amber"}>
              {catalog.schemaReady ? "Schema pronto" : "Aguardando SQL"}
            </NeonBadge>
            <NeonBadge tone="cyan">{formatMoney(metrics.activeRevenue)} MRR ativo</NeonBadge>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2" aria-label="Tipo de plano">{([["plans","Planos e cobrança"],["pilot","Recursos e limites"],["consultations","Consultas e Pesquisa"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={section===id} onClick={()=>setSection(id)} className={"rounded-xl border px-5 py-3 text-sm font-semibold "+(section===id?"border-blue-500 bg-blue-500/10 text-blue-500":"[border-color:var(--ch-border)] [color:var(--ch-text)]")}>{label}</button>)}</div>
      {section==="pilot"?<CommercialPilot plans={plans}/>:section==="consultations"?<IntelligencePlansAdmin/>:<>
      {!catalog.schemaReady ? (
        <Panel title="Migration pendente" eyebrow="supabase">
          <div
            className="rounded-xl p-4 text-[13px] leading-6 text-amber-200"
            style={{ background: "rgba(245,158,11,0.10)", border: "1px solid rgba(245,158,11,0.24)" }}
          >
            A tabela de planos ainda nao esta disponivel. Aplique a migration de billing da plataforma no Supabase
            para liberar criacao e edicao dos planos.
          </div>
        </Panel>
      ) : (
        <div className="space-y-5">
          {state.message ? (
            <div
              className="rounded-2xl px-4 py-3 text-[13px] font-medium"
              style={{
                background: state.tone === "success" ? "rgba(16,185,129,0.10)" : "rgba(244,63,94,0.08)",
                border: state.tone === "success" ? "1px solid rgba(16,185,129,0.24)" : "1px solid rgba(244,63,94,0.22)",
                color: state.tone === "success" ? "#86efac" : "#fda4af",
              }}
            >
              {state.message}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-5 xl:gap-4">
            <PlanMetric icon={Layers3} label="Planos" value={String(metrics.total)} detail={`${metrics.active} ativos`} />
            <PlanMetric icon={WalletCards} label="Creditos inclusos" value={formatCredits(metrics.includedCredits)} detail="somando planos ativos" />
            <PlanMetric icon={HardDrive} label="Storage incluso" value={formatStorageBytes(metrics.includedStorageBytes)} detail="somando planos ativos" />
            <PlanMetric icon={CreditCard} label="Excedente medio" value={formatMoney(metrics.averageOveragePrice)} detail="por credito extra" />
            <PlanMetric icon={TrendingUp} label="Custo IA alvo" value={formatMoney(metrics.targetProviderCost)} detail="creditos inclusos / 4" />
          </div>

          <div className="grid gap-5 xl:grid-cols-[430px_1fr]">
            <Panel
              title="Catalogo de planos"
              eyebrow="oferta comercial"
              action={
                <button
                  type="button"
                  onClick={() => selectPlan(null)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-xl px-3 font-mono text-[11px] font-bold uppercase tracking-wide transition hover:opacity-90"
                  style={{ background: "var(--ch-accent)", color: "#061015" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo
                </button>
              }
            >
              <div className="space-y-3">
                {plans.length > 0 ? (
                  plans.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => selectPlan(plan)}
                      className="block w-full rounded-xl p-4 text-left transition hover:opacity-90"
                      style={{
                        background: selectedPlanId === plan.id ? "rgba(var(--ch-accent-rgb),0.14)" : "var(--ch-surface-2)",
                        border: selectedPlanId === plan.id ? "1px solid rgba(var(--ch-accent-rgb),0.44)" : "1px solid var(--ch-border)",
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-[14px] font-semibold" style={{ color: "var(--ch-text)" }}>
                              {plan.name}
                            </p>
                            {plan.highlighted ? <NeonBadge tone="amber">destaque</NeonBadge> : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">
                            {plan.planCode}
                          </p>
                        </div>
                        <StatusBadge status={plan.status === "active" ? "online" : plan.status === "draft" ? "warning" : "idle"} label={plan.status} />
                      </div>

                      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <MiniValue label={billingTermsLabel(plan)} value={formatMoney(plan.monthlyPriceBrl)} />
                        <MiniValue label="Creditos" value={formatCredits(plan.includedCredits)} />
                        <MiniValue label="Storage" value={formatStorageBytes(plan.storageLimitBytes)} />
                        <MiniValue label="Extra" value={formatMoney(plan.overageCreditPriceBrl)} />
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="rounded-xl p-4 text-[13px] leading-6 text-slate-400" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
                    Nenhum plano cadastrado ainda. Crie o primeiro plano para testar assinatura, creditos e excedente.
                  </div>
                )}
              </div>
            </Panel>

            <Panel
              title={draft.planId ? "Editar plano" : "Novo plano"}
              eyebrow="assinatura / creditos / limites"
              action={<StatusBadge status={draft.status === "active" ? "online" : draft.status === "draft" ? "warning" : "idle"} label={draft.status} />}
            >
              <form className="space-y-5" onSubmit={savePlan}>
                <div className="grid gap-3 md:grid-cols-[180px_1fr_170px]">
                  <Field label="Codigo">
                    <input
                      value={draft.planCode}
                      onChange={(event) => updateDraft({ planCode: event.target.value })}
                      className="h-10 w-full rounded-xl px-3 font-mono text-[12px] outline-none"
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Nome">
                    <input
                      value={draft.name}
                      onChange={(event) => updateDraft({ name: event.target.value })}
                      className="h-10 w-full rounded-xl px-3 text-[13px] outline-none"
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Status">
                    <select
                      value={draft.status}
                      onChange={(event) => updateDraft({ status: event.target.value as BillingPlanStatus })}
                      className="h-10 w-full rounded-xl px-3 text-[13px] outline-none"
                      style={inputStyle}
                    >
                      <option value="draft">Rascunho</option>
                      <option value="active">Ativo</option>
                      <option value="archived">Arquivado</option>
                    </select>
                  </Field>
                </div>

                <Field label="Descricao curta">
                  <textarea
                    value={draft.shortDescription}
                    onChange={(event) => updateDraft({ shortDescription: event.target.value })}
                    className="min-h-[76px] w-full resize-y rounded-xl px-3 py-3 text-[13px] leading-5 outline-none"
                    style={inputStyle}
                  />
                </Field>

                <div className="grid gap-3 md:grid-cols-4">
                  <NumberField label="Preço do período R$" value={draft.monthlyPriceBrl} onChange={(value) => updateDraft({ monthlyPriceBrl: value })} step="0.01" />
                  <NumberField label="Creditos inclusos" value={draft.includedCredits} onChange={(value) => updateDraft({ includedCredits: value })} step="1" />
                  <NumberField label="Credito excedente R$" value={draft.overageCreditPriceBrl} onChange={(value) => updateDraft({ overageCreditPriceBrl: value })} step="0.01" />
                  <NumberField label="Limite excedente" value={draft.overageLimitCredits} onChange={(value) => updateDraft({ overageLimitCredits: value })} step="1" />
                </div>

                <fieldset className="space-y-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/5 p-4">
                  <legend className="px-2 text-sm font-bold text-emerald-300">Descontos do plano</legend>
                  <div className="grid gap-3 md:grid-cols-2">
                    <NumberField label="Primeira compra (%)" value={draft.firstPurchaseDiscountPercent} onChange={value => updateDraft({ firstPurchaseDiscountPercent: value })} step="0.01" max="99.99" />
                    <NumberField label="Cobrança anual (%)" value={draft.annualDiscountPercent} onChange={value => updateDraft({ annualDiscountPercent: value })} step="0.01" max="99.99" />
                  </div>
                  <p className="text-xs leading-5 text-slate-400">Use 0 para desativar. Primeira compra: uma vez por conta, somente na primeira contratação paga de um plano. O desconto anual vale quando o intervalo abaixo é Anual e permanece nas renovações anuais. Os descontos não se acumulam: vale o maior na primeira compra.</p>
                  <p className="text-xs leading-5 text-slate-400">O preço acima é o total do período. Para um plano anual, informe o preço dos 12 meses. Alterações valem para novos checkouts; assinaturas já contratadas mantêm suas condições.</p>
                  {discountPreview ? <div className="grid gap-3 sm:grid-cols-2">
                    <MiniValue label="Primeira compra elegível" value={formatMoney(discountPreview.firstAmount)} />
                    <MiniValue label={draft.billingCycle === "recurring" ? `Renovação ${billingTermsLabel(readCommercialTerms(draft)).toLowerCase()}` : "Preço sem promoção"} value={formatMoney(discountPreview.renewalAmount)} />
                  </div> : <p role="alert" className="text-xs text-rose-300">Confira os percentuais: use de 0 a 99,99%.</p>}
                </fieldset>

                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Tipo de cobrança">
                    <select value={draft.billingCycle} onChange={event => updateDraft({ billingCycle: event.target.value as BillingCycle })} className="h-10 w-full rounded-xl px-3" style={inputStyle}>
                      <option value="recurring">Recorrente</option><option value="one_time">Pagamento único</option>
                    </select>
                  </Field>
                  {draft.billingCycle === "recurring" ? <Field label="Intervalo da cobrança">
                    <select value={draft.billingInterval} onChange={event => updateDraft({ billingInterval: event.target.value as BillingInterval })} className="h-10 w-full rounded-xl px-3" style={inputStyle}>
                      <option value="week">Semanal</option><option value="month">Mensal</option><option value="quarter">Trimestral</option><option value="year">Anual</option>
                    </select>
                  </Field> : <NumberField label="Duração do acesso em dias" value={draft.accessDurationDays} onChange={value => updateDraft({ accessDurationDays: value })} step="1" />}
                  <p className="text-xs text-slate-500 md:col-span-2">Condições aplicadas às novas contratações. Pagamento único não gera renovação automática.</p>
                </div>

                <div className="rounded-xl p-4" style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.22)" }}>
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Calculator className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div>
                        <p className="text-[13px] font-semibold text-emerald-800">Centro de custo do plano</p>
                        <p className="mt-1 text-[12px] leading-5 text-emerald-700/80">
                          {formatCredits(1)} credito = {formatMoney(CONNECTY_CREDIT_UNIT_BRL)}. Custo alvo dos creditos inclusos = valor percebido / {INCLUDED_CREDIT_TARGET_MARKUP}.
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      status={draftEconomics.planGrossMarginBeforeFixedCostsBrl >= 0 ? "online" : "warning"}
                      label={`${formatPercent(draftEconomics.planGrossMarginBeforeFixedCostsPercent)} margem`}
                    />
                  </div>

                  <div className="grid gap-2 md:grid-cols-4">
                    <CostValue label="Valor em creditos" value={formatMoney(draftEconomics.includedCreditValueBrl)} />
                    <CostValue label="Custo alvo IA" value={formatMoney(draftEconomics.includedCreditTargetCostBrl)} />
                    <CostValue label="Sobra do plano" value={formatMoney(draftEconomics.planGrossMarginBeforeFixedCostsBrl)} />
                    <CostValue label="Markup alvo" value={`${draftEconomics.targetMarkup}x`} />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-5">
                  <NumberField label="Recarga minima" value={draft.autoRechargeMinCredits} onChange={(value) => updateDraft({ autoRechargeMinCredits: value })} step="1" />
                  <NumberField label="Trial dias" value={draft.trialDays} onChange={(value) => updateDraft({ trialDays: value })} step="1" />
                  <NumberField label="Agentes" value={draft.agentLimit} onChange={(value) => updateDraft({ agentLimit: value })} step="1" allowBlank />
                  <NumberField label="WhatsApps" value={draft.whatsappInstanceLimit} onChange={(value) => updateDraft({ whatsappInstanceLimit: value })} step="1" allowBlank />
                  <NumberField label="Usuarios" value={draft.userLimit} onChange={(value) => updateDraft({ userLimit: value })} step="1" allowBlank />
                </div>

                <div className="rounded-xl p-4" style={{ background: "rgba(14,165,233,0.08)", border: "1px solid rgba(14,165,233,0.22)" }}>
                  <div className="mb-3 flex items-start gap-3">
                    <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                    <div>
                      <p className="text-[13px] font-semibold text-blue-800">Armazenamento incluso</p>
                      <p className="mt-1 text-[12px] leading-5 text-blue-700/80">
                        Limites para fotos, videos, anexos de produtos, importacoes com IA e arquivos de conhecimento da empresa.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-5">
                    <NumberField label="Storage total MB" value={draft.storageLimitMb} onChange={(value) => updateDraft({ storageLimitMb: value })} step="1" />
                    <NumberField label="Arquivos" value={draft.storageFileLimit} onChange={(value) => updateDraft({ storageFileLimit: value })} step="1" />
                    <NumberField label="Imagem MB" value={draft.storageImageMaxMb} onChange={(value) => updateDraft({ storageImageMaxMb: value })} step="1" />
                    <NumberField label="Video MB" value={draft.storageVideoMaxMb} onChange={(value) => updateDraft({ storageVideoMaxMb: value })} step="1" />
                    <NumberField label="Arquivo MB" value={draft.storageFileMaxMb} onChange={(value) => updateDraft({ storageFileMaxMb: value })} step="1" />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-[160px_1fr]">
                  <NumberField label="Ordem" value={draft.sortOrder} onChange={(value) => updateDraft({ sortOrder: value })} step="1" />
                  <Field label="Preapproval plan ID Mercado Pago">
                    <input
                      value={draft.mercadoPagoPreapprovalPlanId}
                      onChange={(event) => updateDraft({ mercadoPagoPreapprovalPlanId: event.target.value })}
                      className="h-10 w-full rounded-xl px-3 font-mono text-[12px] outline-none"
                      style={inputStyle}
                      placeholder="Opcional agora; usado quando ligarmos assinatura recorrente automatica."
                    />
                  </Field>
                </div>

                <div className="rounded-xl p-4" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: "var(--ch-text)" }}>
                        Modulos inclusos
                      </p>
                      <p className="mt-1 text-[12px] text-slate-500">
                        Isto vira a regra comercial para liberar recursos no painel do cliente.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-slate-400">
                      <input
                        type="checkbox"
                        checked={draft.highlighted}
                        onChange={(event) => updateDraft({ highlighted: event.target.checked })}
                      />
                      destaque
                    </label>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    {activeModuleOptions.map((module) => {
                      const checked = draft.moduleCodes.includes(module.code);

                      return (
                        <label
                          key={module.code}
                          className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 text-[12px] font-semibold transition"
                          style={{
                            background: checked ? "rgba(var(--ch-accent-rgb),0.13)" : "var(--ch-surface)",
                            border: checked ? "1px solid rgba(var(--ch-accent-rgb),0.38)" : "1px solid var(--ch-border)",
                            color: "var(--ch-text)",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => toggleModule(module.code, event.target.checked)}
                          />
                          <span className="min-w-0 truncate">{module.label}</span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={draft.customModuleCode}
                      onChange={(event) => updateDraft({ customModuleCode: event.target.value })}
                      className="h-10 flex-1 rounded-xl px-3 font-mono text-[12px] outline-none"
                      style={inputStyle}
                      placeholder="novo_modulo_custom"
                    />
                    <button
                      type="button"
                      onClick={addCustomModule}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[12px] font-semibold transition hover:opacity-90"
                      style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)", color: "var(--ch-text)" }}
                    >
                      <PackagePlus className="h-4 w-4" />
                      Adicionar modulo
                    </button>
                  </div>
                </div>

                <div className="rounded-xl p-4" style={{ background: "rgba(6,182,212,0.08)", border: "1px solid rgba(6,182,212,0.20)" }}>
                  <div className="flex items-start gap-3">
                    <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                    <div>
                      <p className="text-[13px] font-semibold text-cyan-100">Proxima ligacao com Mercado Pago</p>
                      <p className="mt-1 text-[12px] leading-5 text-cyan-100/75">
                        Este cadastro define a oferta. Os períodos e as condições configurados aqui são apresentados antes do pagamento.
                        recarga automatica e webhook de pagamento usando a conta Mercado Pago da ConnectyHub.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[12px] font-bold transition disabled:opacity-50"
                    style={{ background: "var(--ch-accent)", color: "#061015" }}
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Salvando" : "Salvar plano"}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectPlan(null)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-[12px] font-semibold transition hover:opacity-90"
                    style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)", color: "var(--ch-text)" }}
                  >
                    <Plus className="h-4 w-4" />
                    Limpar para novo
                  </button>
                </div>
              </form>
            </Panel>
          </div>
        </div>
      )}
      </>}
    </ConnectyShell>
  );

  function updateDraft(patch: Partial<PlanDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function toggleModule(moduleCode: string, enabled: boolean) {
    setDraft((current) => {
      const moduleCodes = enabled
        ? Array.from(new Set([...current.moduleCodes, moduleCode]))
        : current.moduleCodes.filter((code) => code !== moduleCode);

      return { ...current, moduleCodes };
    });
  }

  function addCustomModule() {
    const code = normalizeCode(draft.customModuleCode);

    if (!/^[a-z0-9_-]{2,60}$/.test(code)) {
      setState({ tone: "error", message: "Use um codigo de modulo com letras minusculas, numeros, - ou _." });
      return;
    }

    setDraft((current) => ({
      ...current,
      moduleCodes: Array.from(new Set([...current.moduleCodes, code])),
      customModuleCode: "",
    }));
    setState({ tone: "idle", message: "" });
  }
}

const inputStyle = {
  background: "var(--ch-surface)",
  border: "1px solid var(--ch-border)",
  color: "var(--ch-text)",
};

function PlanMetric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Layers3;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="min-w-0 rounded-xl p-2 sm:rounded-2xl sm:p-5" style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)" }}>
      <div className="flex min-w-0 items-start justify-between gap-1.5 sm:gap-3">
        <p className="min-w-0 truncate font-mono text-[11px] uppercase tracking-[0.11em] text-slate-500 sm:text-[11px] sm:tracking-widest">{label}</p>
        <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:flex" style={{ background: "rgba(6,182,212,0.14)", color: "#22d3ee" }}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-1 truncate font-mono text-[15px] font-bold leading-none sm:mt-4 sm:text-[26px]" style={{ color: "var(--ch-text)" }}>
        {value}
      </p>
      <p className="mt-1 hidden truncate text-[12px] text-slate-500 sm:mt-3 sm:block">{detail}</p>
    </div>
  );
}

function MiniValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg px-2.5 py-2" style={{ background: "var(--ch-surface)", border: "1px solid var(--ch-border)" }}>
      <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 truncate font-mono text-[12px] font-semibold" style={{ color: "var(--ch-text)" }}>{value}</p>
    </div>
  );
}

function CostValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg px-3 py-2.5" style={{ background: "rgba(255,255,255,0.82)", border: "1px solid rgba(16,185,129,0.22)" }}>
      <p className="text-[11px] font-semibold uppercase text-emerald-700/70">{label}</p>
      <p className="mt-1 truncate font-mono text-[15px] font-bold text-slate-950">{value}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step,
  allowBlank = false,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: string;
  allowBlank?: boolean;
  max?: string;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        min="0"
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(allowBlank && event.target.value === "" ? "" : event.target.value)}
        className="h-10 w-full rounded-xl px-3 font-mono text-[13px] outline-none"
        style={inputStyle}
      />
    </Field>
  );
}

function createDraft(plan: BillingPlan | null): PlanDraft {
  if (!plan) {
    return {
      planId: "",
      planCode: "",
      name: "",
      shortDescription: "",
      status: "draft",
      sortOrder: "100",
      highlighted: false,
      monthlyPriceBrl: "0",
      firstPurchaseDiscountPercent: "0",
      annualDiscountPercent: "0",
      billingCycle: "recurring",
      billingInterval: "month",
      accessDurationDays: "30",
      includedCredits: "0",
      overageCreditPriceBrl: "0",
      autoRechargeMinCredits: "0",
      overageLimitCredits: "0",
      trialDays: "0",
      agentLimit: "",
      whatsappInstanceLimit: "",
      userLimit: "",
      storageLimitMb: "0",
      storageFileLimit: "0",
      storageImageMaxMb: "0",
      storageVideoMaxMb: "0",
      storageFileMaxMb: "0",
      moduleCodes: [],
      customModuleCode: "",
      mercadoPagoPreapprovalPlanId: "",
    };
  }

  return {
    planId: plan.id,
    planCode: plan.planCode,
    name: plan.name,
    shortDescription: plan.shortDescription ?? "",
    status: plan.status,
    sortOrder: String(plan.sortOrder),
    highlighted: plan.highlighted,
    monthlyPriceBrl: String(plan.monthlyPriceBrl),
    firstPurchaseDiscountPercent: String(plan.firstPurchaseDiscountPercent ?? 0),
    annualDiscountPercent: String(plan.annualDiscountPercent ?? 0),
    billingCycle: plan.billingCycle,
    billingInterval: plan.billingInterval,
    accessDurationDays: String(plan.accessDurationDays ?? 30),
    includedCredits: String(plan.includedCredits),
    overageCreditPriceBrl: String(plan.overageCreditPriceBrl),
    autoRechargeMinCredits: String(plan.autoRechargeMinCredits),
    overageLimitCredits: String(plan.overageLimitCredits),
    trialDays: String(plan.trialDays),
    agentLimit: plan.agentLimit === null ? "" : String(plan.agentLimit),
    whatsappInstanceLimit: plan.whatsappInstanceLimit === null ? "" : String(plan.whatsappInstanceLimit),
    userLimit: plan.userLimit === null ? "" : String(plan.userLimit),
    storageLimitMb: bytesToMbInput(plan.storageLimitBytes),
    storageFileLimit: String(plan.storageFileLimit),
    storageImageMaxMb: bytesToMbInput(plan.storageImageMaxBytes),
    storageVideoMaxMb: bytesToMbInput(plan.storageVideoMaxBytes),
    storageFileMaxMb: bytesToMbInput(plan.storageFileMaxBytes),
    moduleCodes: plan.moduleCodes,
    customModuleCode: "",
    mercadoPagoPreapprovalPlanId: plan.mercadoPagoPreapprovalPlanId ?? "",
  };
}

function buildPayload(draft: PlanDraft) {
  return {
    planId: draft.planId || undefined,
    planCode: normalizeCode(draft.planCode),
    name: draft.name.trim(),
    shortDescription: draft.shortDescription.trim(),
    status: draft.status,
    sortOrder: Number(draft.sortOrder || 100),
    highlighted: draft.highlighted,
    monthlyPriceBrl: Number(draft.monthlyPriceBrl || 0),
    firstPurchaseDiscountPercent: Number(draft.firstPurchaseDiscountPercent || 0),
    annualDiscountPercent: Number(draft.annualDiscountPercent || 0),
    billingCycle: draft.billingCycle,
    billingInterval: draft.billingInterval,
    accessDurationDays: draft.billingCycle === "one_time" ? Number(draft.accessDurationDays) : null,
    includedCredits: Number(draft.includedCredits || 0),
    overageCreditPriceBrl: Number(draft.overageCreditPriceBrl || 0),
    autoRechargeMinCredits: Number(draft.autoRechargeMinCredits || 0),
    overageLimitCredits: Number(draft.overageLimitCredits || 0),
    trialDays: Number(draft.trialDays || 0),
    agentLimit: draft.agentLimit === "" ? null : Number(draft.agentLimit),
    whatsappInstanceLimit: draft.whatsappInstanceLimit === "" ? null : Number(draft.whatsappInstanceLimit),
    userLimit: draft.userLimit === "" ? null : Number(draft.userLimit),
    storageLimitBytes: mbToBytes(draft.storageLimitMb),
    storageFileLimit: Number(draft.storageFileLimit || 0),
    storageImageMaxBytes: mbToBytes(draft.storageImageMaxMb),
    storageVideoMaxBytes: mbToBytes(draft.storageVideoMaxMb),
    storageFileMaxBytes: mbToBytes(draft.storageFileMaxMb),
    moduleCodes: draft.moduleCodes,
    mercadoPagoPreapprovalPlanId: draft.mercadoPagoPreapprovalPlanId.trim(),
  };
}

function buildMetrics(plans: BillingPlan[]) {
  const activePlans = plans.filter((plan) => plan.status === "active");
  const averageOveragePrice = activePlans.length > 0
    ? activePlans.reduce((total, plan) => total + plan.overageCreditPriceBrl, 0) / activePlans.length
    : 0;
  const targetProviderCost = activePlans.reduce((total, plan) => {
    const economics = calculatePlanCreditEconomics({
      monthlyPriceBrl: plan.monthlyPriceBrl,
      includedCredits: plan.includedCredits,
    });

    return total + economics.includedCreditTargetCostBrl;
  }, 0);

  return {
    total: plans.length,
    active: activePlans.length,
    activeRevenue: activePlans.reduce((total, plan) => total + plan.monthlyPriceBrl, 0),
    includedCredits: activePlans.reduce((total, plan) => total + plan.includedCredits, 0),
    includedStorageBytes: activePlans.reduce((total, plan) => total + plan.storageLimitBytes, 0),
    averageOveragePrice,
    maxTrialDays: plans.reduce((max, plan) => Math.max(max, plan.trialDays), 0),
    targetProviderCost,
  };
}

function buildModuleOptions(plans: BillingPlan[], extraCodes: string[]) {
  const map = new Map(DEFAULT_MODULES.map((module) => [module.code, module]));

  for (const plan of plans) {
    for (const code of plan.moduleCodes) {
      if (!map.has(code)) {
        map.set(code, { code, label: code });
      }
    }
  }

  for (const code of extraCodes) {
    if (!map.has(code)) {
      map.set(code, { code, label: code });
    }
  }

  return Array.from(map.values());
}

function upsertPlan(plans: BillingPlan[], plan: BillingPlan) {
  const exists = plans.some((item) => item.id === plan.id);
  const next = exists ? plans.map((item) => (item.id === plan.id ? plan : item)) : [...plans, plan];

  return next.sort((left, right) => left.sortOrder - right.sortOrder || left.monthlyPriceBrl - right.monthlyPriceBrl);
}

function upsertPlans(plans: BillingPlan[], incomingPlans: BillingPlan[]) {
  const incomingCodes = new Set(incomingPlans.map((plan) => plan.planCode));
  const incomingIds = new Set(incomingPlans.map((plan) => plan.id));
  const next = [
    ...plans.filter((plan) => !incomingIds.has(plan.id) && !incomingCodes.has(plan.planCode)),
    ...incomingPlans,
  ];

  return next.sort((left, right) => left.sortOrder - right.sortOrder || left.monthlyPriceBrl - right.monthlyPriceBrl);
}

function normalizeCode(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "-");
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatCredits(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
}

function formatStorageBytes(value: number) {
  const bytes = Math.max(0, Number.isFinite(value) ? value : 0);
  const units = ["B", "KB", "MB", "GB", "TB"];
  let nextValue = bytes;
  let unitIndex = 0;

  while (nextValue >= 1024 && unitIndex < units.length - 1) {
    nextValue /= 1024;
    unitIndex += 1;
  }

  const maximumFractionDigits = nextValue >= 10 || unitIndex === 0 ? 0 : 1;
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits }).format(nextValue)} ${units[unitIndex]}`;
}

function bytesToMbInput(value: number) {
  const mb = Math.round((value / (1024 * 1024)) * 100) / 100;
  return Number.isFinite(mb) && mb > 0 ? String(mb) : "0";
}

function mbToBytes(value: string) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 1024 * 1024) : 0;
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}
