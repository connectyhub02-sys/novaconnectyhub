import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Package } from "lucide-react";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { createServiceClient } from "@/lib/supabase/service";
import { listStorefrontProducts, storefrontPurchaseHref, type StorefrontProduct } from "@/lib/platform-products-storefront";

export const dynamic = "force-dynamic";
export const metadata = { title: "Produtos ConnectyHub | ConnectyHub" };

/** Products the head office sells to its users. Affiliation products stay in Afiliados. */
export default async function ConnectyHubProductsPage() {
  const workspace = await getOperationWorkspace({ allowRestricted: true });
  if (!workspace) redirect("/login?next=/dashboard/produtos-connectyhub");
  const products: StorefrontProduct[] | null = await listStorefrontProducts(createServiceClient()).catch(() => null);
  return <ConnectyShell mode="client" activeHref="/dashboard/produtos-connectyhub" isPlatformAdmin={workspace.profile.isPlatformAdmin}
    userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined}
    workspaceName={workspace.organization?.name ?? workspace.profile.companyName ?? "Workspace"}>
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <div><p className="text-sm font-medium text-blue-700">Vendas</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Produtos ConnectyHub</h1>
        <p className="mt-1 text-sm text-slate-500">Cursos, métodos, eventos e serviços da ConnectyHub para a sua empresa. O que você comprar fica em Minhas compras.</p></div>
      {!products ? <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">Não foi possível consultar os produtos agora. Tente novamente em instantes.</p>
      : products.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.map(p =>
        <Link key={p.id} href={storefrontPurchaseHref(p.id)} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm hover:border-blue-400">
          {p.image ? <img src={p.image} alt="" className="aspect-video w-full object-cover" loading="lazy" /> : <div className="grid aspect-video place-items-center bg-blue-50"><Package className="h-10 w-10 text-blue-600" /></div>}
          <div className="flex flex-1 flex-col gap-2 p-4">
            <h2 className="font-semibold">{p.name}{p.featured ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Destaque</span> : null}</h2>
            {p.description ? <p className="line-clamp-3 text-sm text-slate-600">{p.description}</p> : null}
            <div className="mt-auto flex items-center justify-between pt-2">
              <b>{p.price ? p.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "Consultar"}</b>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-blue-700">{p.recurring ? "Assinar" : "Comprar"} <ArrowRight size={15} /></span>
            </div>
          </div>
        </Link>)}</div>
      : <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center"><Package className="mx-auto mb-3 text-blue-600" /><p>Nenhum produto disponível no momento.</p>
        <p className="mt-2 text-sm text-slate-500">Novos cursos, métodos e eventos aparecem aqui assim que forem lançados.</p></div>}
    </div>
  </ConnectyShell>;
}
