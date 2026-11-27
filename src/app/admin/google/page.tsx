import { connection } from "next/server";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { GoogleHub } from "@/components/connectyhub-os/google-hub";
export const metadata = { title: "Central Google | ConnectyHub" };
export default async function Page() {
  await connection();
  const workspace = await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin || !workspace.organization?.id) return <AccessDenied />;
  return <ConnectyShell activeHref="/admin/google" mode="admin" isPlatformAdmin userLabel={workspace.profile.email ?? undefined}><GoogleHub companyId={workspace.organization.id} mode="admin" /></ConnectyShell>;
}
