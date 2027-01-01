import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { TikTokAdsPanel } from "@/components/connectyhub-os/tiktok-ads-panel";
import { tiktokAdsConnection } from "@/lib/tiktok-ads/connection";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "TikTok Ads | ConnectyHub",
  description: "Campanhas do TikTok Ads da própria ConnectyHub.",
};

export default async function AdminTikTokAdsPage({ searchParams }: { searchParams: Promise<{ tiktok?: string | string[] }> }) {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;

  // ConnectyHub's internal company (same one the admin Meta connection uses).
  const companyId = await getMetaWorkspace().then(w => w?.organization?.id ?? null, () => null);
  if (!companyId) return <AccessDenied />;
  const { tiktok: told } = await searchParams, outcome = typeof told === "string" ? told : undefined;
  return (
    <ConnectyShell activeHref="/admin/trafego/tiktok-ads" mode="admin" isPlatformAdmin userLabel={workspace.profile.email ?? undefined} userAvatarUrl={workspace.profile.avatarUrl}>
      <TikTokAdsPanel companyId={companyId} admin connection={await tiktokAdsConnection(companyId)} outcome={outcome}/>
    </ConnectyShell>
  );
}
