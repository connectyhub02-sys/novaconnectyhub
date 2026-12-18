import { notFound } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import SharedPage from "@/app/dashboard/minha-conta/faturas/[invoiceId]/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fatura | ConnectyHub" };

export default async function OperationPage(props: { params: Promise<{invoiceId:string}> }) {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <SharedPage {...props} />;
}
