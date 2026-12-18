import { notFound } from "next/navigation";
import { getOperationWorkspace, requireHeadOffice } from "@/lib/admin/operation-workspace";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { CompanyConsole } from "@/components/connectyhub-os/company-console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Empresa | ConnectyHub" };

export default async function OfficeCompanyPage() {
  const w = await getOperationWorkspace();
  if (!w?.profile.isPlatformAdmin || !w.organization) notFound();
  const company = await requireHeadOffice(w.user.id, w.organization.id);
  const initialOffice = await getClientAgentsWorkspace({userId:w.user.id, organizationId:company.id, company});
  return <CompanyConsole initialOffice={initialOffice} />;
}
