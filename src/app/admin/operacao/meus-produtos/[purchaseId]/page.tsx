import { notFound } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import SharedPage from "@/app/dashboard/meus-produtos/[purchaseId]/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Detalhes da compra | ConnectyHub" };

export default async function OperationPage(props: { params: Promise<{purchaseId:string}> }) {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <SharedPage {...props} />;
}
