import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { GoogleAdsPanel } from "@/components/connectyhub-os/google-ads-panel";
import { googleAdsConnection } from "@/lib/google-ads/connection";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "Google Ads | ConnectyHub",
  description: "Campanhas do Google Ads da própria ConnectyHub.",
};

export default async function AdminGoogleAdsPage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;

  // ConnectyHub's internal company (same one the admin Meta connection uses).
  const companyId = await getMetaWorkspace().then(w => w?.organization?.id ?? null, () => null);
  if (!companyId) return <AccessDenied />;
  return (
    <ConnectyShell activeHref="/admin/trafego/google-ads" mode="admin" isPlatformAdmin userLabel={workspace.profile.email ?? undefined} userAvatarUrl={workspace.profile.avatarUrl}>
      <GoogleAdsPanel companyId={companyId} admin {...await googleAdsConnection(companyId)}/>
    </ConnectyShell>
  );
}
