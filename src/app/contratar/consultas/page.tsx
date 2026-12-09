import type { Metadata } from "next";
import Link from "next/link";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import {getConsultationPlans} from "@/lib/intelligence/commercial";
import {redirect} from "next/navigation";
import {INTELLIGENCE_SERVICES} from "@/lib/intelligence/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contratar Consultas e Pesquisa | ConnectyHub",
  robots: { index: false, follow: false },
};

export default async function ContratarConsultasPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const params = await searchParams;
  const plans=await getConsultationPlans();if(!plans.length)redirect("/dashboard/consultas");
  const selectedPlan =
    plans.find((p) => p.code === params.plan) ?? plans[0];
  const nextTarget = `/dashboard/consultas?checkout=${selectedPlan.code}`;

  return (
    <div className="min-h-screen bg-[#070b14] text-zinc-100">
      <PublicSiteHeader active="intelligence" />
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-8">
          <p className="text-xs font-mono uppercase tracking-wider text-blue-400">
            Etapa 1 de 3 · Seleção de pacote
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white">
            Contratar {selectedPlan.name} — Consultas e Pesquisa
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Sua seleção será preservada durante o cadastro ou login. Você está contratando somente Créditos de Consulta. Não é necessário contratar um plano de agentes.
          </p>

          <div className="mt-6 rounded-2xl border border-blue-500/30 bg-blue-500/5 p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-base font-semibold text-white">{selectedPlan.name}</span>
              <span className="text-xl font-bold text-blue-400">
                R$ {selectedPlan.priceBrl}
                {selectedPlan.billingCycle === "recurring" ? "/mês" : ""}
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-300">
              {selectedPlan.credits.toLocaleString("pt-BR")} Créditos de Consulta
              {selectedPlan.discountPercent > 0
                ? ` · ${selectedPlan.discountPercent}% de desconto em serviços elegíveis`
                : ""}
            </p>
          </div>

          <p className="mt-4 text-sm text-zinc-400">Serviços incluídos: {selectedPlan.serviceCodes.map(code=>INTELLIGENCE_SERVICES.find(s=>s.code===code)?.name??code).join(", ")}. Confira a descrição de cada serviço no catálogo antes de contratar.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {plans.map((plan) => (
              <Link
                key={plan.code}
                href={`/contratar/consultas?plan=${plan.code}`}
                className={`rounded-xl border p-3 text-sm transition ${
                  plan.code === selectedPlan.code
                    ? "border-blue-400 bg-blue-500/10 text-white"
                    : "border-zinc-800 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                <div className="font-semibold">{plan.name}</div>
                <div className="text-xs">
                  R$ {plan.priceBrl} · {plan.credits.toLocaleString("pt-BR")} créditos
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={`/contratar/consultas/conta?plan=${selectedPlan.code}`}
              className="inline-flex items-center justify-center rounded-full bg-blue-400 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-300"
            >
              Criar conta e continuar
            </Link>
            <Link
              href={`/login?next=${encodeURIComponent(nextTarget)}`}
              className="inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40"
            >
              Já tenho conta
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
