import { redirect } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";

// Keep old bookmarks. A redirect without a fragment inherits #financeiro, #comentarios, etc.
export default async function LegacyAutomations() {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  redirect("/admin/operacao/automacoes?origem=plataforma");
}
