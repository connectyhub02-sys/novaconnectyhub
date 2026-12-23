import { connection } from "next/server";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { MetaWhatsAppConsole } from "@/components/connectyhub-os/meta-whatsapp-console";
export const metadata = { title: "WhatsApp oficial | ConnectyHub" };
export default async function AdminMetaPage({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  await connection();
  const workspace = await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied/>;
  return <ConnectyShell mode="admin" activeHref="/admin/meta" isPlatformAdmin userLabel={workspace.profile.email ?? undefined}>
    <MetaWhatsAppConsole admin voiceOrg={workspace.organization?.id} initialTab={(await searchParams).tab==="campaigns"?"campaigns":"conversations"}/>
  </ConnectyShell>;
}
