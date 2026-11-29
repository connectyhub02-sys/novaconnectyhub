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
import { ClientConnectionCard } from "@/components/connectyhub-os/client-connection-card";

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
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><SocialAccountsConsole cardsOnly overview={overview} shell="admin" companyId={access.organizationId} outcome={params.connection}/>
    <ClientConnectionCard id="google-ads-guiado" name="Google" brands={["google"]} status={google.data?.status === "connected" ? "Conectado" : "Não conectado"} tone={google.data?.status === "connected" ? "ok" : "idle"} account={google.data?.external_account_label??null}>
        <p className="text-xs text-slate-600">Ads · Analytics · Search Console</p>
        <p className="mt-2 text-sm">{google.data?.external_account_label || "Escolha a conta Google responsável pela operação."}</p>
        <div className="mt-3 grid grid-cols-2 items-center gap-2 text-sm sm:flex sm:flex-wrap sm:gap-3">
          <a className="ch-btn ch-btn-primary" href={`/api/dashboard/integrations/google/connect?companyId=${access.organizationId}`}>{google.data?.status === "connected" ? "Reconectar Google" : "Conectar Google"}</a>
          <Link className="ch-btn ch-btn-secondary" href="/admin/trafego/google-ads">Conta e conversões</Link>
          <Link className="ch-link" href="/admin/analytics">Analytics</Link><Link className="ch-link" href="/admin/seo">Busca orgânica</Link>
        </div>
    </ClientConnectionCard>
    <BingConnectionStatus admin compact/>
    </div>
  </ConnectyShell>;
}
