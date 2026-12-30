import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { BalanceConsole } from "@/components/connectyhub-os/balance-console";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { loadUsageOverview } from "@/lib/billing/usage-overview";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Saldo e consumo | ConnectyHub", robots: { index: false, follow: false } };

export default async function DashboardCreditosPage() {
  const workspace = await getOperationWorkspace({ account: true });
  if (!workspace) return <AccessDenied />;
  const organization = workspace.organization, client = createServiceClient();
  const [usage, consultation] = organization ? await Promise.all([
    loadUsageOverview(client, organization.id),
    client.from("intelligence_wallets").select("balance_credits,reserved_credits").eq("organization_id", organization.id).maybeSingle(),
  ]) : [null, null];
  const consultationBrl = !consultation || consultation.error ? null
    : Math.max(0, Number(consultation.data?.balance_credits ?? 0) - Number(consultation.data?.reserved_credits ?? 0)) / 100;

  return (
    <ConnectyShell
      activeHref="/dashboard/creditos"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization?.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <BalanceConsole usage={usage} consultation={consultationBrl} />
    </ConnectyShell>
  );
}
