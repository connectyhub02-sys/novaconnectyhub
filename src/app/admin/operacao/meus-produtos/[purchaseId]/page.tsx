import { notFound, redirect } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";

export const dynamic = "force-dynamic";

export default async function OperationPage() {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  redirect("/admin/operacao/inicio");
}
