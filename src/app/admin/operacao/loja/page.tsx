import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3, ExternalLink, FileText, Globe, Search, ShoppingBag, Sparkles } from "lucide-react";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { solutionPages } from "@/lib/seo/solution-pages";
import { listStorefrontProducts } from "@/lib/platform-products-storefront";
import { createServiceClient } from "@/lib/supabase/service";
import { selectedOperationUnit } from "@/lib/admin/operation-units";
import UnitStorePage from "@/app/dashboard/loja/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Site e páginas | ConnectyHub" };

const SITE = "https://www.connectyhub.com.br";
const main = [
  ["/", "Página inicial", "Apresentação, loja e planos"],
  ["/solucoes", "Soluções", "Índice das páginas de solução"],
  ["/solucoes-personalizadas", "Soluções personalizadas", "Projetos sob medida"],
  ["/consultas-e-pesquisa", "Consultas e pesquisa", "Serviço de consultas"],
  ["/cadastro", "Cadastro", "Criação de conta"],
  ["/contato", "Contato", "Fale com a ConnectyHub"],
] as const;
const legal = [["/privacidade", "Privacidade"], ["/termos", "Termos de uso"], ["/exclusao-de-dados", "Exclusão de dados"]] as const;

function Row({ path, title, note }: { path: string; title: string; note?: string }) {
  return <li className="flex items-center gap-3 px-4 py-2.5">
    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{title}</p>
      <p className="truncate text-xs text-slate-500">connectyhub.com.br{path === "/" ? "" : path}{note ? " · " + note : ""}</p></div>
    <a href={SITE + path} target="_blank" rel="noreferrer" aria-label={`Abrir ${title}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"><ExternalLink size={16}/></a>
  </li>;
}

export default async function SitePagesPage() {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  // A ConnectyHub company (Mentoria and others) has its own store page; the head office has the site.
  if (!(await selectedOperationUnit()).head) return <UnitStorePage />;
  const products = await listStorefrontProducts(createServiceClient(), 50).catch(() => []);
  return <div className="mx-auto max-w-5xl space-y-5 text-slate-900">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-semibold text-blue-700">Site institucional</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Site e páginas</h1>
        <p className="mt-1 text-sm text-slate-600">As páginas públicas de connectyhub.com.br. A loja da página inicial mostra os Produtos ConnectyHub marcados para venda.</p></div>
      <a href={SITE} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-medium text-white"><Globe size={16}/>Abrir o site</a>
    </header>
    <section className="grid gap-3 sm:grid-cols-3">
      {[[ "/admin/produtos-connectyhub", ShoppingBag, "Loja do site", `${products.length} ${products.length === 1 ? "produto à venda" : "produtos à venda"}`],
        ["/admin/analytics", BarChart3, "Visitas", "Acessos e páginas mais vistas"],
        ["/admin/seo", Search, "Busca orgânica", "Google, Bing e indexação"]].map(([href, Icon, title, note]) => {
        const I = Icon as typeof Globe;
        return <Link key={href as string} href={href as string} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-blue-300">
          <span className="rounded-lg bg-slate-100 p-2 text-slate-700"><I size={17}/></span>
          <span><span className="block text-sm font-semibold">{title as string}</span><span className="text-xs text-slate-500">{note as string}</span></span></Link>;
      })}
    </section>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-slate-200 bg-white">
        <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold"><Globe size={16}/>Páginas principais</h2>
        <ul className="divide-y divide-slate-100">{main.map(([p, t, n]) => <Row key={p} path={p} title={t} note={n}/>)}</ul>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white">
        <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold"><Sparkles size={16}/>Páginas de solução · {solutionPages.length}</h2>
        <ul className="max-h-96 divide-y divide-slate-100 overflow-auto">{solutionPages.map(s => <Row key={s.slug} path={`/solucoes/${s.slug}`} title={s.title}/>)}</ul>
      </section>
    </div>
    <section className="rounded-xl border border-slate-200 bg-white">
      <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold"><FileText size={16}/>Páginas legais</h2>
      <ul className="grid divide-slate-100 sm:grid-cols-3">{legal.map(([p, t]) => <Row key={p} path={p} title={t}/>)}</ul>
    </section>
    <p className="text-xs text-slate-500">O conteúdo do site é mantido no código da plataforma. Peça ao Max para revisar textos e páginas novas.</p>
  </div>;
}
