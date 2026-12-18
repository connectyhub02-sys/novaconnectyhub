import { notFound } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import SharedPage from "@/app/dashboard/loja/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Página da loja | ConnectyHub" };

export default async function OperationPage() {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <SharedPage />;
}
