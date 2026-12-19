import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { getInternalRoster } from "@/lib/admin/operation-roster";
import { internalDepartments } from "@/lib/admin/operation-model";
import { listOfficeAgents } from "@/lib/admin/office-hiring";
import { createServiceClient } from "@/lib/supabase/service";
import { skills } from "@/lib/client-os/team";
import { OfficeStaffConsole } from "@/components/connectyhub-os/office-staff-console";

export const dynamic = "force-dynamic";
export const metadata = {title:"Nosso escritório | ConnectyHub"};

export default async function OperationsPage() {
  const access=await requirePlatformAdmin();
  if (access instanceof Response) notFound();
  const workspace=await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode!=="internal") notFound();
  const [staff, agents]=await Promise.all([
    getInternalRoster(workspace.organization.id),
    listOfficeAgents(createServiceClient()).catch(()=>[]),
  ]);
  return <div className="mx-auto max-w-6xl space-y-5 text-slate-900">
    <header>
      <p className="text-xs font-semibold text-blue-700">Equipe interna da ConnectyHub</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Nosso escritório</h1>
      <p className="mt-1 text-sm text-slate-600">Os agentes que trabalham no sistema, por setor. Contrate, configure skills e desligue agentes aqui.</p>
    </header>
    <OfficeStaffConsole departments={internalDepartments} skills={skills.map(s=>({id:s.id,sector:s.sector,title:s.title,specialist:s.specialist}))}
      agents={agents} attendants={staff?.map(a=>({id:a.id,name:a.name,channel:a.channel,paused:a.paused})) ?? null}/>
  </div>;
}
