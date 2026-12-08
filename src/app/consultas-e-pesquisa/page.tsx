import type { Metadata } from "next";
import Link from "next/link";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import { JsonLd } from "@/components/seo/json-ld";
import { buildCanonicalUrl } from "@/lib/seo/site";
import { INTELLIGENCE_PLANS, INTELLIGENCE_SERVICES } from "@/lib/intelligence/catalog";
import { Bot, CheckCircle2, Code2, FileSpreadsheet, SearchCheck, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Consultas e Pesquisa | ConnectyHub Intelligence",
  description:
    "Validações de documentos, dados cadastrais, pesquisa web e API de consultas em uma carteira separada, sem precisar contratar agentes ou CRM.",
  alternates: {
    canonical: buildCanonicalUrl("/consultas-e-pesquisa"),
  },
};

export default function ConsultasEPesquisaPage() {
  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <PublicSiteHeader active="intelligence" />
      <JsonLd
        id="intelligence-software-jsonld"
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "ConnectyHub Intelligence — Consultas e Pesquisa",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          url: buildCanonicalUrl("/consultas-e-pesquisa"),
        }}
      />

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <section className="rounded-3xl border border-emerald-500/20 bg-zinc-950/90 p-8 sm:p-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <SearchCheck className="h-3.5 w-3.5" />
            ConnectyHub Intelligence
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Consultas e Pesquisa para operação manual, API e agentes
          </h1>
          <p className="mt-4 max-w-3xl text-base text-zinc-300 sm:text-lg">
            Valide CPF, CNPJ numérico ou alfanumérico, telefone, e-mail e CEP, processe listas CSV/XLSX,
            integre via API REST ou habilite verificações automáticas nos seus agentes com{" "}
            <strong className="text-white">Créditos de Consulta</strong> separados do saldo de IA.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/contratar/consultas"
              className="inline-flex items-center justify-center rounded-full bg-emerald-400 px-6 py-3 text-sm font-bold text-black transition hover:bg-emerald-300"
            >
              Conhecer pacotes de consulta
            </Link>
            <Link
              href="/login?next=/dashboard/consultas"
              className="inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40"
            >
              Já tenho conta
            </Link>
            <Link
              href="/docs/api#consultas"
              className="inline-flex items-center justify-center rounded-full border border-zinc-700 px-6 py-3 text-sm font-medium text-zinc-200 transition hover:border-zinc-500"
            >
              Documentação da API
            </Link>
          </div>
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
            <FileSpreadsheet className="h-6 w-6 text-emerald-400" />
            <h2 className="mt-4 text-lg font-semibold text-white">Uso manual sem programador</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Execute consultas unitárias ou importe planilhas CSV/XLSX direto no painel, com orçamento prévio e exportação protegida.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
            <Code2 className="h-6 w-6 text-emerald-400" />
            <h2 className="mt-4 text-lg font-semibold text-white">Integração via API</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Endpoints REST em <code className="text-emerald-300">/api/v1/intelligence</code> com chaves por escopo, idempotência e OpenAPI.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
            <Bot className="h-6 w-6 text-emerald-400" />
            <h2 className="mt-4 text-lg font-semibold text-white">Verificações nos agentes</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Opcional na qualificação: o agente coleta apenas o que falta, respeita teto por lead e pausa só a consulta se faltar saldo.
            </p>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold text-white">Catálogo de serviços e tarifas propostas</h2>
          <p className="mt-2 text-sm text-zinc-400">
            1 Crédito de Consulta = R$ 0,01. Valores abaixo em modo sandbox/proposta comercial.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INTELLIGENCE_SERVICES.map((svc) => (
              <div key={svc.code} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-emerald-400">{svc.code}</span>
                  <span className="rounded-full border border-zinc-700 px-2.5 py-0.5 text-[11px] text-zinc-300">
                    {svc.status === "available"
                      ? "Disponível"
                      : svc.status === "requires_enablement"
                        ? "Requer habilitação"
                        : "Em integração"}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-white">{svc.name}</h3>
                <p className="mt-1 text-xs text-zinc-400">{svc.description}</p>
                <div className="mt-4 flex items-baseline justify-between border-t border-zinc-800 pt-3 text-sm">
                  <span className="font-semibold text-white">{svc.baseCredits} créditos</span>
                  <span className="text-zinc-400">R$ {svc.basePriceBrl.toFixed(2).replace(".", ",")} / {svc.unitLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold text-white">Planos de Créditos de Consulta (proposta)</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INTELLIGENCE_PLANS.map((plan) => (
              <div key={plan.code} className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
                <div>
                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  <p className="mt-2 text-2xl font-bold text-emerald-400">
                    R$ {plan.priceBrl}
                    <span className="text-xs font-normal text-zinc-400">
                      {plan.billingCycle === "recurring" ? "/mês" : " único"}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-zinc-300">{plan.credits.toLocaleString("pt-BR")} créditos</p>
                  {plan.highlight && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {plan.highlight}
                    </p>
                  )}
                </div>
                <Link
                  href={`/contratar/consultas?plan=${plan.code}`}
                  className="mt-6 inline-flex items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  Selecionar {plan.name}
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-zinc-400" />
            Você pode contratar apenas Consultas e Pesquisa sem precisar de plano de agente, CRM ou WhatsApp.
          </p>
        </section>
      </main>
    </div>
  );
}
