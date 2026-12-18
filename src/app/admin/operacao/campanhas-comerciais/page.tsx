import { notFound } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import SharedPage from "@/app/dashboard/campanhas-comerciais/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ofertas e benefícios | ConnectyHub" };

export default async function OperationPage() {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <SharedPage />;
}
