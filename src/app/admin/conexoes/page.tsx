import Link from "next/link";
import { connection } from "next/server";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { socialAccess } from "@/lib/social/access";
import { socialAccountsOverview } from "@/lib/social/connections";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { SocialAccountsConsole } from "@/components/connectyhub-os/social-accounts-console";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { BingConnectionStatus } from "@/components/connectyhub-os/bing-connection-status";
import { SocialBrandMark } from "@/components/connectyhub-os/social-brand-marks";

export const metadata = { title: "Conexões da ConnectyHub", robots: { index: false, follow: false } };
export default async function ConnectionsPage({searchParams}:{searchParams:Promise<{connection?:string;integration?:string}>}) {
  await connection();
  const workspace = await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin || !workspace.organization) return <AccessDenied/>;
  const access = await socialAccess("admin");
  const [overview, google, params] = await Promise.all([
    socialAccountsOverview(access.client, access.organizationId, access.canManage),
    access.client.from("organization_integrations").select("status,external_account_label,last_sync_at").eq("organization_id",access.organizationId).eq("provider_id","google-growth").maybeSingle(),
    searchParams,
  ]);
  return <ConnectyShell mode="admin" activeHref="/admin/conexoes" isPlatformAdmin userLabel={workspace.profile.email ?? undefined}>
    <PageHeader title="Conexões" description="Contas e canais da operação própria da ConnectyHub."/>
    {params.integration === "google_connected" && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Google conectado. Confira a conta de anúncios e os relatórios.</p>}
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4"><SocialAccountsConsole cardsOnly overview={overview} shell="admin" companyId={access.organizationId} outcome={params.connection}/></div>
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-3"><SocialBrandMark brand="google"/><div><h2 className="font-semibold">Google</h2><p className="text-sm text-slate-600">{google.data?.status === "connected" ? "Conectado" : "Conectar conta"}</p></div></div>
        <p className="text-xs text-slate-600">Ads · Analytics · Search Console</p>
        <p className="mt-2 text-sm">{google.data?.external_account_label || "Escolha a conta Google responsável pela operação."}</p>
        <div className="mt-3 grid grid-cols-2 items-center gap-2 text-sm sm:flex sm:flex-wrap sm:gap-3">
          <a className="ch-btn ch-btn-primary" href={`/api/dashboard/integrations/google/connect?companyId=${access.organizationId}`}>{google.data?.status === "connected" ? "Reconectar Google" : "Conectar Google"}</a>
          <Link className="ch-btn ch-btn-secondary" href="/admin/trafego/google-ads">Conta e conversões</Link>
          <Link className="ch-link" href="/admin/analytics">Analytics</Link><Link className="ch-link" href="/admin/seo">Busca orgânica</Link>
        </div>
    </section>
    <BingConnectionStatus admin/>
  </ConnectyShell>;
}
