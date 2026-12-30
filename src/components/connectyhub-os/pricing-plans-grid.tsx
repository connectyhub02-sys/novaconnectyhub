"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Code2, FileImage, FileVideo, Files, HardDrive, Layers3, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { InfinityLoader } from "./infinity-loader";
import type { PublicPricingPlan, PublicPricingStorageSummary } from "@/lib/billing/public-pricing";

const G = "#00ff88";

type PricingPlan = PublicPricingPlan;

export function PricingPlansGrid({ initialPlans = [], liveCatalog = true }: { initialPlans?: PricingPlan[]; liveCatalog?: boolean }) {
  const [catalogPlans, setCatalogPlans] = useState<PricingPlan[]>(() => normalizePricingPlans(initialPlans));
  const [catalogLoading, setCatalogLoading] = useState(liveCatalog && initialPlans.length === 0);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const visiblePlans = catalogPlans;
  useEffect(() => {
    if (!liveCatalog) return;

    let ignore = false;
    fetch("/api/billing/plans", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => null) as { plans?: PricingPlan[] } | null;

        if (!response.ok || !data?.plans) {
          throw new Error("Nao foi possivel carregar planos.");
        }

        if (!ignore) {
          const nextPlans = normalizePricingPlans(data.plans);
          setCatalogPlans(nextPlans);
          setCatalogFailed(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setCatalogFailed(true);
        }
      })
      .finally(() => {
        if (!ignore) {
          setCatalogLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [liveCatalog]);

  return (
    <>
      <div className="pricing-comparison">
      <div className="pricing-plans-grid">
        {visiblePlans.length === 0 && catalogLoading ? (
          <PricingPlanSkeleton />
        ) : visiblePlans.length === 0 ? (
          <PricingPlansEmptyState />
        ) : visiblePlans.map((plan) => (
            <div
              key={plan.code}
              className={
                plan.trial
                  ? "pricing-card pricing-card-trial"
                  : plan.popular
                    ? "pricing-card pricing-card-popular"
                    : plan.premium
                      ? "pricing-card pricing-card-premium"
                      : "pricing-card"
              }
            >
              {plan.trial ? <span className="trial-badge">7 dias gratis</span> : null}
              {plan.popular ? <span className="popular-badge">Mais popular</span> : null}
              {plan.premium ? <span className="premium-badge">Mais completo</span> : null}
              <h3>{plan.name}</h3>
              <strong>{plan.price}<small>{plan.period}</small></strong>
              {plan.firstPurchasePrice ? <p className="mt-3 rounded-xl border border-emerald-300/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">Primeira compra: <b>{plan.firstPurchasePrice}</b> ({plan.firstPurchaseDiscountPercent}% de desconto). Depois, {plan.price}{plan.period}. Válido uma vez por conta, para a primeira contratação paga de um plano.</p> : null}
              {Boolean(plan.annualDiscountPercent) ? <p className="mt-2 text-xs text-emerald-200">Preço anual com {plan.annualDiscountPercent}% de desconto. Pagamento do ano de uma vez; renovações anuais pelo valor contratado.</p> : null}
              <p className="mt-3 font-mono text-xs text-zinc-400">{plan.description}</p>
              <p className="mt-1 text-xs italic" style={{ color: `${G}99` }}>{plan.tagline}</p>
              {plan.storage ? <PlanStorageSummary storage={plan.storage} /> : null}
              <ul>
                {plan.included.map((item) => <li key={item}>{item}</li>)}
                {plan.locked.map((item) => <li key={item} className="plan-locked">{item}</li>)}
              </ul>
              <a href={`/iniciar?plan=${plan.code}`}>{plan.cta}</a>
            </div>
        ))}
        <PersonalizedPlanCard />
      </div>
      </div>

      <p className="mt-6 text-center text-xs leading-6 text-slate-300">O plano inclui publicações nas redes autorizadas. Recargas de IA e voz, consultas em reais, mensagens oficiais tarifadas, anúncios e taxas de pagamento são cobrados à parte.</p>

      {catalogFailed && catalogPlans.length === 0 ? (
        <p className="mt-3 text-center font-mono text-[11px] text-amber-200">
          Não foi possível consultar os preços atuais. Atualize a página para tentar de novo.
        </p>
      ) : null}
    </>
  );
}

function PersonalizedPlanCard() {
  return (
    <article className="pricing-card pricing-card-custom" aria-labelledby="custom-plan-title">
      <span className="custom-plan-badge">Feito para você</span>
      <h3 id="custom-plan-title">Personalizado</h3>
      <div className="custom-plan-promise">Sua ideia.<br/><span>Seu software.</span></div>
      <p className="custom-plan-description">Uma solução desenvolvida para o seu negócio, da primeira ideia à evolução.</p>
      <div className="custom-plan-preview" aria-hidden="true">
        <div className="custom-plan-preview-bar"><span/><span/><span/><Code2 size={16}/></div>
        <div className="custom-plan-preview-body"><Layers3 size={28}/><span>Seu próximo<br/>grande projeto</span><Sparkles size={18}/></div>
        <div className="custom-plan-preview-flow"><span>Ideia</span><ArrowRight size={12}/><span>Software</span><ArrowRight size={12}/><span>Evolução</span></div>
      </div>
      <ul>
        <li>Plataforma com a sua identidade</li>
        <li>Recursos definidos para o seu projeto</li>
        <li>Integrações com os seus sistemas</li>
        <li>WhatsApp, automações e inteligência artificial</li>
        <li>Experiência para celular e computador</li>
        <li>Desenvolvimento, implantação e evolução</li>
      </ul>
      <p className="custom-plan-invitation">Sua próxima grande ideia pode se tornar o software da sua empresa.</p>
      <Link className="custom-plan-action" href="/solucoes-personalizadas" aria-label="Saiba mais sobre o plano personalizado">Saiba mais <ArrowRight size={16}/></Link>
    </article>
  );
}

function PricingPlanSkeleton() {
  return (
    <div className="pricing-card col-span-full flex min-h-[320px] items-center justify-center">
      <InfinityLoader
        label="Carregando planos..."
        description="Preparando catalogo, limites e valores disponiveis."
        size="md"
      />
    </div>
  );
}

function PricingPlansEmptyState() {
  return (
    <div className="pricing-card col-span-full flex min-h-[320px] items-center justify-center text-center">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyan-200/70">Planos</p>
        <p className="mt-3 text-sm text-white/70">Nenhum plano ativo disponivel no momento.</p>
      </div>
    </div>
  );
}

function PlanStorageSummary({ storage }: { storage: PublicPricingStorageSummary }) {
  const details = [
    storage.fileLimitLabel ? { icon: Files, label: storage.fileLimitLabel } : null,
    storage.imageMaxLabel ? { icon: FileImage, label: storage.imageMaxLabel } : null,
    storage.videoMaxLabel ? { icon: FileVideo, label: storage.videoMaxLabel } : null,
    storage.fileMaxLabel ? { icon: HardDrive, label: storage.fileMaxLabel } : null,
  ].filter((item): item is { icon: LucideIcon; label: string } => Boolean(item));

  return (
    <div className="mt-4 rounded-[8px] border border-cyan-300/18 bg-cyan-300/[0.045] p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] font-black uppercase tracking-[0.2em] text-cyan-200/80">
          Armazenamento
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2 py-1 font-mono text-[11px] font-black uppercase tracking-wide text-emerald-100">
          <HardDrive className="h-3.5 w-3.5" />
          {storage.limitLabel}
        </span>
      </div>
      {details.length > 0 ? (
        <div className="mt-3 grid gap-1.5">
          {details.map((detail) => {
            const Icon = detail.icon;

            return (
              <span
                key={detail.label}
                className="inline-flex min-h-7 items-center gap-2 rounded-[6px] border border-white/10 bg-slate-950/45 px-2 font-mono text-[11px] font-semibold leading-4 text-slate-300"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-cyan-200/75" />
                <span className="min-w-0 truncate">{detail.label}</span>
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function normalizePricingPlans(plans: PricingPlan[]) {
  return plans
    .filter((plan) => plan.code && plan.name)
    .map((plan) => ({
      ...plan,
      code: plan.code.trim().toLowerCase(),
      included: Array.isArray(plan.included) ? plan.included : [],
      locked: Array.isArray(plan.locked) ? plan.locked : [],
      storage: normalizeStorageSummary(plan.storage),
    }));
}

function normalizeStorageSummary(storage: PricingPlan["storage"]): PublicPricingStorageSummary | null {
  if (!storage || typeof storage.limitLabel !== "string") {
    return null;
  }

  return {
    limitLabel: storage.limitLabel,
    fileLimitLabel: typeof storage.fileLimitLabel === "string" ? storage.fileLimitLabel : null,
    imageMaxLabel: typeof storage.imageMaxLabel === "string" ? storage.imageMaxLabel : null,
    videoMaxLabel: typeof storage.videoMaxLabel === "string" ? storage.videoMaxLabel : null,
    fileMaxLabel: typeof storage.fileMaxLabel === "string" ? storage.fileMaxLabel : null,
  };
}
