import { notFound } from "next/navigation";
import { getOperationWorkspace, requireHeadOffice } from "@/lib/admin/operation-workspace";
import { getClientDashboardOverview } from "@/lib/client-os/dashboard-overview";
import { ClientDashboard } from "@/components/connectyhub-os/client-dashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nossa operação | ConnectyHub" };

export default async function OperationHome({searchParams}: {searchParams: Promise<{dias?:string}>}) {
  const w = await getOperationWorkspace();
  if (!w?.profile.isPlatformAdmin || !w.organization) notFound();
  const company = await requireHeadOffice(w.user.id, w.organization.id);
  const overview = await getClientDashboardOverview({
    days: (await searchParams).dias === "30" ? 30 : 7,
    userId: w.user.id, organizationId: company.id, company,
  });
  return <ClientDashboard firstName={w.profile.fullName?.trim().split(/\s+/)[0]}
    overview={overview} isPlatformAdmin userAvatarUrl={w.profile.avatarUrl}
    userLabel={w.profile.email ?? undefined} workspaceName={company.name} />;
}
