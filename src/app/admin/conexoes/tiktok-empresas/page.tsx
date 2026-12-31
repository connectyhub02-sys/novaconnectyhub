import { connection } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { TiktokBusinessPrototype } from "@/components/connectyhub-os/tiktok-business-prototype";

export const dynamic = "force-dynamic";
export const metadata = { title: "TikTok para empresas", robots: { index: false, follow: false } };

/** Screens TikTok asks to see before it grants the Accounts API. Admin only, sample data, no call to TikTok. */
export default async function TiktokBusinessPage() {
  await connection();
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") return <AccessDenied/>;
  return <ConnectyShell mode="admin" activeHref="/admin/conexoes" isPlatformAdmin userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined}>
    <TiktokBusinessPrototype/>
  </ConnectyShell>;
}
