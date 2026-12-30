"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Building2, Coins, ExternalLink, HardDrive, History as HistoryIcon, MapPin, Receipt, type LucideIcon } from "lucide-react";
import type { PublicPricingPlan } from "@/lib/billing/public-pricing";
import { iconTones, type IconTone } from "@/lib/ui/icon-tones";
import {
  AccountCard, AccountPage, AccountWaiting, Chip, creditsText, currentSubscription, dateText, Empty, InkCard, Meter, money, planStatus, planText, useAccount, type ChipTone,
} from "./account-kit";
import type { AccountData } from "./account-types";
import { BillingAddressEditor } from "./billing-address-editor";
import { BillingPaymentMethods } from "./billing-payment-methods";
import { PanelTabs, readPanelTabParam, writePanelTabParams } from "./panel-tabs";
import { PlanComparison, type OpenPlanBill } from "./plan-comparison";

export type PlanLimits = { agents: number; agentLimit: number | null; companies: number; companyLimit: number | null; storageUsedBytes: number; storageLimitBytes: number };
type Tab = "faturas" | "pagamento" | "trocar" | "historico";
type Payment = AccountData["payments"][number];

export function PlanBillingConsole({ plans, currentPlanCode, planName, bill, limits, internal = false, custom = false, preferPlans = false, children }: {
  plans: PublicPricingPlan[]; currentPlanCode: string | null; planName: string | null; bill: OpenPlanBill | null; limits: PlanLimits | null;
  internal?: boolean; custom?: boolean; preferPlans?: boolean; children?: ReactNode;
}) {
  const { account, error, refreshing, reload } = useAccount();
  const canChange = !internal && !custom;
  const [tab, setTab] = useState<Tab>(preferPlans && canChange ? "trocar" : "faturas");
  useEffect(() => {
    // The address is only known in the browser: ?aba= and the older #metodos-pagamento links.
    const timer = window.setTimeout(() => {
      const wanted = window.location.hash === "#metodos-pagamento" ? "pagamento" : readPanelTabParam("aba");
      if (wanted === "faturas" || wanted === "pagamento" || wanted === "historico" || (wanted === "trocar" && canChange)) setTab(wanted);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [canChange]);
  const open = (next: Tab) => { setTab(next); writePanelTabParams({ aba: next }); };
  const manager = ["owner", "admin"].includes(account?.organization?.role ?? "");

  return (
    <AccountPage title="Plano e faturas" description="O que você contratou, quanto já usou e o que há para pagar.">
      {bill ? <BillNotice bill={bill} contracted={custom} /> : null}
      {!account ? <AccountWaiting error={error} refreshing={refreshing} onRetry={() => void reload()} /> : <>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-5">
          <PlanCard account={account} name={planName} canChange={canChange} onChange={() => open("trocar")} />
          <UsageCard account={account} limits={limits} />
        </div>
        {children}
        <PanelTabs label="Plano e faturas" value={tab} onChange={open} items={[
          { id: "faturas", label: "Faturas" },
          { id: "pagamento", label: "Cartão e dados da nota", shortLabel: "Cartão e nota", icon: MapPin },
          { id: "trocar", label: currentPlanCode && currentPlanCode !== "trial" ? "Trocar de plano" : "Escolher um plano", hidden: !canChange },
          { id: "historico", label: "Histórico do plano", shortLabel: "Histórico", icon: HistoryIcon },
        ]} />
        {tab === "faturas" ? <Payments payments={account.payments} /> : null}
        {tab === "pagamento" ? <div className="space-y-4">
          <BillingPaymentMethods subscriptions={account.subscriptions} />
          {manager ? <AccountCard title="Dados da nota fiscal" description="Responsável e endereço usados nas cobranças." icon={MapPin} tone="logistica" className="[&>section]:mt-0 [&>section]:border-0 [&>section]:pt-0"><BillingAddressEditor /></AccountCard> : null}
        </div> : null}
        {tab === "trocar" && canChange ? <PlanComparison plans={plans} currentPlanCode={currentPlanCode} bill={bill} /> : null}
        {tab === "historico" ? <History account={account} /> : null}
      </>}
    </AccountPage>
  );
}

function BillNotice({ bill, contracted }: { bill: OpenPlanBill; contracted: boolean }) {
  const calm = bill.inGoodStanding || contracted;
  const title = calm ? "Próxima mensalidade disponível" : bill.renewal ? "Regularize seu plano" : "Falta pagar o plano escolhido";
  const text = calm ? "Seu plano está em dia. Você pode adiantar a próxima mensalidade." : bill.renewal ? "Pague a mensalidade para os agentes voltarem a trabalhar." : "O plano é liberado assim que o pagamento for confirmado.";
  return (
    <section className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border p-4 sm:px-5 ${calm ? "border-slate-200 bg-white" : "border-amber-200 bg-amber-50"}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: calm ? iconTones.conversa.soft : "#fef3c7", color: calm ? iconTones.conversa.color : "#b45309" }}><Receipt className="size-[18px]" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="text-sm font-semibold">{title}: {bill.planName}, {money(bill.amountBrl)}</h2>
        <p className="text-sm leading-5 text-slate-600">{text}</p>
      </div>
      <Link href={bill.checkoutUrl} className={`ch-mini ${calm ? "" : "ch-mini-primary"}`}>{calm ? "Adiantar pagamento" : "Pagar agora"}<ArrowRight className="size-3.5" aria-hidden="true" /></Link>
    </section>
  );
}

function PlanCard({ account, name, canChange, onChange }: { account: AccountData; name: string | null; canChange: boolean; onChange: () => void }) {
  const subscription = currentSubscription(account), status = planStatus(account), access = account.billingAccess;
  const trial = access.state.startsWith("trial"), end = trial ? access.trialEndsAt : subscription?.nextBillingAt ?? subscription?.currentPeriodEnd ?? null;
  return (
    <InkCard className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <p className="ch-ink-muted text-xs">Seu plano</p>
        <Chip tone={status.tone}>{status.label}</Chip>
      </div>
      <p className="mt-1 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{name ?? subscription?.planName ?? planText(account.organization?.planCode)}</p>
      {subscription && subscription.monthlyPriceBrl > 0 ? <p className="mt-1 text-sm"><span className="font-semibold tabular-nums">{money(subscription.monthlyPriceBrl)}</span> <span className="ch-ink-muted">por mês</span></p> : null}
      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div><dt className="ch-ink-muted text-xs">Créditos por mês</dt><dd className="mt-0.5 font-medium tabular-nums">{creditsText(subscription?.includedCredits ?? access.includedCredits)}</dd></div>
        <div><dt className="ch-ink-muted text-xs">{trial ? "Teste até" : "Próximo vencimento"}</dt><dd className="mt-0.5 font-medium tabular-nums">{dateText(end, "Sem data")}</dd></div>
      </dl>
      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        {canChange ? <button type="button" className="ch-ink-button" onClick={onChange}>{subscription ? "Trocar de plano" : "Escolher um plano"}</button> : null}
        <Link href="/dashboard/creditos" className="ch-ink-button">Saldo e consumo</Link>
      </div>
    </InkCard>
  );
}

function UsageCard({ account, limits }: { account: AccountData; limits: PlanLimits | null }) {
  const available = Math.max(0, account.wallet.balanceCredits - account.wallet.reservedCredits), reference = account.usageSummary.referenceCredits ?? account.billingAccess.includedCredits;
  return (
    <AccountCard title="Uso do seu plano" description="Quanto você já ocupa de cada limite.">
      <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {limits ? <>
          <Usage icon={Bot} tone="aprendizado" label="Agentes" used={limits.agents} limit={limits.agentLimit} />
          <Usage icon={Building2} tone="identidade" label="Empresas" used={limits.companies} limit={limits.companyLimit} />
          <Usage icon={HardDrive} tone="midia" label="Arquivos" used={limits.storageUsedBytes} limit={limits.storageLimitBytes} format={bytes} />
        </> : null}
        <li className="min-w-0">
          <UsageTitle icon={Coins} tone="vendas" label="Créditos disponíveis" text={creditsText(available)} />
          <Meter value={reference > 0 ? available / reference * 100 : 0} tone={reference > 0 && available <= reference * 0.2 ? "amber" : "blue"} label="Créditos disponíveis" />
          <p className="mt-1.5 text-xs text-slate-500">{reference > 0 ? `De ${creditsText(reference)} na última recarga` : "Sem recarga registrada"}</p>
        </li>
      </ul>
    </AccountCard>
  );
}

function Usage({ icon, tone, label, used, limit, format = (value) => value.toLocaleString("pt-BR") }: { icon: LucideIcon; tone: IconTone; label: string; used: number; limit: number | null; format?: (value: number) => string }) {
  const percent = limit ? used / limit * 100 : 0, left = limit === null ? null : Math.max(0, limit - used);
  return (
    <li className="min-w-0">
      <UsageTitle icon={icon} tone={tone} label={label} text={limit === null ? format(used) : `${format(used)} de ${format(limit)}`} />
      <Meter value={percent} tone={percent >= 100 ? "rose" : percent >= 80 ? "amber" : "blue"} label={label} />
      <p className="mt-1.5 text-xs text-slate-500">{left === null ? "Sem limite" : left > 0 ? `${format(left)} livre${left === 1 || format === bytes ? "" : "s"}` : "Limite atingido"}</p>
    </li>
  );
}

function UsageTitle({ icon: Icon, tone, label, text }: { icon: LucideIcon; tone: IconTone; label: string; text: string }) {
  return (
    <p className="mb-2 flex items-center justify-between gap-3 text-sm">
      <span className="flex min-w-0 items-center gap-2 text-slate-600"><Icon className="size-4 shrink-0" style={{ color: iconTones[tone].color }} aria-hidden="true" /><span className="truncate">{label}</span></span>
      <span className="shrink-0 font-semibold tabular-nums text-slate-900">{text}</span>
    </p>
  );
}

export function bytes(value: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = Math.max(0, value), unit = 0;
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
  return `${amount.toLocaleString("pt-BR", { maximumFractionDigits: amount >= 10 || unit === 0 ? 0 : 1 })} ${units[unit]}`;
}

export function paymentStatus(status: string): { label: string; tone: ChipTone } {
  if (["approved", "paid"].includes(status)) return { label: "Pago", tone: "good" };
  if (["pending", "open", "draft"].includes(status)) return { label: "Em aberto", tone: "warn" };
  if (status === "in_process") return { label: "Em conferência", tone: "info" };
  if (["rejected", "failed"].includes(status)) return { label: "Recusado", tone: "bad" };
  if (status === "refunded") return { label: "Devolvido", tone: "plain" };
  if (["canceled", "cancelled", "void", "replaced_before_payment", "expired"].includes(status)) return { label: "Cancelado", tone: "plain" };
  return { label: "Em análise", tone: "plain" };
}

/** A subscription has one checkout, so only its latest open bill offers payment. */
export function payableIds(payments: Payment[]) {
  const seen = new Set<string>(), ids = new Set<string>();
  for (const payment of payments) {
    if (!payment.checkoutHref || !payment.subscriptionId || seen.has(payment.subscriptionId)) continue;
    seen.add(payment.subscriptionId);
    ids.add(payment.id);
  }
  return ids;
}

function Payments({ payments }: { payments: Payment[] }) {
  const [all, setAll] = useState(false);
  const payable = payableIds(payments), visible = all ? payments : payments.slice(0, 6);
  return (
    <AccountCard title="Faturas" description="Mensalidades, recargas e compras da sua conta." icon={Receipt} tone="vendas">
      {!payments.length ? <Empty>Nenhuma fatura até agora.</Empty> : (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {visible.map((payment) => {
            const status = paymentStatus(payment.status), paid = Boolean(payment.paidAt);
            return (
              <li key={payment.id} className="py-3.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate text-sm font-medium">{payment.planName ?? (payment.planCode ? `Plano ${planText(payment.planCode)}` : "Compra avulsa")}</p>
                    <p className="text-xs text-slate-500">{paid ? `Pago em ${dateText(payment.paidAt)}` : payment.invoiceDueAt ? `Vence em ${dateText(payment.invoiceDueAt)}` : `Criada em ${dateText(payment.createdAt)}`}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{money(payment.amountBrl)}</span>
                  <span className="sm:w-28 sm:text-right"><Chip tone={status.tone}>{status.label}</Chip></span>
                  <span className="flex flex-wrap gap-2 max-sm:w-full sm:min-w-56 sm:justify-end">
                    {payable.has(payment.id) ? <Link href={payment.checkoutHref!} className="ch-mini ch-mini-primary">Pagar</Link> : null}
                    {payment.receiptUrl ? <a href={payment.receiptUrl} target="_blank" rel="noreferrer" className="ch-mini">Comprovante<ExternalLink className="size-3.5" aria-hidden="true" /></a> : null}
                    {payment.invoiceHref ? <Link href={payment.invoiceHref} className="ch-mini">Ver fatura</Link> : null}
                  </span>
                </div>
                {payment.attemptNotice ? <p className="mt-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs leading-5 text-rose-900"><strong className="font-semibold">{payment.attemptNotice.message}</strong> {payment.attemptNotice.recommendation} Tentativa em {dateText(payment.attemptNotice.attemptedAt)}.</p> : null}
              </li>
            );
          })}
        </ul>
      )}
      {!all && payments.length > visible.length ? <button type="button" className="ch-mini mt-3" onClick={() => setAll(true)}>Mostrar todas ({payments.length})</button> : null}
    </AccountCard>
  );
}

const subscriptionStatus: Record<string, { label: string; tone: ChipTone }> = {
  active: { label: "Ativo", tone: "good" }, trial: { label: "Teste", tone: "info" }, trial_active: { label: "Teste", tone: "info" },
  past_due: { label: "Atrasado", tone: "bad" }, pending: { label: "Aguardando pagamento", tone: "warn" }, incomplete: { label: "Aguardando pagamento", tone: "warn" },
  in_process: { label: "Em conferência", tone: "info" }, expired: { label: "Encerrado", tone: "plain" },
};

function History({ account }: { account: AccountData }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
      <AccountCard title="Planos contratados">
        {!account.subscriptions.length ? <Empty>Nenhum plano contratado até agora.</Empty> : <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {account.subscriptions.map((item) => {
            const status = subscriptionStatus[item.status] ?? { label: "Encerrado", tone: "plain" as const };
            return <li key={item.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{item.planName}</p><p className="text-xs text-slate-500">{dateText(item.currentPeriodStart ?? item.createdAt)} até {dateText(item.currentPeriodEnd, "sem data")}</p></div>
              <div className="flex shrink-0 flex-col items-end gap-1"><span className="text-sm font-semibold tabular-nums">{money(item.monthlyPriceBrl)}</span><Chip tone={status.tone}>{status.label}</Chip></div>
            </li>;
          })}
        </ul>}
      </AccountCard>
      <AccountCard title="Créditos usados em cada mês">
        {!account.cycles.length ? <Empty>O primeiro mês ainda não começou.</Empty> : <ul className="space-y-5 border-t border-slate-100 pt-4">
          {account.cycles.map((cycle) => <li key={cycle.id}>
            <p className="mb-2 flex items-baseline justify-between gap-3 text-sm"><span className="text-slate-600">{dateText(cycle.cycleStart)} a {dateText(cycle.cycleEnd)}</span><span className="font-semibold tabular-nums">{creditsText(cycle.usedCredits)}<span className="font-normal text-slate-500"> de {creditsText(cycle.includedCredits)}</span></span></p>
            <Meter value={cycle.includedCredits > 0 ? cycle.usedCredits / cycle.includedCredits * 100 : 0} label="Créditos usados no mês" />
            {cycle.overageCredits > 0 ? <p className="mt-1.5 text-xs text-amber-700">{creditsText(cycle.overageCredits)} além do plano</p> : null}
          </li>)}
        </ul>}
      </AccountCard>
    </div>
  );
}
