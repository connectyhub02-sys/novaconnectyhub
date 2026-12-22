import { notFound } from "next/navigation";
import { getOperationWorkspace, requireHeadOffice } from "@/lib/admin/operation-workspace";
import { getClientDashboardOverview } from "@/lib/client-os/dashboard-overview";
import { ClientDashboard } from "@/components/connectyhub-os/client-dashboard";
import { AdminConsole } from "@/components/connectyhub-os/admin-console";
import { AdminPlatformOverview } from "@/components/connectyhub-os/admin-platform-overview";
import { getAdminDashboardOverview } from "@/lib/admin/dashboard-overview";
import { getPlatformBusinessSummary } from "@/lib/admin/business-summary";
import { getAdminMarketingOverview } from "@/lib/tracking/admin-marketing";
import { getPlatformAnalytics } from "@/lib/analytics/platform-analytics";
import { GoogleBalanceCard } from "@/components/connectyhub-os/google-balance-card";
import { loadGoogleBalance } from "@/lib/billing/google-balance";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Início | ConnectyHub" };

/** The single admin home: our office in the Tower, the head office numbers and the whole platform. */
export default async function AdminHome({searchParams}: {searchParams: Promise<{dias?:string}>}) {
  const w = await getOperationWorkspace();
  if (!w?.profile.isPlatformAdmin || !w.organization) notFound();
  const company = await requireHeadOffice(w.user.id, w.organization.id);
  const [overview, platform, marketing, analytics, business, googleBalance] = await Promise.all([
    getClientDashboardOverview({ days: (await searchParams).dias === "30" ? 30 : 7, userId: w.user.id, organizationId: company.id, company }),
    getAdminDashboardOverview(),
    getAdminMarketingOverview(),
    getPlatformAnalytics(),
    getPlatformBusinessSummary(createServiceClient()),
    loadGoogleBalance(createServiceClient()).catch(() => null),
  ]);
  return <ClientDashboard firstName={w.profile.fullName?.trim().split(/\s+/)[0]}
    overview={overview} isPlatformAdmin headOffice userAvatarUrl={w.profile.avatarUrl}
    userLabel={w.profile.email ?? undefined} workspaceName={company.name}
    platform={<><GoogleBalanceCard balance={googleBalance} compact /><AdminPlatformOverview overview={platform} business={business}
      details={<AdminConsole embedded overview={platform} marketing={marketing} analytics={analytics} />} /></>} />;
}
