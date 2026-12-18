import { notFound } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import SharedPage from "@/app/dashboard/agenda/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agenda | ConnectyHub" };

export default async function OperationPage(props: { searchParams: Promise<{companyId?:string}> }) {
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") notFound();
  return <SharedPage {...props} />;
}
